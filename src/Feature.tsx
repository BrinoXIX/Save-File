import { useTitle, EditShared, Connections } from "./TitleDesk";
import { founder } from "./Circle";
import "./detail.css";
import {ListButton} from "./Lists"
import { tilt, resetTilt } from "./depth";
import { Extras, Game } from "./Archive";
import { useEffect, useState, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  X,
  Star,
  Gamepad2,
  Clapperboard,
  CalendarDays,
  Layers,
  Monitor,
  UsersRound,
  ChevronDown,
  Images,
  Check,
  ImagePlus,
  Pencil,
  Expand,
  Trash2,
} from "lucide-react";
import { supabase } from "./supabase";

type Entry = {
  id: string;
  status: string;
  title: string;
  poster: string;
  rating: number | null;
  release: string;
  review?: string;
  synopsis: string;
  genre?: string;
  developer?: string;
  rawgId?: number;
  tmdb_id?: number | null;
  kind?: string;
  backdrop?: string;
  genres?: string;
  season?: number;
  episode?: number;
  credits?: string;
  logo?: string;
};
type Shot = { image: string; slot?: number; id?: string };
const db = supabase!;
export function visit(group: string, id: string) {
  if (location.hash === "#" + group)
    sessionStorage.setItem("return-" + group, String(scrollY));
  location.hash = group + "/" + id;
}
export function useRestore(group: string) {
  const detail = location.hash.startsWith("#" + group + "/");
  const prior = useRef(detail);
  useEffect(() => {
    const restore = prior.current && !detail;
    prior.current = detail;
    if (restore) {
      const frame = requestAnimationFrame(() =>
        window.scrollTo({
          top: Number(sessionStorage.getItem("return-" + group)),
          behavior: "instant",
        }),
      );
      return () => cancelAnimationFrame(frame);
    }
  }, [detail, group]);
}
async function resize(file: File) {
  if (!file.type.startsWith("image/") || file.size > 25000000)
    throw Error("Choose an image smaller than 25 MB.");
  const img = new Image(),
    url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    for (const limit of [1920, 1440, 1024]) {
      const scale = Math.min(1, limit / Math.max(img.width, img.height));
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas
        .getContext("2d")!
        .drawImage(img, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", 0.84);
      if (data.length < 850000 && data.startsWith("data:image/jpeg"))
        return data;
    }
    throw Error("Try a smaller image.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
export default function Feature({
  entry: e,
  uid,
  status,
  edit,
  others,
  remove,
}: {
  entry: Entry;
  uid: string;
  status: string;
  edit: () => void;
  others: Entry[];
  remove?: () => void;
}) {
  const t = useTitle(e),
    v = t.display;
  const [full, expand] = useState(false);
  const film = !!e.kind,
    group = film ? "screenfile" : "games",
    key = film ? "film" : "game",
    sample = e.id.startsWith("sample");
  const [mine, setMine] = useState<Shot[]>([]),
    [catalog, setCatalog] = useState<Shot[]>([]),
    [active, show] = useState<Shot>(),
    [note, message] = useState(""),
    [busy, lock] = useState(false),
    [pending, wait] = useState(true),
    [failed, fail] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const shots = [...mine, ...catalog],
    index = shots.findIndex((s) => s.image === active?.image);
  const [art, custom] = useState<{
    background?: string;
    poster?: string;
    logo?: string;
  }>({});
  const [chosen, choose] = useState("");
  const cover =
    chosen ||
    art.background ||
    v.backdrop ||
    catalog[0]?.image ||
    mine[0]?.image ||
    v.poster?.replace("library_600x900_2x.jpg", "library_hero.jpg");
  const source = cover === failed ? v.poster : cover;

  const poster = art.poster || v.poster;
  const reel = Array.from(
    new Set(
      [art.background, v.backdrop, ...shots.map((s) => s.image)].filter(
        Boolean,
      ),
    ),
  ) as string[];
  const position = reel.indexOf(source);
  function slide(n: number) {
    const img = reel[(Math.max(0, position) + n + reel.length) % reel.length];
    fail("");
    choose(img);
  }
  const type = film ? (e.kind === "tv" ? "Series" : "Movie") : "Game";

  useEffect(() => {
    const signal = new AbortController();
    if (!film && !sample)
      db.from("sf_banners")
        .select("settings")
        .eq("slot", "game:" + e.id)
        .abortSignal(signal.signal)
        .maybeSingle()
        .then(({ data }) => {
          if (!signal.signal.aborted && data?.settings) custom(data.settings);
        });
    const refresh = async () => {
      if (sample) return;
      const { data, error } = await db
        .from("sf_captures")
        .select("id,slot,image")
        .eq(key, e.id)
        .order("slot")
        .abortSignal(signal.signal);
      if (signal.signal.aborted) return;
      if (error)
        message("Unable to load private captures. Reopen this title to retry.");
      else setMine(data || []);
    };
    void refresh();
    window.addEventListener("focus", refresh);
    async function browse() {
      const path = e.rawgId
        ? "/api/rawg?id=" + e.rawgId + "&screenshots=1"
        : e.tmdb_id
          ? "/api/tmdb?type=" +
            e.kind +
            "&id=" +
            e.tmdb_id +
            "&stills=1&related=1"
          : "";
      if (!path) return;
      const {
        data: { session },
      } = await db.auth.getSession();
      if (!session) return;
      const r = await fetch(path, {
        signal: signal.signal,
        headers: { Authorization: "Bearer " + session.access_token },
      });
      if (!r.ok) throw Error();
      const data = await r.json();
      if (film) t.fill(data);
      const urls: string[] = film
        ? (data.images?.backdrops || []).map(
            (s: any) => "https://image.tmdb.org/t/p/w1280" + s.file_path,
          )
        : (data.results || []).map((s: any) => s.image);
      setCatalog(
        urls
          .filter((u) => /^https:\/\//.test(u))
          .slice(0, 10)
          .map((image) => ({ image })),
      );
    }
    browse()
      .catch(() => {
        if (!signal.signal.aborted)
          message(
            "Catalog images unavailable. You can still upload your own captures.",
          );
      })
      .finally(() => wait(false));
    return () => {
      signal.abort();
      window.removeEventListener("focus", refresh);
    };
  }, [e.id, e.rawgId, e.tmdb_id, e.kind]);
  async function upload(file: File) {
    lock(true);
    message("");
    try {
      const slot = [1, 2, 3, 4, 5, 6].find(
        (s) => !mine.some((i) => i.slot === s),
      );
      if (!slot) return;
      const image = await resize(file);
      const { data, error } = await db
        .from("sf_captures")
        .insert({ [key]: e.id, slot, image })
        .select("id,slot")
        .single();
      if (error)
        throw Error("Could not save. Reopen this title and try again.");
      setMine((old) =>
        [...old, { ...data, image }].sort((a, b) => a.slot! - b.slot!),
      );
    } catch (error) {
      message(
        error instanceof Error ? error.message : "Unable to import this image.",
      );
    } finally {
      lock(false);
    }
  }
  async function erase() {
    if (!active?.id || !confirm("Delete this screenshot on all your devices?"))
      return;
    lock(true);
    const { error } = await db.from("sf_captures").delete().eq("id", active.id);
    if (error) message("Could not delete screenshot.");
    else {
      choose("");
      setMine((old) => old.filter((s) => s.id !== active.id));
    }
    dialog.current?.close();
    lock(false);
  }
  function next(n: number) {
    if (!busy && shots.length)
      show(shots[(index + n + shots.length) % shots.length]);
  }
  const about =
    v.synopsis?.replace(/^#{1,6}\s*/gm, "").trim() || "No synopsis added.";
  const release =
    v.release && /^\d{4}-\d\d-\d\d$/.test(v.release)
      ? new Date(v.release + "T00:00:00Z").toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
          timeZone: "UTC",
        })
      : v.release;
  const Emblem = film ? Clapperboard : Gamepad2;
  const [expandedCover, inspect] = useState(false);
  const coverDialog = useRef<HTMLDialogElement>(null);
  const facts = [
    { label: "Genres", value: v.genre, icon: Layers },
    film
      ? { label: "Cast", value: v.credits, icon: UsersRound }
      : { label: "Platforms", value: v.platform, icon: Monitor },
    ...(e.kind === "tv"
      ? [
          {
            label: "Progress",
            value: "Season " + e.season + " · Episode " + e.episode,
            icon: Clapperboard,
          },
        ]
      : []),
  ].filter((item) => item.value);
  return (
    <main className="titlePage folio" data-medium={film ? "film" : "game"}>
      <div className="folioWrap">
        <div className="trailV6">
          <a href={"#" + group}>
            <ChevronLeft size={17} />
            {film ? "ScreenFile" : "Games"}
          </a>
          <span aria-hidden="true">/</span>
          <span>{v.title}</span>
          <button
            onClick={() =>
              document
                .getElementById("frames")
                ?.scrollIntoView({ block: "start" })
            }
          >
            <Images size={16} />
            Gallery{shots.length ? " · " + shots.length : ""}
          </button>
        </div>
        <div className="folioCols">
          <div className="fanart">
            {source && (
              <img
                key={source}
                src={source}
                fetchPriority="high"
                onError={() => fail(source)}
                alt=""
              />
            )}
            {reel.length > 1 && (
              <div className="stillTools">
                <button
                  aria-label="Previous backdrop"
                  onClick={() => slide(-1)}
                >
                  <ChevronLeft size={18} />
                </button>
                <span aria-live="polite">
                  {String(Math.max(0, position) + 1).padStart(2, "0")} /{" "}
                  {String(reel.length).padStart(2, "0")}
                </span>
                <button aria-label="Next backdrop" onClick={() => slide(1)}>
                  <ChevronRight size={18} />
                </button>
              </div>
            )}
          </div>
          <div className="sleeve">
            {poster ? (
              <button
                className="caseArt"
                aria-label={"Expand cover for " + v.title}
                onPointerMove={tilt}
                onPointerLeave={resetTilt}
                onClick={() => {
                  inspect(true);
                  coverDialog.current?.showModal();
                }}
              >
                <img
                  className="coverV6"
                  src={poster}
                  alt={v.title + " cover"}
                />
                <span>
                  <Expand size={15} />
                </span>
              </button>
            ) : (
              <div className="caseArt emptyCover">
                <Emblem size={46} />
              </div>
            )}
          </div>
          <header className="titleBand">
            <div className="titleKicker">
              <Emblem size={17} />
              {type}
              <i />
              {film ? "ScreenFile" : "SaveFile"}
            </div>
            <h1>{v.title}</h1>
            <div className="bylineV6">
              {v.creator && <strong>{v.creator}</strong>}
              {release && (
                <span>
                  <CalendarDays size={15} />
                  {release}
                </span>
              )}
            </div>
          </header>
          <aside>
            <div className="pinV6">
              <div className="trackV6">
                <div className="trackLine">
                  <b>
                    {e.status === "completed" ? <Check size={15} /> : <i />}
                    {status}
                  </b>
                  {e.rating != null && (
                    <span>
                      <Star size={15} fill="currentColor" />
                      {e.rating}
                      <small>/10</small>
                    </span>
                  )}
                </div>
                <button className="hotV6" onClick={edit}>
                  <Pencil size={15} />
                  {sample
                    ? "Save to library"
                    : film
                      ? "Edit title"
                      : "Edit game"}
                </button>
                {!sample && <ListButton uid={uid} entry={group+"/"+e.id}/> }
                {uid === founder && <EditShared t={t} />}
                {!sample && (
                  <a
                    href={
                      "#tonight?" +
                      new URLSearchParams({
                        kind: e.kind || "game",
                        title: v.title,
                      })
                    }
                  >
                    Suggest for Tonight ↗
                  </a>
                )}
                {!film && !sample && <Extras game={e as Game} />}
              </div>
            </div>
          </aside>
          <div className="folioText">
            <h2>{film ? "Synopsis" : "About the game"}</h2>
            {t.error && <button onClick={t.retry}>{t.error} Retry</button>}
            <p className="synV6">
              {full || about.length <= 425
                ? about
                : about.slice(0, 425).replace(/\s+\S*$/, "") + "…"}
            </p>
            {about.length > 425 && (
              <button
                className="readV6"
                aria-expanded={full}
                onClick={() => expand(!full)}
              >
                {full ? "Show less" : "Show more"} <ChevronDown size={15} />
              </button>
            )}
            {!!facts.length && (
              <dl className="metaV6">
                {facts.map(({ label, value, icon: Icon }) => (
                  <div key={label}>
                    <dt>
                      <Icon size={15} />
                      {label}
                    </dt>
                    <dd>
                      {value.split(/[,·]/).map((x, i) => (
                        <span key={i}>{x.trim()}</span>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            <Connections key={t.source} t={t} others={others} uid={uid} />
            <section id="frames">
              <div className="frameTop">
                <h2>Screenshots</h2>
                {!sample && (
                  <label>
                    <ImagePlus size={18} />
                    {busy
                      ? "Saving…"
                      : mine.length === 6
                        ? "6 / 6 saved"
                        : "Upload · " + mine.length + "/6"}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={busy || mine.length === 6}
                      onChange={(ev) => {
                        const f = ev.target.files?.[0];
                        if (f) void upload(f);
                        ev.target.value = "";
                      }}
                    />
                  </label>
                )}
              </div>
              <p role="status">
                {note ||
                  (!shots.length
                    ? pending
                      ? "Loading gallery…"
                      : sample
                        ? "Save this game to upload screenshots."
                        : "No screenshots yet."
                    : "")}
                {!sample && " Your uploads are private."}
              </p>
              <div className="frameRail">
                {shots.map((s, i) => (
                  <button
                    key={s.id || s.image}
                    aria-label={"Expand screenshot " + (i + 1)}
                    onClick={() => {
                      show(s);
                      dialog.current?.showModal();
                    }}
                  >
                    <img loading="lazy" src={s.image} alt="" />
                    <span>
                      {s.id ? "Mine" : film ? "TMDB" : "RAWG"}{" "}
                      <Expand size={15} />
                    </span>
                  </button>
                ))}
              </div>
            </section>
            {remove && (
              <button className="sf-text-button" onClick={remove}>
                Remove from collection
              </button>
            )}
          </div>
        </div>
      </div>
      <footer>
        {film
          ? "Images and metadata by TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB."
          : "Game images by RAWG"}
      </footer>
      <dialog
        className="viewer coverDialog"
        aria-label="Cover preview"
        ref={coverDialog}
        onClose={() => inspect(false)}
        onClick={(ev) => {
          if (ev.target === ev.currentTarget) coverDialog.current?.close();
        }}
      >
        {expandedCover && (
          <>
            <img src={poster} alt={v.title + " cover"} />
            <div>
              <button
                aria-label="Close cover"
                onClick={() => coverDialog.current?.close()}
              >
                <X />
              </button>
            </div>
          </>
        )}
      </dialog>
      <dialog
        className="viewer"
        ref={dialog}
        onClose={() => show(undefined)}
        onKeyDown={(ev) => {
          if (ev.key === "ArrowRight") next(1);
          if (ev.key === "ArrowLeft") next(-1);
        }}
      >
        {active && (
          <>
            <img src={active.image} alt={e.title + " screenshot"} />
            <div>
              <button aria-label="Previous image" onClick={() => next(-1)}>
                <ChevronLeft />
              </button>
              {index + 1} / {shots.length}
              <button aria-label="Next image" onClick={() => next(1)}>
                <ChevronRight />
              </button>
              {active.id && (
                <button
                  disabled={busy}
                  aria-label="Delete screenshot"
                  onClick={erase}
                >
                  <Trash2 />
                </button>
              )}
              <button
                aria-label="Close gallery"
                onClick={() => dialog.current?.close()}
              >
                <X />
              </button>
            </div>
          </>
        )}
      </dialog>
    </main>
  );
}
