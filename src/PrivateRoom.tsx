import "./room.css";
import { useEffect, useState, useRef } from "react";
import {
  LockKeyhole,
  Upload,
  Trash2,
  RefreshCw,
  Image as Picture,
  Film,
  Download,
  ArrowLeft,
  Maximize,
  Scan,
  ShieldCheck,
  LayoutGrid,
} from "lucide-react";
import { supabase } from "./supabase";
import {
  unlockRoom,
  types,
  validateFile,
  uploadParts,
  readIndex,
  pathFor,
  PART,
} from "./roomCrypto.mjs";
import {
  bucket,
  thumbnail,
  assemble,
  streamVideo,
  fetchBlob,
  type Item,
} from "./roomMedia";
const db = supabase!;
const size = (bytes: number) =>
  bytes >= 1000000000
    ? "1 GB"
    : bytes >= 1000000
      ? (bytes / 1000000).toFixed(1) + " MB"
      : Math.max(1, Math.round(bytes / 1000)) + " KB";
const isVideo = (item: Item) => item.meta.type.startsWith("video/");
import { loopGif } from "./gif.mjs";
const kind = (item: Item) =>
  isVideo(item) ? "Videos" : item.meta.type === "image/gif" ? "GIFs" : "Photos";
import { observePreview } from "./videoPreview.mjs";
function VideoTile({ item, secret }: { item: Item; secret: CryptoKey }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(
    () =>
      observePreview(
        ref.current!,
        async (active) => {
          if (!item.meta.legacy) {
            const stream = await streamVideo(item, secret, active);
            if (stream) return stream;
          }
          // Avoid allocating an entire large movie if streaming is unavailable.
          if (!active() || (!item.meta.legacy && item.meta.size > 16000000))
            return;
          const blob = await assemble(item, secret, active, () => {});
          if (!active()) return;
          const src = URL.createObjectURL(blob);
          return { src, stop: () => URL.revokeObjectURL(src) };
        },
        setPlaying,
      ),
    [item, secret],
  );
  return (
    <>
      <video
        ref={ref}
        muted
        playsInline
        loop
        autoPlay
        disablePictureInPicture
        aria-hidden="true"
        poster={item.meta.preview || undefined}
      />
      <b className="gifLabel">{playing ? "VIDEO" : "▶ VIDEO"}</b>
    </>
  );
}
function AnimatedTile({ item, secret }: { item: Item; secret: CryptoKey }) {
  const ref = useRef<HTMLImageElement>(null);
  const [src, show] = useState("");
  useEffect(() => {
    let generation = 0,
      url = "";
    function clear() {
      generation++;
      if (url) URL.revokeObjectURL(url);
      url = "";
    }
    const observer = new IntersectionObserver(([entry]) => {
      clear();
      show("");
      if (!entry.isIntersecting) return;
      const ticket = generation;
      const active = () => ticket === generation;
      assemble(item, secret, active, () => {})
        .then(loopGif)
        .then((file) => {
          if (active()) {
            url = URL.createObjectURL(file);
            show(url);
          }
        })
        .catch(() => {});
    });
    observer.observe(ref.current!);
    return () => {
      observer.disconnect();
      clear();
    };
  }, [item, secret]);
  return (
    <>
      <img alt="" ref={ref} src={src || item.meta.preview || undefined} />
      <b className="gifLabel">GIF</b>
    </>
  );
}
export default function PrivateRoom({ leave }: { leave: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null),
    live = useRef(false),
    key = useRef<CryptoKey | null>(null),
    stop = useRef<() => void>(() => {}),
    reset = useRef(() => {}),
    cancel = useRef(false);
  const [envelope, setup] = useState<string | null>(null),
    [open, enter] = useState(false),
    [busy, working] = useState(""),
    [error, warn] = useState(""),
    [items, list] = useState<Item[]>([]),
    [page, go] = useState(0),
    [more, next] = useState(false),
    [filter, select] = useState("All"),
    [progress, setProgress] = useState<number | null>(null),
    [media, view] = useState<{ src: string; item: Item } | null>(null);
  const [dimensions, measure] = useState("");
  const [fit, setFit] = useState(false);
  const viewer = useRef<HTMLDivElement>(null);
  function release() {
    setFit(false);
    measure("");
    stop.current();
    stop.current = () => {};
    view(null);
  }
  function lock() {
    live.current = false;
    cancel.current = true;
    key.current = null;
    release();
    list([]);
    leave();
  }
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    live.current = true;
    let active = true,
      timer = 0;
    const bump = () => {
      clearTimeout(timer);
      timer = window.setTimeout(lock, 300000);
    };
    reset.current = bump;
    const visibility = () => {
      if (document.hidden) lock();
    };
    const back = () => {
      if (location.hash !== "#passport/room") lock();
    };
    bump();
    window.addEventListener("pointerdown", bump);
    window.addEventListener("keydown", bump);
    window.addEventListener("pagehide", lock);
    window.addEventListener("hashchange", back);
    document.addEventListener("visibilitychange", visibility);
    db.from("sf_room_key")
      .select("envelope")
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) warn("Room unavailable. Close and try again.");
        else setup(data?.envelope || "");
      });
    return () => {
      active = false;
      live.current = false;
      key.current = null;
      stop.current();
      clearTimeout(timer);
      window.removeEventListener("pointerdown", bump);
      window.removeEventListener("keydown", bump);
      window.removeEventListener("pagehide", lock);
      window.removeEventListener("hashchange", back);
      document.removeEventListener("visibilitychange", visibility);
      el.close();
    };
  }, []);
  async function run(label: string, job: () => Promise<void>) {
    if (busy || !live.current) return;
    cancel.current = false;
    working(label);
    warn("");
    try {
      await job();
    } catch (e) {
      if (live.current)
        warn(e instanceof Error ? e.message : "Action failed. Try again.");
    } finally {
      working("");
      setProgress(null);
    }
  }
  async function load(index: number): Promise<void> {
    const secret = key.current;
    if (!live.current || !secret) return;
    const { data, error } = await bucket.list("", {
      limit: 100,
      offset: index * 100,
      sortBy: { column: "created_at", order: "desc" },
    });
    if (error) throw Error("Unable to list files. Try Refresh.");
    const files = data.filter((f) => f.id && f.name !== "parts");
    if (!files.length && index > 0) return load(index - 1);
    list([]);
    go(index);
    next(data.length === 100);
    select("All");
    let skipped = 0;
    for (let i = 0; i < files.length && live.current; i += 3) {
      const batch = await Promise.all(
        files.slice(i, i + 3).map(async (f) => {
          try {
            const meta = await readIndex(
              secret,
              f.name,
              await fetchBlob(f.name),
            );
            if (meta.file) {
              meta.preview = await thumbnail(meta.file);
              delete meta.file;
            }
            return { id: f.name, date: f.created_at || "", meta };
          } catch {
            skipped++;
            return null;
          }
        }),
      );
      if (live.current)
        list((items) => [...items, ...batch.filter((x) => x !== null)]);
    }
    if (skipped) warn(skipped + " previews unavailable. Refresh to retry.");
  }
  async function unlock(form: HTMLFormElement) {
    const values = new FormData(form),
      secret = String(values.get("secret"));
    if (envelope === null) return;
    if (
      !envelope &&
      (secret.trim().length < 12 || secret !== values.get("repeat"))
    )
      throw Error(
        "Enter the same passphrase twice, with at least 12 characters.",
      );
    form.reset();
    const result = await unlockRoom(secret, envelope).catch(() => {
      throw Error("Could not unlock. Check your passphrase.");
    });
    if (!live.current) return;
    if (!envelope) {
      const { error } = await db
        .from("sf_room_key")
        .insert({ envelope: result.envelope });
      if (error) throw Error("Could not set up the room. Close and reopen it.");
    }
    if (!live.current) return;
    key.current = result.key;
    location.hash = "passport/room";
    enter(true);
    await load(0);
  }
  const active = () => live.current && !cancel.current;
  async function remove(paths: string[]) {
    const result = await bucket.remove(paths);
    if (result.error) throw Error("Could not remove files.");
  }
  async function upload(files: File[]) {
    files = files.map((f) =>
      !f.type && /\.gif$/i.test(f.name)
        ? new File([f], f.name, { type: "image/gif" })
        : f,
    );
    files.forEach(validateFile);
    try {
      for (const [i, file] of files.entries()) {
        if (!active() || !key.current) return;
        working(
          "Uploading " +
            (i + 1) +
            " of " +
            files.length +
            " · " +
            size(file.size),
        );
        setProgress(0);
        const preview = await thumbnail(file);
        await uploadParts(
          key.current,
          file,
          preview,
          async (path, bytes) => {
            if (!active()) throw Error("Upload stopped.");
            const { error } = await bucket.upload(path, bytes, {
              contentType: "application/octet-stream",
              cacheControl: "0",
            });
            if (error)
              throw Error(
                "Upload stopped. Check your storage space and connection.",
              );
          },
          remove,
          (n) => {
            if (active()) {
              reset.current();
              setProgress(Math.floor((100 * n) / file.size));
            }
          },
        );
      }
    } finally {
      if (live.current) {
        setProgress(null);
        working("Refreshing…");
        await load(0);
      }
    }
  }
  async function show(item: Item, download = false) {
    if (!key.current) return;
    if (!download && isVideo(item) && !item.meta.legacy) {
      const stream = await streamVideo(item, key.current, active);
      if (stream) {
        if (!active()) {
          stream.stop();
          return;
        }
        stop.current = stream.stop;
        view({ src: stream.src, item });
        return;
      }
    }
    const data = await assemble(item, key.current, active, (n) => {
      if (active()) {
        reset.current();
        setProgress(Math.floor((n / item.meta.size) * 100));
      }
    });
    if (!active()) return;
    const display = download ? data : await loopGif(data);
    if (!active()) return;
    const url = URL.createObjectURL(display);
    if (download) {
      const link = document.createElement("a");
      link.href = url;
      link.download =
        "Private-" +
        item.id.slice(0, 8) +
        "." +
        (data.type === "video/quicktime" ? "mov" : data.type.split("/")[1]);
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    } else {
      stop.current = () => URL.revokeObjectURL(url);
      view({ src: url, item });
    }
  }
  const visible = items.filter((f) => filter === "All" || kind(f) === filter);
  useEffect(() => {
    if (open) dialog.current?.scrollTo(0, 0);
  }, [open, media]);
  if (open)
    return (
      <dialog
        ref={dialog}
        className="vault"
        aria-label="Private room"
        onCancel={(e) => {
          e.preventDefault();
          if (media && !busy) release();
          else lock();
        }}
      >
        <div className="vaultInner">
          <div className="vaultTop">
            <span>
              <ShieldCheck /> SAVEFILE　 /　 PRIVATE
            </span>
            <button onClick={lock}>
              <LockKeyhole size={17} />
              Lock & exit
            </button>
          </div>
          {media ? (
            <>
              <div
                className="mediaTools"
                role="group"
                aria-label="Media controls"
              >
                <button
                  onClick={() => {
                    release();
                    warn("");
                  }}
                  disabled={!!busy}
                >
                  <ArrowLeft /> Gallery
                </button>
                <button
                  aria-controls="private-media"
                  onClick={() => {
                    viewer.current?.scrollTo(0, 0);
                    setFit(!fit);
                  }}
                >
                  {fit ? <Scan /> : <Maximize />}
                  {fit ? "Original size" : "Fit to screen"}
                </button>
                <button
                  disabled={!!busy}
                  onClick={() =>
                    run("Preparing download…", () => show(media.item, true))
                  }
                >
                  <Download />
                  Download
                </button>
              </div>
              <div
                id="private-media"
                className="vaultViewer"
                data-fit={fit}
                ref={viewer}
                tabIndex={0}
                role="region"
                aria-label={
                  fit
                    ? "Media fitted to screen"
                    : "Original size. Scroll to see the full media."
                }
              >
                {isVideo(media.item) ? (
                  <video
                    src={media.src}
                    onLoadedMetadata={({ currentTarget: v }) =>
                      measure(v.videoWidth + " × " + v.videoHeight)
                    }
                    controls
                    playsInline
                    disablePictureInPicture
                    onError={() =>
                      warn(
                        "Playback unavailable. Download a copy to play it locally.",
                      )
                    }
                  />
                ) : (
                  <img
                    src={media.src}
                    onLoad={({ currentTarget: i }) =>
                      measure(i.naturalWidth + " × " + i.naturalHeight)
                    }
                    alt="Private image"
                    onError={() =>
                      warn("Image unavailable. Try downloading a copy.")
                    }
                  />
                )}
              </div>
              <div className="mediaDetails">
                <span>{media.item.meta.type.split("/")[1].toUpperCase()}</span>
                {dimensions && <span>{dimensions} px</span>}
                <span>{size(media.item.meta.size)}</span>
                <span>{fit ? "Fit to screen" : "Original size"}</span>
              </div>
              <p className="downloadNotice">
                Downloads are decrypted copies and stay on your device.
              </p>
            </>
          ) : (
            <>
              <div className="vaultLine">
                <div>
                  <h1>Private room</h1>
                  <p>Photos, GIFs, screenshots and videos · 1 GB per file</p>
                </div>
                <label className="vaultUpload">
                  <Upload size={18} />
                  Upload media
                  <input
                    type="file"
                    multiple
                    disabled={!!busy}
                    accept={[...types, ".gif"].join(",")}
                    onChange={(e) => {
                      const files = Array.from(e.target.files || []);
                      e.target.value = "";
                      if (files.length)
                        void run("Preparing…", () => upload(files));
                    }}
                  />
                </label>
              </div>
              <div className="vaultBar">
                {["All", "Photos", "Videos", "GIFs"].map((title, i) => (
                  <button
                    key={title}
                    aria-pressed={title === filter}
                    onClick={() => select(title)}
                  >
                    {i === 0 ? (
                      <LayoutGrid />
                    ) : i === 1 ? (
                      <Picture />
                    ) : (
                      <Film />
                    )}
                    {title}{" "}
                    {items.filter((x) => !i || kind(x) === title).length}
                  </button>
                ))}
                <button
                  aria-label="Refresh gallery"
                  disabled={!!busy}
                  onClick={() => run("Refreshing…", () => load(page))}
                >
                  <RefreshCw />
                </button>
              </div>
            </>
          )}
          <div role="status">
            {error || busy}
            {progress !== null && (
              <>
                <progress max={100} value={progress} />
                {progress}%{" "}
                {busy.startsWith("Uploading") && (
                  <button onClick={() => (cancel.current = true)}>
                    Cancel
                  </button>
                )}
              </>
            )}
          </div>
          {!media && (
            <>
              <div className="vaultGrid">
                {visible.map((item, i) => (
                  <article key={item.id}>
                    <button
                      className="vaultTile"
                      disabled={!!busy}
                      aria-label={
                        "Open " +
                        (isVideo(item) ? "video" : "image") +
                        " " +
                        (i + 1)
                      }
                      onClick={() => run("Opening…", () => show(item))}
                    >
                      {isVideo(item) && key.current ? (
                        <VideoTile item={item} secret={key.current} />
                      ) : kind(item) === "GIFs" && key.current ? (
                        <AnimatedTile item={item} secret={key.current} />
                      ) : item.meta.preview ? (
                        <img src={item.meta.preview} loading="lazy" alt="" />
                      ) : isVideo(item) ? (
                        <Film />
                      ) : (
                        <Picture />
                      )}
                    </button>
                    <div className="vaultCaption">
                      <span>
                        {new Date(item.date).toLocaleDateString(undefined, {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                        <small>
                          {isVideo(item) ? "Video" : "Image"} ·{" "}
                          {size(item.meta.size)}
                        </small>
                      </span>
                      <button
                        aria-label={"Delete item " + (i + 1)}
                        disabled={!!busy}
                        onClick={() => {
                          if (
                            confirm(
                              "Permanently delete this " +
                                (isVideo(item) ? "video" : "image") +
                                " from the private room?",
                            )
                          )
                            void run("Deleting…", async () => {
                              const paths = item.meta.legacy
                                ? []
                                : Array.from(
                                    {
                                      length: Math.ceil(item.meta.size / PART),
                                    },
                                    (_, i) => pathFor(item.id, i),
                                  );
                              await remove([...paths, item.id]);
                              await load(page);
                            });
                        }}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
              {!busy && !visible.length && !error && (
                <p>
                  {items.length
                    ? "No " + filter.toLowerCase() + " on this page."
                    : "Upload your first photo or video to start your gallery."}
                </p>
              )}
              {page > 0 && (
                <button
                  disabled={!!busy}
                  onClick={() => run("Loading…", () => load(page - 1))}
                >
                  Previous page
                </button>
              )}
              {more && (
                <button
                  disabled={!!busy}
                  onClick={() => run("Loading…", () => load(page + 1))}
                >
                  Next page
                </button>
              )}
            </>
          )}
          <p className="vaultNote">
            Locks when hidden or after five minutes of inactivity. Keep this
            page open during transfers.
          </p>
        </div>
      </dialog>
    );
  return (
    <dialog
      ref={dialog}
      className="privateRoom"
      aria-labelledby="roomTitle"
      onCancel={(e) => {
        e.preventDefault();
        lock();
      }}
    >
      <div className="roomHead">
        <h2 id="roomTitle">Private room</h2>
        <button onClick={lock}>
          <LockKeyhole size={16} />
          Close
        </button>
      </div>
      {envelope === null ? (
        !error && <p>Checking access…</p>
      ) : (
        <form
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            void run("Checking…", () => unlock(form));
          }}
        >
          <p>
            {envelope
              ? "Enter your private passphrase to decrypt your files."
              : "Choose a unique passphrase with at least 12 characters. Save it in a password manager. There’s no recovery if you forget it."}
          </p>
          <label>
            {envelope ? "Passphrase" : "Create passphrase"}
            <input
              autoComplete={envelope ? "current-password" : "new-password"}
              name="secret"
              required
              type="password"
              minLength={12}
              maxLength={256}
            />
          </label>
          {!envelope && (
            <label>
              Confirm passphrase
              <input
                autoComplete="new-password"
                name="repeat"
                required
                type="password"
                minLength={12}
                maxLength={256}
              />
            </label>
          )}
          <button className="primary" disabled={!!busy}>
            {envelope ? "Unlock room" : "Create private room"}
          </button>
        </form>
      )}
      <p role="status">{busy || error}</p>
    </dialog>
  );
}
