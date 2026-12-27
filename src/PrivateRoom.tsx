import "./room.css";
import { useEffect, useState, useRef, useLayoutEffect } from "react";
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
  Eye,
  EyeOff,
  X,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Grid3X3,
  Grid2X2,
  Images,
  ArrowDownWideNarrow,
  ChevronDown,
  GalleryHorizontalEnd,
  FileLock2,
  LoaderCircle,
  Play,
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
      <b className="roomBadge">
        <Play size={12} fill="currentColor" />
        {playing ? "Playing" : "Video"}
      </b>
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
      <b className="roomBadge">GIF</b>
    </>
  );
}

const dateLabel = (item: Item) =>
  item.date
    ? new Date(item.date).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Undated";
const fileType = (item: Item) => kind(item).slice(0, -1);
const sections = [
  ["All", LayoutGrid],
  ["Photos", Picture],
  ["Videos", Film],
  ["GIFs", GalleryHorizontalEnd],
] as const;
function RoomSeal() {
  return (
    <div className="roomSeal" aria-hidden="true">
      <div>
        <span>
          <LockKeyhole size={31} />
        </span>
      </div>
    </div>
  );
}
export default function PrivateRoom({
  leave,
  reels = false,
}: {
  reels?: boolean;
  leave: () => void;
}) {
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
  const [fit, setFit] = useState(true);
  const [tools, controls] = useState(false);
  const swipe = useRef(0),
    wheel = useRef(0);
  useEffect(() => {
    if (!tools) return;
    const timer = setTimeout(() => controls(false), 3800);
    return () => clearTimeout(timer);
  }, [tools, media]);

  const viewer = useRef<HTMLDivElement>(null);
  const [order, sort] = useState("latest"),
    [compact, density] = useState(false),
    [hidden, conceal] = useState(false);
  const [reveal, toggle] = useState(false);
  const grid = useRef<HTMLDivElement>(null);
  const returnTo = useRef("");
  const oldScroll = useRef(0);
  const preservePosition = useRef(false);
  const rowSpans = useRef(new Map<string, string>());
  const wasViewing = useRef(false);
  function release() {
    setFit(true);
    controls(false);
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
      if (location.hash !== (reels ? "#passport/reels" : "#passport/room"))
        lock();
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
    rowSpans.current.clear();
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
    toggle(false);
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
    if (reels && files.some((f) => !f.type.startsWith("video/")))
      throw Error("Only videos can be added to My reels.");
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
          reels,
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
    if (!download) controls(false);
    if (!download && isVideo(item) && !item.meta.legacy) {
      const stream = await streamVideo(item, key.current, active);
      if (stream) {
        if (!active()) {
          stream.stop();
          return;
        }
        stop.current();
        measure("");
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
      stop.current();
      measure("");
      stop.current = () => URL.revokeObjectURL(url);
      view({ src: url, item });
    }
  }

  const group = items.filter((f) => !!f.meta.reel === reels);
  const visible = group.filter((f) => filter === "All" || kind(f) === filter);
  if (order === "oldest") visible.reverse();
  if (order === "largest") visible.sort((a, b) => b.meta.size - a.meta.size);
  const position = media ? visible.indexOf(media.item) : -1;
  const viewing = !!media;
  function backToGrid() {
    release();
    warn("");
  }
  function openItem(item: Item) {
    if (busy) return;
    if (!media) {
      oldScroll.current = dialog.current?.scrollTop || 0;
      returnTo.current = item.id;
    }
    void run("Opening…", () => show(item));
  }
  function move(delta: number) {
    const item = visible[position + delta];
    if (media && item && !busy) openItem(item);
  }
  useLayoutEffect(() => {
    if (!open) return;
    if (media) {
      viewer.current?.scrollTo(0, 0);
      viewer.current?.focus({ preventScroll: true });
      dialog.current?.scrollTo(0, 0);
      preservePosition.current = wasViewing.current;
      wasViewing.current = true;
      returnTo.current = media.item.id;
    } else if (wasViewing.current) {
      wasViewing.current = false;
      const tile = Array.from(
        grid.current?.querySelectorAll<HTMLButtonElement>("[data-room-item]") ||
          [],
      ).find((el) => el.dataset.roomItem === returnTo.current);
      if (!preservePosition.current)
        dialog.current?.scrollTo(0, oldScroll.current);
      tile?.focus({ preventScroll: true });
      tile?.scrollIntoView({
        block: preservePosition.current ? "center" : "nearest",
      });
    } else dialog.current?.scrollTo(0, 0);
  }, [open, media]);
  // Resize individual rows to the actual media ratio without cropping thumbnails.
  useLayoutEffect(() => {
    const el = grid.current;
    if (!el || hidden || !open || viewing) return;
    const resize = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const tile = entry.target as HTMLElement;
        const span =
          "span " +
          Math.ceil(
            entry.borderBoxSize?.[0]?.blockSize
              ? entry.borderBoxSize[0].blockSize / 4
              : tile.getBoundingClientRect().height / 4,
          );
        rowSpans.current.set(tile.dataset.tile!, span);
        tile.style.gridRowEnd = span;
      }
    });
    for (const tile of el.children) resize.observe(tile);
    return () => resize.disconnect();
  }, [open, viewing, hidden, filter, items, compact]);
  const status = (
    <div className="roomStatus" role="status" data-error={!!error}>
      {busy && !error && <LoaderCircle className="spin" size={17} />}
      {error || busy}
      {progress !== null && (
        <>
          <progress max={100} value={progress} aria-label="Transfer progress" />
          {progress}%
          {busy.startsWith("Uploading") && (
            <button onClick={() => (cancel.current = true)}>Cancel</button>
          )}
        </>
      )}
    </div>
  );
  if (!open)
    return (
      <dialog
        ref={dialog}
        className="roomUI roomGate"
        aria-labelledby="roomTitle"
        onCancel={(e) => {
          e.preventDefault();
          lock();
        }}
      >
        <div className="roomCover">
          <div className="roomMast">
            <span>
              <ShieldCheck size={18} /> SaveFile　/　Private
            </span>
            <button aria-label="Close private room" onClick={lock}>
              <X />
            </button>
          </div>
          <RoomSeal />
        </div>
        <div className="gateBody">
          <h2 id="roomTitle">
            {envelope === ""
              ? "Set up your room"
              : reels
                ? "My reels"
                : "Private room"}
          </h2>
          {envelope === null ? (
            !error && <p role="status">Checking access…</p>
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
                  ? "Enter your passphrase to open your encrypted gallery."
                  : "Use at least 12 characters. Save your passphrase in a password manager. If you forget it, your files cannot be recovered."}
              </p>
              <label htmlFor="roomKey">
                {envelope ? "Passphrase" : "Create passphrase"}
              </label>
              <div className="roomSecret">
                <input
                  id="roomKey"
                  autoComplete={envelope ? "current-password" : "new-password"}
                  name="secret"
                  required
                  type={reveal ? "text" : "password"}
                  minLength={12}
                  maxLength={256}
                  spellCheck={false}
                  autoCapitalize="none"
                  autoCorrect="off"
                  placeholder="Your private passphrase"
                />
                <button
                  type="button"
                  onClick={() => toggle(!reveal)}
                  aria-label={reveal ? "Hide passphrase" : "Show passphrase"}
                >
                  {reveal ? <EyeOff /> : <Eye />}
                </button>
              </div>
              {!envelope && (
                <>
                  <label htmlFor="roomRepeat">Confirm passphrase</label>
                  <input
                    id="roomRepeat"
                    autoComplete="new-password"
                    name="repeat"
                    required
                    type="password"
                    minLength={12}
                    maxLength={256}
                  />
                </>
              )}
              {status}
              <button className="roomPrimary" disabled={!!busy}>
                {envelope ? "Unlock room" : "Create private room"}
                <ArrowRight />
              </button>
            </form>
          )}
          {envelope === null && status}
          <div className="roomSafety">
            <Clock3 />
            Locks when hidden or after 5 minutes of inactivity.
          </div>
        </div>
      </dialog>
    );
  const current = media?.item;
  return (
    <dialog
      ref={dialog}
      className="roomUI roomOpen"
      data-viewing={viewing}
      data-tools={tools || !!busy || !!error}
      data-reels={reels}
      aria-label="Private room"
      onCancel={(e) => {
        e.preventDefault();
        if (media && !busy) backToGrid();
        else lock();
      }}
      onKeyDown={(e) => {
        if (
          !media ||
          busy ||
          e.altKey ||
          e.ctrlKey ||
          e.metaKey ||
          e.target instanceof HTMLVideoElement
        )
          return;
        if (e.key === "Tab" || e.key === " ") {
          controls(true);
          if (e.key === " ") e.preventDefault();
          return;
        }
        if (reels && ["ArrowDown", "ArrowUp"].includes(e.key)) {
          e.preventDefault();
          move(e.key === "ArrowDown" ? 1 : -1);
          return;
        }
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          if (
            e.target === viewer.current &&
            viewer.current.scrollWidth > viewer.current.clientWidth
          )
            return;
          e.preventDefault();
          move(e.key === "ArrowLeft" ? -1 : 1);
        }
      }}
    >
      <div className="roomHeader">
        <div className="roomBound">
          <div className="roomIdentity">
            <span>
              <ShieldCheck />
            </span>
            <div>
              Private room<span>SaveFile</span>
            </div>
          </div>
          <div className="roomSafety">
            <Clock3 />
            Auto-lock after 5 min or when hidden
          </div>
          <button className="roomLock" onClick={lock}>
            <LockKeyhole />
            Lock &amp; exit
          </button>
        </div>
      </div>
      {media && current ? (
        <div
          className="roomBound roomCinema"
          onPointerMove={(e) => {
            if (e.pointerType === "mouse") controls(true);
          }}
          onTouchStart={(e) => (swipe.current = e.touches[0].clientY)}
          onTouchEnd={(e) => {
            const delta = swipe.current - e.changedTouches[0].clientY;
            if (reels && fit && Math.abs(delta) > 65) move(Math.sign(delta));
          }}
          onWheel={(e) => {
            if (
              reels &&
              fit &&
              Math.abs(e.deltaY) > 25 &&
              Date.now() - wheel.current > 850
            ) {
              wheel.current = Date.now();
              move(Math.sign(e.deltaY));
            }
          }}
        >
          <button
            className="exitMedia"
            aria-label="Close viewer"
            disabled={!!busy}
            onClick={backToGrid}
          >
            ×
          </button>
          <div className="roomPlayerBar">
            <button onClick={backToGrid} disabled={!!busy}>
              <ArrowLeft />
              Gallery
            </button>
            <div className="roomStepper">
              <button
                aria-label="Previous file"
                disabled={!!busy || position <= 0}
                onClick={() => move(-1)}
              >
                <ChevronLeft />
              </button>
              <span aria-live="polite">
                {position + 1} / {visible.length}
              </span>
              <button
                aria-label="Next file"
                disabled={!!busy || position >= visible.length - 1}
                onClick={() => move(1)}
              >
                <ChevronRight />
              </button>
            </div>
            <div className="roomActions">
              <button
                aria-controls="private-media"
                aria-label={fit ? "Original size" : "Fit to screen"}
                title={fit ? "Original size" : "Fit to screen"}
                onClick={() => {
                  viewer.current?.scrollTo(0, 0);
                  setFit(!fit);
                }}
              >
                {fit ? <Scan /> : <Maximize />}
                <span>{fit ? "Original size" : "Fit to screen"}</span>
              </button>
              <button
                className="roomPrimary"
                aria-label="Download"
                title="Download"
                disabled={!!busy}
                onClick={() =>
                  run("Preparing download…", () => show(current, true))
                }
              >
                <Download />
                <span>Download</span>
              </button>
            </div>
          </div>
          {status}
          <div
            className="roomStage"
            onClick={(e) => {
              if (tools && e.target instanceof HTMLVideoElement) return;
              controls(!tools);
            }}
          >
            <div
              id="private-media"
              className="roomViewer"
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
              {isVideo(current) ? (
                <video
                  key={current.id}
                  src={media.src}
                  onLoadedMetadata={({ currentTarget: v }) =>
                    measure(v.videoWidth + " × " + v.videoHeight)
                  }
                  autoPlay
                  muted
                  loop
                  controls={tools}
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
                  key={current.id}
                  src={media.src}
                  onLoad={({ currentTarget: i }) =>
                    measure(i.naturalWidth + " × " + i.naturalHeight)
                  }
                  alt={fileType(current) + " from " + dateLabel(current)}
                  onError={() =>
                    warn("Image unavailable. Try downloading a copy.")
                  }
                />
              )}
            </div>
          </div>
          <div className="roomSpecs">
            <strong>{current.meta.type.split("/")[1].toUpperCase()}</strong>
            {dimensions && <span>{dimensions} px</span>}
            <span>{size(current.meta.size)}</span>
            <span>{dateLabel(current)}</span>
            <span>{fit ? "Fit to screen" : "Original size"}</span>
          </div>
          <p className="roomNotice">
            Downloaded copies stay on your device without encryption.
          </p>
        </div>
      ) : (
        <div className="roomBound roomLayout">
          <aside className="roomRail">
            <label className="roomPrimary roomUpload" aria-disabled={!!busy}>
              <Upload />
              {reels ? "Upload a reel" : "Upload media"}
              <input
                type="file"
                multiple
                disabled={!!busy}
                accept={
                  reels
                    ? types.filter((t) => t.startsWith("video/")).join(",")
                    : [...types, ".gif"].join(",")
                }
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  e.target.value = "";
                  if (files.length) void run("Preparing…", () => upload(files));
                }}
              />
            </label>
            <p>Up to 1 GB per file</p>
            <div
              className="roomFilters"
              role="group"
              aria-label="Filter gallery"
            >
              {(reels ? [] : sections).map(([title, Icon]) => (
                <button
                  key={title}
                  aria-pressed={filter === title}
                  onClick={() => select(title)}
                >
                  <Icon />
                  {title}
                  <span>
                    {
                      group.filter((x) => title === "All" || kind(x) === title)
                        .length
                    }
                  </span>
                </button>
              ))}
            </div>
            <div className="roomHint">
              <FileLock2 />
              <strong>Encrypted files</strong>
              <p>
                Keep this page open during transfers. Your room locks when
                hidden or after 5 minutes of inactivity.
              </p>
            </div>
          </aside>
          <section className="roomShelf" aria-label="Media gallery">
            <div className="roomToolbar">
              <h1>
                {reels ? "My reels" : filter === "All" ? "Gallery" : filter}
              </h1>
              <div className="roomActions">
                <label className="roomOrder">
                  <ArrowDownWideNarrow />
                  {order === "latest"
                    ? "Newest"
                    : order === "oldest"
                      ? "Oldest"
                      : "Largest"}
                  <ChevronDown />
                  <select
                    aria-label="Sort this page"
                    value={order}
                    onChange={(e) => sort(e.target.value)}
                  >
                    <option value="latest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                    <option value="largest">Largest first</option>
                  </select>
                </label>
                <button
                  aria-label={compact ? "Larger previews" : "Smaller previews"}
                  title={compact ? "Larger previews" : "Smaller previews"}
                  onClick={() => {
                    rowSpans.current.clear();
                    density(!compact);
                  }}
                >
                  {compact ? <Grid2X2 /> : <Grid3X3 />}
                </button>
                <button
                  aria-label={hidden ? "Reveal previews" : "Hide previews"}
                  title={hidden ? "Reveal previews" : "Hide previews"}
                  onClick={() => conceal(!hidden)}
                >
                  {hidden ? <Eye /> : <EyeOff />}
                </button>
                <button
                  aria-label="Refresh gallery"
                  title="Refresh gallery"
                  disabled={!!busy}
                  onClick={() => run("Refreshing…", () => load(page))}
                >
                  <RefreshCw />
                </button>
              </div>
            </div>
            {status}
            {(more || page > 0) && (
              <p className="roomPage">
                Page {page + 1} · Counts and sorting apply to this page.
              </p>
            )}
            {hidden ? (
              <div className="roomEmpty">
                <EyeOff />
                <h2>Previews hidden</h2>
                <button onClick={() => conceal(false)}>Show previews</button>
              </div>
            ) : (
              <div ref={grid} className="roomTiles" data-compact={compact}>
                {visible.map((item, i) => (
                  <article
                    key={item.id}
                    data-tile={item.id}
                    style={{ gridRowEnd: rowSpans.current.get(item.id) }}
                  >
                    <div className="roomCard">
                      <button
                        className="roomPreview"
                        disabled={!!busy}
                        data-room-item={item.id}
                        aria-label={"Open " + fileType(item) + " " + (i + 1)}
                        onClick={() => openItem(item)}
                      >
                        {isVideo(item) && key.current ? (
                          <VideoTile item={item} secret={key.current} />
                        ) : kind(item) === "GIFs" && key.current ? (
                          <AnimatedTile item={item} secret={key.current} />
                        ) : item.meta.preview ? (
                          <img src={item.meta.preview} loading="lazy" alt="" />
                        ) : (
                          <Picture />
                        )}
                      </button>
                      <div className="roomCaption">
                        <div>
                          {dateLabel(item)}
                          <span>
                            {fileType(item)} · {size(item.meta.size)}
                          </span>
                        </div>
                        <button
                          aria-label={
                            "Delete " + fileType(item) + " " + (i + 1)
                          }
                          disabled={!!busy}
                          onClick={() => {
                            if (
                              confirm(
                                "Permanently delete this " +
                                  fileType(item).toLowerCase() +
                                  " from the private room?",
                              )
                            )
                              void run("Deleting…", async () => {
                                const paths = item.meta.legacy
                                  ? []
                                  : Array.from(
                                      {
                                        length: Math.ceil(
                                          item.meta.size / PART,
                                        ),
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
                    </div>
                  </article>
                ))}
              </div>
            )}
            {!hidden && !busy && !visible.length && !error && (
              <div className="roomEmpty">
                <Images />
                <h2>
                  {group.length
                    ? "No " + filter.toLowerCase() + " on this page"
                    : more || page > 0
                      ? "No matching media on this page"
                      : reels
                        ? "No reels yet"
                        : "Your gallery is empty"}
                </h2>
                {group.length ? (
                  <button onClick={() => select("All")}>Show all media</button>
                ) : (
                  <p>
                    {reels
                      ? "Upload a video to start your private reels."
                      : "Upload photos, videos or GIFs."}
                  </p>
                )}
              </div>
            )}
            {(page > 0 || more) && (
              <div className="roomPager">
                {page > 0 && (
                  <button
                    disabled={!!busy}
                    onClick={() => run("Loading…", () => load(page - 1))}
                  >
                    <ChevronLeft />
                    Previous page
                  </button>
                )}
                {more && (
                  <button
                    disabled={!!busy}
                    onClick={() => run("Loading…", () => load(page + 1))}
                  >
                    Next page
                    <ChevronRight />
                  </button>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </dialog>
  );
}
