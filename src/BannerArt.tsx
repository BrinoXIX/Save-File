import { useEffect, useState, useRef, type ReactNode } from "react";
import { ImagePlus, X } from "lucide-react";
import { supabase } from "./supabase";
import "./bannerArt.css";

const base = {
  background: "",
  poster: "",
  logo: "",
  zoom: 100,
  x: 50,
  y: 50,
  dark: 25,
  cover: 100,
  mark: 100,
};
export type Art = typeof base;
type Layer = "background" | "logo" | "poster";
const safe = (v: unknown): v is string =>
  typeof v === "string" &&
  (/^https:\/\/[^\s]+$/i.test(v) ||
    /^data:image\/(webp|png|jpeg);base64,[a-z0-9+/]+=*$/i.test(v));
function parse(o: any) {
  const result = { ...base };
  for (const k of ["background", "poster", "logo"] as const)
    if (safe(o?.[k])) result[k] = o[k];
  for (const k of ["zoom", "x", "y", "dark", "cover", "mark"] as const)
    if (Number.isFinite(o?.[k])) result[k] = o[k];
  return result;
}
async function encode(file: File, key: Layer) {
  if (!/^image\/(jpeg|webp|png|avif)$/i.test(file.type) || file.size > 20000000)
    throw Error("Choose a PNG, JPG, WebP or AVIF under 20 MB.");
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const max = key === "background" ? 2200 : 1080;
    for (let i = 0; i < 8; i++) {
      const ratio =
        Math.min(1, max / Math.max(bitmap.width, bitmap.height)) * 0.85 ** i;
      canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
      canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
      canvas
        .getContext("2d")!
        .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/webp", 0.88);
      if (safe(data) && data.length < (key === "background" ? 950000 : 490000))
        return data;
    }
    throw Error("Try a smaller image.");
  } finally {
    bitmap.close();
  }
}
export function Picture({
  url,
  fallback = "",
  alt = "",
  className = "",
  style,
  missing = null,
}: {
  url: string;
  fallback?: string;
  alt?: string;
  className?: string;
  style?: React.CSSProperties;
  missing?: ReactNode;
}) {
  const [failed, fail] = useState<string[]>([]);
  const src = [url, fallback].find((s) => s && !failed.includes(s));
  return src ? (
    <img
      src={src}
      alt={alt}
      className={className}
      style={style}
      onError={() => fail((list) => [...list, src])}
    />
  ) : (
    <>{missing}</>
  );
}
export function Backdrop({
  art,
  url,
  fallback,
}: {
  art: Art;
  url: string;
  fallback?: string;
}) {
  const pos = art.x + "% " + art.y + "%";
  return (
    <div className="artBack" style={{ backgroundColor: "#071c1d" }}>
      <Picture
        key={art.background + url}
        url={art.background || url}
        fallback={fallback || url}
        style={{
          objectPosition: pos,
          transformOrigin: pos,
          transform: "scale(" + art.zoom / 100 + ")",
          opacity: 1 - art.dark / 100,
        }}
      />
    </div>
  );
}
type Props = {
  slot: string;
  legacy?: string;
  children: (art: Art, edit: ReactNode, preview: boolean) => ReactNode;
  onSave?: (a: Art) => Promise<void>;
  disabled?: boolean;
};
export function Studio({
  slot,
  children,
  legacy = "",
  onSave,
  disabled,
}: Props) {
  const [saved, set] = useState<Art | null>(null),
    [draft, change] = useState<Art>(base),
    [busy, lock] = useState(false),
    [error, warn] = useState(""),
    [failed, problem] = useState(false),
    [open, show] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const home = slot === "dashboard";
  useEffect(() => {
    let active = true;
    if (supabase && !disabled)
      supabase
        .from("sf_banners")
        .select("settings")
        .eq("slot", slot)
        .maybeSingle()
        .then(({ data, error }) => {
          if (!active) return;
          problem(!!error);
          if (!error) set(parse(data?.settings ?? { logo: legacy }));
        });
    return () => {
      active = false;
    };
  }, [slot, disabled, legacy]);
  async function save() {
    if (!supabase || busy) return;
    lock(true);
    warn("");
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw Error("Sign in again to save.");
      const { error } = await supabase
        .from("sf_banners")
        .upsert(
          { member: user.id, slot, settings: draft },
          { onConflict: "member,slot" },
        );
      if (error) throw Error("Could not save artwork. Try again.");
      set(draft);
      await onSave?.(draft);
      ref.current?.close();
    } catch (e: any) {
      warn(e.message);
    } finally {
      lock(false);
    }
  }
  function range(
    k: "zoom" | "x" | "y" | "dark" | "cover" | "mark",
    name: string,
    min = 0,
    max = 100,
  ) {
    return (
      <label>
        {name} <output>{draft[k]}%</output>
        <input
          type="range"
          min={min}
          max={max}
          value={draft[k]}
          onChange={(e) => change({ ...draft, [k]: Number(e.target.value) })}
        />
      </label>
    );
  }
  const edit = disabled ? null : (
    <button
      type="button"
      className="artEdit"
      disabled={!saved || failed}
      onClick={() => {
        change(saved!);
        warn("");
        show(true);
        ref.current?.showModal();
      }}
    >
      <ImagePlus size={17} />
      {failed
        ? "Banner unavailable"
        : home && !saved?.background
          ? "Add banner"
          : "Edit banner"}
    </button>
  );
  return (
    <>
      {children(saved ?? { ...base, logo: legacy }, edit, false)}
      <dialog
        className="artStudio"
        ref={ref}
        onClose={() => show(false)}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        {open && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <header>
              <strong>
                {home ? "Dashboard banner" : "Save as featured game"}
              </strong>
              <button
                type="button"
                aria-label="Close"
                disabled={busy}
                onClick={() => ref.current?.close()}
              >
                <X />
              </button>
            </header>
            <div className="artPreview" inert>
              {children(parse(draft), null, true)}
            </div>
            <fieldset disabled={busy}>
              {(
                (home
                  ? ["background"]
                  : ["background", "poster", "logo"]) as Layer[]
              ).map((k) => (
                <section key={k}>
                  <strong>
                    {k === "background"
                      ? "Background"
                      : k === "logo"
                        ? "Title logo"
                        : "Poster"}
                  </strong>
                  <label className="uploadArt">
                    Upload image
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/avif"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (!f) return;
                        lock(true);
                        warn("");
                        try {
                          change({ ...draft, [k]: await encode(f, k) });
                        } catch {
                          warn(
                            "Use a valid PNG, JPG, WebP or AVIF under 20 MB.",
                          );
                        } finally {
                          lock(false);
                        }
                      }}
                    />
                  </label>
                  <input
                    aria-label={k + " URL"}
                    type="url"
                    pattern="https://.+"
                    maxLength={2048}
                    placeholder={
                      draft[k].startsWith("data:")
                        ? "Uploaded · replace with URL"
                        : "https://…"
                    }
                    value={draft[k].startsWith("data:") ? "" : draft[k]}
                    onChange={(e) =>
                      change({ ...draft, [k]: e.target.value.trim() })
                    }
                  />
                  {draft[k] && (
                    <button
                      type="button"
                      onClick={() => change({ ...draft, [k]: "" })}
                    >
                      Remove {k}
                    </button>
                  )}
                  {k === "background" ? (
                    <>
                      {range("zoom", "Zoom", 100, 250)}
                      {range("x", "Horizontal")}
                      {range("y", "Vertical")}
                      {range("dark", "Shade", 0, 85)}
                    </>
                  ) : k === "poster" ? (
                    range("cover", "Poster size", 50, 135)
                  ) : (
                    range("mark", "Logo size", 40, 150)
                  )}
                </section>
              ))}
            </fieldset>
            {error && <p role="alert">{error}</p>}
            <footer>
              <button
                type="button"
                disabled={busy}
                onClick={() => change(base)}
              >
                Reset artwork
              </button>
              <button className="primary" disabled={busy}>
                {busy ? "Working…" : "Save banner"}
              </button>
            </footer>
          </form>
        )}
      </dialog>
    </>
  );
}
export function HomeBanner({ children }: { children: ReactNode }) {
  return (
    <Studio slot="dashboard">
      {(a, edit) => (
        <div className="winterHome">
          {(a.background ||
            a.zoom !== 100 ||
            a.x !== 50 ||
            a.y !== 50 ||
            a.dark !== 25) && <Backdrop art={a} url="/lodge.webp" />}
          {edit}
          {children}
        </div>
      )}
    </Studio>
  );
}
