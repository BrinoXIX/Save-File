import { moveCrop } from "./cropMath.mjs";
import {
  useLayoutEffect,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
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
      fetchPriority="high"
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
function CropStage({
  children,
  original,
  change,
  busy,
}: {
  children: ReactNode;
  original: React.RefObject<HTMLDialogElement | null>;
  change: React.Dispatch<React.SetStateAction<Art>>;
  busy: boolean;
}) {
  const area = useRef<HTMLDivElement>(null),
    content = useRef<HTMLDivElement>(null),
    frame = useRef<HTMLDivElement>(null);
  const fallbackImage = useRef<HTMLImageElement | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const [guides, grid] = useState(false);
  useLayoutEffect(() => {
    const target = original.current
      ?.previousElementSibling as HTMLElement | null;
    const surface = area.current!,
      body = content.current!,
      box = frame.current!;
    if (!target) return;
    function layout() {
      const width = target!.offsetWidth;
      if (!width) return;
      body.style.width = width + "px";
      const height = body.offsetHeight;
      if (!height) return;
      const scale = Math.min(
        surface.clientWidth / width,
        surface.clientHeight / height,
        1,
      );
      body.style.transform = "scale(" + scale + ")";
      box.style.width = width * scale + "px";
      box.style.height = height * scale + "px";
    }
    if (target.classList.contains("winterHome")) {
      const image = (fallbackImage.current = new Image());
      image.src = "/webcity.webp";
    }
    const watcher = new ResizeObserver(layout);
    for (const e of [target, surface, body]) watcher.observe(e);
    layout();
    return () => watcher.disconnect();
  }, [original]);
  function adjust(
    dx: number,
    dy: number,
    ratio: number,
    cx: number,
    cy: number,
  ) {
    if (busy) return;
    const rect = frame.current!.getBoundingClientRect();
    const img =
      content.current!.querySelector<HTMLImageElement>(".artBack img");
    if (!img?.naturalWidth) {
      if (!content.current!.querySelector(".artBack")) {
        const fallback = fallbackImage.current;
        if (!fallback?.naturalWidth) return;
        return apply(fallback);
      }
      return;
    }
    apply(img);
    function apply(source: HTMLImageElement) {
      const w = source.naturalWidth,
        h = source.naturalHeight;
      change((a) =>
        moveCrop(
          a,
          w,
          h,
          rect.width,
          rect.height,
          dx,
          dy,
          a.zoom * ratio,
          (cx - rect.left) / rect.width,
          (cy - rect.top) / rect.height,
        ),
      );
    }
  }
  function gesture() {
    const [a, b] = Array.from(pointers.current.values());
    return b
      ? {
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2,
          d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        }
      : { ...a, d: 1 };
  }
  return (
    <div className="cropWorkspace">
      <div className="cropArea" ref={area}>
        <div
          className="cropFrame"
          ref={frame}
          data-guides={guides}
          role="group"
          aria-label="Live banner crop. Drag to position or use arrow keys."
          tabIndex={0}
          onPointerDown={(e) => {
            if (busy || e.button !== 0 || pointers.current.size >= 2) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          }}
          onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
          onPointerUp={(e) => pointers.current.delete(e.pointerId)}
          onLostPointerCapture={(e) => pointers.current.delete(e.pointerId)}
          onPointerMove={(e) => {
            if (!pointers.current.has(e.pointerId)) return;
            const start = gesture();
            pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            const end = gesture();
            adjust(
              end.x - start.x,
              end.y - start.y,
              end.d / start.d,
              start.x,
              start.y,
            );
          }}
          onWheel={(e) => {
            if (!e.ctrlKey && !e.metaKey && e.deltaY)
              adjust(
                0,
                0,
                e.deltaY < 0 ? 1.05 : 1 / 1.05,
                e.clientX,
                e.clientY,
              );
          }}
          onKeyDown={(e) => {
            const shift = e.shiftKey ? 12 : 2;
            const keys: Record<string, number[]> = {
              ArrowLeft: [-shift, 0],
              ArrowRight: [shift, 0],
              ArrowUp: [0, -shift],
              ArrowDown: [0, shift],
              "+": [0, 0, 1.1],
              "-": [0, 0, 1 / 1.1],
            };
            const v = keys[e.key];
            if (!Array.isArray(v)) return;
            e.preventDefault();
            const r = e.currentTarget.getBoundingClientRect();
            adjust(
              v[0],
              v[1],
              v[2] || 1,
              r.left + r.width / 2,
              r.top + r.height / 2,
            );
          }}
        >
          <div inert className="cropContent" ref={content}>
            {children}
          </div>
        </div>
      </div>
      <div className="cropTools">
        <span>Drag to move · Pinch or scroll to zoom</span>
        <button
          type="button"
          aria-pressed={guides}
          onClick={() => grid(!guides)}
        >
          Grid
        </button>
      </div>
    </div>
  );
}

const warmed = new Map<string, Art>();
export function clearArt() {
  warmed.clear();
}
export async function warmArt(uid: string, slot: string, logo: string) {
  const { data, error } = await supabase!
    .from("sf_banners")
    .select("settings")
    .eq("member", uid)
    .eq("slot", slot)
    .maybeSingle();
  const k = uid + "/" + slot;
  if (error || warmed.has(k)) return;
  const art = parse(data?.settings ?? { logo });
  warmed.set(k, art);
  for (const url of [art.background, art.poster, art.logo])
    if (url) new Image().src = url;
}
type Props = {
  uid?: string;
  slot: string;
  legacy?: string;
  children: (art: Art, edit: ReactNode, preview: boolean) => ReactNode;
  onSave?: (a: Art) => Promise<void>;
  disabled?: boolean;
};
export function Studio({
  uid,
  slot,
  children,
  legacy = "",
  onSave,
  disabled,
}: Props) {
  const [saved, set] = useState<Art | null>(
      () => warmed.get(uid + "/" + slot) ?? null,
    ),
    [draft, change] = useState<Art>(base),
    [busy, lock] = useState(false),
    [error, warn] = useState(""),
    [failed, problem] = useState(false),
    [open, show] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const [large, enlarge] = useState(false),
    [before, compare] = useState(false);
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
          if (!error) {
            const art = parse(data?.settings ?? { logo: legacy });
            if (uid) {
              if (warmed.size >= 8) warmed.clear();
              warmed.set(uid + "/" + slot, art);
            }
            set(art);
          }
        });
    return () => {
      active = false;
    };
  }, [slot, disabled, legacy]);
  async function save() {
    if (!supabase || busy || before) return;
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
      if (uid) warmed.set(uid + "/" + slot, draft);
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
        {name} <output>{Math.round(draft[k])}%</output>
        <input
          type="range"
          min={min}
          max={max}
          value={Math.round(draft[k])}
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
        compare(false);
        enlarge(false);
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
        aria-label="Banner editor"
        data-large={large}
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
            <div className="studioHead">
              <strong>{home ? "Dashboard banner" : "Game banner"}</strong>
              <button
                type="button"
                disabled={busy}
                aria-pressed={before}
                onClick={() => compare(!before)}
              >
                {before ? "Show edits" : "Before"}
              </button>
              <button
                type="button"
                aria-pressed={large}
                onClick={() => enlarge(!large)}
              >
                {large ? "Edit" : "Expand"}
              </button>
              <button
                type="button"
                aria-label="Close"
                disabled={busy}
                onClick={() => ref.current?.close()}
              >
                <X />
              </button>
            </div>
            <div className="studioMain">
              <CropStage original={ref} change={change} busy={busy || before}>
                {children(
                  before
                    ? saved!
                    : {
                        ...draft,
                        ...Object.fromEntries(
                          (["background", "logo", "poster"] as const)
                            .filter(
                              (k) =>
                                draft[k] &&
                                !draft[k].startsWith("data:") &&
                                !safe(draft[k]),
                            )
                            .map((k) => [k, ""]),
                        ),
                      },
                  edit,
                  false,
                )}
              </CropStage>
              <fieldset disabled={busy || before} aria-label="Banner controls">
                {(
                  (home
                    ? ["background"]
                    : ["background", "poster", "logo"]) as Layer[]
                ).map((k) => (
                  <div className="studioLayer" key={k}>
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
                            change({
                              ...draft,
                              ...(k === "background"
                                ? { zoom: 100, x: 50, y: 50 }
                                : {}),
                              [k]: await encode(f, k),
                            });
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
                        onClick={() =>
                          change({
                            ...draft,
                            ...(k === "background"
                              ? { zoom: 100, x: 50, y: 50, dark: 25 }
                              : {}),
                            [k]: "",
                          })
                        }
                      >
                        Remove {k}
                      </button>
                    )}
                    {k === "background" ? (
                      <>
                        <div className="cropActions">
                          <button
                            type="button"
                            onClick={() => change({ ...draft, x: 50, y: 50 })}
                          >
                            Center
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              change({ ...draft, x: 50, y: 50, zoom: 100 })
                            }
                          >
                            Reset crop
                          </button>
                        </div>
                        {range("zoom", "Zoom", 100, 400)}
                        {range("x", "Horizontal")}
                        {range("y", "Vertical")}
                        {range("dark", "Shade", 0, 85)}
                      </>
                    ) : k === "poster" ? (
                      range("cover", "Poster size", 50, 135)
                    ) : (
                      range("mark", "Logo size", 40, 150)
                    )}
                  </div>
                ))}
              </fieldset>
            </div>
            {error && <p role="alert">{error}</p>}
            <div className="studioFoot">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  compare(false);
                  change(base);
                }}
              >
                Reset artwork
              </button>
              <button className="primary" disabled={busy || before}>
                {busy ? "Working…" : home ? "Save banner" : "Save & feature"}
              </button>
            </div>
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
            a.dark !== 25) && <Backdrop art={a} url="/webcity.webp" />}
          {edit}
          {children}
        </div>
      )}
    </Studio>
  );
}
