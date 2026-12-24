import { useEffect, useState, useRef } from "react";
import { LockKeyhole, Upload, Trash2 } from "lucide-react";
import { supabase } from "./supabase";
import { seal, unseal, unlockRoom, types } from "./roomCrypto.mjs";
const db = supabase!;
type Item = { name: string; created_at: string; metadata?: { size?: number } };
export default function PrivateRoom({ leave }: { leave: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null),
    live = useRef(false),
    key = useRef<CryptoKey | null>(null),
    url = useRef("");
  const [envelope, setup] = useState<string | null>(null),
    [open, enter] = useState(false),
    [busy, working] = useState(""),
    [error, warn] = useState(""),
    [items, list] = useState<Item[]>([]),
    [page, go] = useState(0),
    [more, next] = useState(false),
    [media, view] = useState<{ src: string; video: boolean } | null>(null);
  const bucket = db.storage.from("sf-private-room");
  function release() {
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = "";
    view(null);
  }
  function lock() {
    live.current = false;
    key.current = null;
    release();
    dialog.current?.close();
    leave();
  }
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    live.current = true;
    let active = true;
    let timer = 0;
    const reset = () => {
      clearTimeout(timer);
      timer = window.setTimeout(lock, 300000);
    };
    const visibility = () => {
      if (document.hidden) lock();
    };
    reset();
    el.addEventListener("pointerdown", reset);
    el.addEventListener("keydown", reset);
    window.addEventListener("pagehide", lock);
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
      if (url.current) URL.revokeObjectURL(url.current);
      clearTimeout(timer);
      el.removeEventListener("pointerdown", reset);
      el.removeEventListener("keydown", reset);
      window.removeEventListener("pagehide", lock);
      document.removeEventListener("visibilitychange", visibility);
      el.close();
    };
  }, []);
  async function run(label: string, job: () => Promise<void>) {
    if (busy || !live.current) return;
    working(label);
    warn("");
    try {
      await job();
    } catch (e) {
      if (live.current)
        warn(e instanceof Error ? e.message : "Action failed. Try again.");
    } finally {
      working("");
    }
  }
  async function load(index: number) {
    if (!live.current || !key.current) return;
    const { data, error } = await bucket.list("", {
      limit: 13,
      offset: index * 12,
      sortBy: { column: "created_at", order: "desc" },
    });
    if (error) throw Error("Unable to list files. Try Refresh.");
    if (!data.length && index > 0) return load(index - 1);
    list(
      data
        .slice(0, 12)
        .map((f) => ({
          name: f.name,
          created_at: f.created_at || "",
          metadata: { size: Number(f.metadata?.size) || 0 },
        })),
    );
    next(data.length > 12);
    go(index);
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
    enter(true);
    await load(0);
  }
  async function upload(files: File[]) {
    let count = 0;
    try {
      for (const file of files) {
        if (!key.current || !live.current) return;
        working("Uploading " + (count + 1) + " of " + files.length);
        const id = crypto.randomUUID(),
          encrypted = await seal(key.current, id, file);
        if (!live.current) return;
        const { error } = await bucket.upload(id, encrypted, {
          contentType: "application/octet-stream",
          cacheControl: "0",
        });
        if (error)
          throw Error("Upload failed. Check storage space or connection.");
        count++;
      }
    } finally {
      if (count) await load(0);
    }
  }
  async function show(id: string) {
    const { data, error } = await bucket.download(id);
    if (!live.current || !key.current) return;
    if (error) throw Error("Could not download file.");
    const file = await unseal(key.current, id, data).catch(() => {
      throw Error("Could not decrypt this file.");
    });
    if (!live.current) return;
    release();
    url.current = URL.createObjectURL(file);
    view({ src: url.current, video: file.type.startsWith("video/") });
  }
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
          {open ? "Lock" : "Close"}
        </button>
      </div>
      {!open ? (
        envelope === null ? (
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
        )
      ) : media ? (
        <>
          <button
            onClick={() => {
              release();
              warn("");
            }}
          >
            ← Back to files
          </button>
          {media.video ? (
            <video
              controls
              playsInline
              disablePictureInPicture
              src={media.src}
              onError={() => warn("This browser could not play the video.")}
            />
          ) : (
            <img
              alt="Private image"
              src={media.src}
              onError={() => warn("This browser could not display the image.")}
            />
          )}
          <a href={media.src} download="private-file">
            Download decrypted copy
          </a>
        </>
      ) : (
        <>
          <p>
            Images, screenshots and videos up to 48 MB each. Only upload lawful
            media you have permission to store.
          </p>
          <label className="filePick">
            <Upload size={18} />
            Upload files
            <input
              disabled={!!busy}
              type="file"
              accept={types.join(",")}
              multiple
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                e.target.value = "";
                void run("Encrypting…", () => upload(files));
              }}
            />
          </label>
          {!items.length && !busy && !error && <p>No files yet.</p>}
          {items.map((f, i) => (
            <div className="roomRow" key={f.name}>
              <button
                disabled={!!busy}
                onClick={() => run("Decrypting…", () => show(f.name))}
              >
                File {page * 12 + i + 1} ·{" "}
                {new Date(f.created_at).toLocaleString()} ·{" "}
                {((f.metadata?.size || 0) / 1000000).toFixed(2)} MB
              </button>
              <button
                disabled={!!busy}
                aria-label={"Delete file " + (page * 12 + i + 1)}
                onClick={() => {
                  if (
                    confirm(
                      "Permanently delete file " +
                        (page * 12 + i + 1) +
                        " from the room?",
                    )
                  )
                    void run("Deleting…", async () => {
                      const { error } = await bucket.remove([f.name]);
                      if (error) throw Error("Delete failed.");
                      await load(page);
                    });
                }}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          <div className="roomHead">
            {page > 0 && (
              <button
                disabled={!!busy}
                onClick={() => run("Loading…", () => load(page - 1))}
              >
                Previous
              </button>
            )}
            <button
              disabled={!!busy}
              onClick={() => run("Loading…", () => load(page))}
            >
              Refresh
            </button>
            {more && (
              <button
                disabled={!!busy}
                onClick={() => run("Loading…", () => load(page + 1))}
              >
                Next
              </button>
            )}
          </div>
        </>
      )}
      <p role="status">{busy || error}</p>
      <small>
        Locks when hidden or after five minutes without interaction. Downloaded
        copies stay on your device.
      </small>
    </dialog>
  );
}
