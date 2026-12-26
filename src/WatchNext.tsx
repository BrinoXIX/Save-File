import { useState, useRef } from "react";
import {
  Clapperboard,
  Shuffle,
  Bookmark,
  ArrowUpRight,
  Film,
} from "lucide-react";
import type { Title } from "./ScreenFile";
type Kind = Title["kind"];
type Props = {
  items: Title[];
  loading: boolean;
  error: string;
  retry: () => void;
  tmdb: (p: URLSearchParams) => Promise<any>;
  convert: (d: any, k: Kind) => Title;
  save: (t: Title) => Promise<Title>;
};
type Pick = { entry: Title; maker: string; length: string; score: string };
type Candidate = { id: number; title: string; release: string };
const genres: [string, number, number][] = [
  ["Action", 28, 10759],
  ["Animation", 16, 16],
  ["Comedy", 35, 35],
  ["Crime", 80, 80],
  ["Documentary", 99, 99],
  ["Drama", 18, 18],
  ["Family", 10751, 10751],
  ["Mystery", 9648, 9648],
  ["Science fiction", 878, 10765],
  ["Horror", 27, 0],
  ["Romance", 10749, 0],
  ["Thriller", 53, 0],
  ["Reality", 0, 10764],
];
function inCinema(items: Title[], kind: Kind, c: Candidate) {
  return items.find(
    (i) =>
      i.kind === kind &&
      (i.tmdb_id === c.id ||
        (!i.tmdb_id &&
          i.title.trim().toLowerCase() === c.title.trim().toLowerCase() &&
          (!i.release || i.release.slice(0, 4) === c.release.slice(0, 4)))),
  );
}
export default function WatchNext({
  items,
  loading,
  error,
  retry,
  tmdb,
  convert,
  save,
}: Props) {
  const [format, setFormat] = useState(""),
    [genre, setGenre] = useState(""),
    [pick, setPick] = useState<Pick>(),
    [busy, setBusy] = useState(""),
    [message, warn] = useState("");
  const seen = useRef(new Set<string>());
  const entry = pick?.entry;
  const saved =
    entry &&
    inCinema(items, entry.kind, {
      id: entry.tmdb_id!,
      title: entry.title,
      release: entry.release,
    });
  async function run(action: "draw" | "save") {
    if (busy || loading || error) return;
    setBusy(action);
    warn("");
    try {
      if (action === "save") {
        if (entry && !saved) await save(entry);
        return;
      }
      const first: Kind =
        format === "movie" || format === "tv"
          ? format
          : Math.random() < 0.5
            ? "movie"
            : "tv";
      const types: Kind[] = format
        ? [first]
        : [first, first === "tv" ? "movie" : "tv"];
      for (const type of types) {
        const selected = genres.find((g) => g[0] === genre);
        const params = new URLSearchParams({
          discover: "1",
          type,
          genre: selected ? String(selected[type === "movie" ? 1 : 2]) : "",
        });
        for (let page = 0; page < 2; page++) {
          if (page) params.set("first", "1");
          const data = await tmdb(params);
          const pool = (data.results as Candidate[]).filter(
            (c) => !seen.current.has(type + c.id) && !inCinema(items, type, c),
          );
          if (!pool.length) continue;
          const c = pool[Math.floor(Math.random() * pool.length)];
          const d = await tmdb(
            new URLSearchParams({ type, id: String(c.id), stills: "1" }),
          );
          if (d.id !== c.id || d.adult || !d.poster_path || !d.overview)
            continue;
          const entry = convert(d, type);
          const makers =
            type === "tv"
              ? d.created_by
              : d.credits?.crew?.filter((x: any) => x.job === "Director");
          const length =
            type === "movie"
              ? d.runtime
                ? d.runtime + " min"
                : ""
              : d.number_of_seasons
                ? d.number_of_seasons +
                  " season" +
                  (d.number_of_seasons === 1 ? "" : "s")
                : "";
          // Give the artwork a head start so the flip shows the poster even on a cold cache.
          const poster = new Image();
          poster.src = entry.poster;
          if (poster.decode) await Promise.race([
            poster.decode().catch(() => {}),
            new Promise(resolve => setTimeout(resolve, 900)),
          ]);
          seen.current.add(type + c.id);
          setPick({
            entry,
            maker: makers?.map((x: any) => x.name).join(", ") || "",
            length,
            score: d.vote_count
              ? "★ " + Number(d.vote_average).toFixed(1) + " / 10 on TMDB"
              : "",
          });
          return;
        }
      }
      warn("No new matches this time. Try another genre or roll again.");
    } catch (e: any) {
      warn(
        e.code === "23505"
          ? "Already in your cinema."
          : e.message || "Could not complete the request. Please try again.",
      );
    } finally {
      setBusy("");
    }
  }
  return (
    <main className="drawPage watchNext">
      <nav className="pickSwitch" aria-label="Discover">
        <a href="#discover">Games</a>
        <a aria-current="page" href="#screenfile/discover">
          Movies &amp; series
        </a>
        <a href="#screenfile">My cinema ↗</a>
      </nav>
      <section className="drawHead">
        <div className="reelDeck" aria-hidden="true">
          {[-1, 1, 0].map((n) => (
            <div key={n}>
              <Film />
              <b>SCREENFILE</b>
              <span>✦</span>
            </div>
          ))}
        </div>
        <small>SCREENFILE　 /　 DISCOVER</small>
        <h1>
          What should I<br />
          watch next?
        </h1>
        <p>Pick a mood or let chance choose a title outside your collection.</p>
        <div className="drawTools">
          <select
            value={format}
            disabled={!!busy}
            aria-label="Format"
            onChange={(e) => {
              setFormat(e.target.value);
              setGenre("");
            }}
          >
            <option value="">Either</option>
            <option value="movie">Movies</option>
            <option value="tv">Series</option>
          </select>
          <select
            value={genre}
            disabled={!!busy}
            aria-label="Genre"
            onChange={(e) => setGenre(e.target.value)}
          >
            <option value="">Any genre</option>
            {genres
              .filter(([, m, t]) =>
                format === "movie" ? m : format === "tv" ? t : m && t,
              )
              .map(([g]) => (
                <option key={g}>{g}</option>
              ))}
          </select>
          <button
            disabled={!!busy || loading || !!error}
            onClick={() => run("draw")}
          >
            <Shuffle size={19} />
            {busy === "draw"
              ? "Finding a title…"
              : pick
                ? "Roll again"
                : "Generate a pick"}
          </button>
        </div>
      </section>
      {error ? (
        <p role="alert">
          {error} <button onClick={retry}>Retry</button>
        </p>
      ) : (
        message && <p role="alert">{message}</p>
      )}
      <div role="status">
        {loading ? (
          "Checking your cinema…"
        ) : busy === "draw" ? (
          <div className="projector">
            <Clapperboard />
            Searching TMDB…
          </div>
        ) : (
          pick &&
          entry && (
            <article className="drawResult" key={entry.id}>
              {entry.backdrop && (
                <img src={entry.backdrop} className="drawScene" alt="" />
              )}
              <div
                className="filmTilt"
                onPointerMove={(e) => {
                  if (
                    e.pointerType !== "mouse" ||
                    matchMedia("(prefers-reduced-motion: reduce)").matches
                  )
                    return;
                  const el = e.currentTarget,
                    b = el.getBoundingClientRect();
                  el.style.setProperty(
                    "--pitch",
                    (0.5 - (e.clientY - b.top) / b.height) * 24 + "deg",
                  );
                  el.style.setProperty(
                    "--yaw",
                    ((e.clientX - b.left) / b.width - 0.5) * 36 + "deg",
                  );
                }}
                onPointerLeave={(e) => e.currentTarget.removeAttribute("style")}
              >
                <div className="filmFlip">
                  <div className="filmCase">
                    <img src={entry.poster} alt={entry.title + " poster"} />
                  </div>
                </div>
              </div>
              <div className="drawCopy">
                <small>
                  {[
                    entry.kind === "movie" ? "Movie" : "Series",
                    pick.length,
                    pick.score,
                  ]
                    .filter(Boolean)
                    .join("　·　")}
                </small>
                {entry.logo && (
                  <img
                    className="watchLogo"
                    src={entry.logo}
                    alt=""
                    onError={(e) => (e.currentTarget.hidden = true)}
                  />
                )}
                <h2>{entry.title}</h2>
                <p>{entry.genres}</p>
                <dl>
                  {[
                    [
                      entry.kind === "tv" ? "Created by" : "Directed by",
                      pick.maker,
                    ],
                    [
                      entry.kind === "tv" ? "First aired" : "Released",
                      entry.release &&
                        new Date(
                          entry.release + "T00:00:00Z",
                        ).toLocaleDateString("en-GB", {
                          dateStyle: "long",
                          timeZone: "UTC",
                        }),
                    ],
                    ["Cast", entry.credits.split(", ").slice(0, 4).join(", ")],
                  ].map(
                    ([k, v]) =>
                      v && (
                        <div key={k}>
                          <dt>{k}</dt>
                          <dd>{v}</dd>
                        </div>
                      ),
                  )}
                </dl>
                <p>{entry.synopsis}</p>
                <div className="drawTools">
                  {saved ? (
                    <a href={"#screenfile/" + saved.id}>View in cinema ↗</a>
                  ) : (
                    <button
                      disabled={!!busy || !!error}
                      onClick={() => run("save")}
                    >
                      <Bookmark size={18} />
                      {busy === "save" ? "Saving…" : "Add to watchlist"}
                    </button>
                  )}
                  <a
                    href={
                      "https://www.themoviedb.org/" +
                      entry.kind +
                      "/" +
                      entry.tmdb_id
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    View on TMDB <ArrowUpRight size={17} />
                  </a>
                </div>
              </div>
            </article>
          )
        )}
      </div>
      <a href="https://www.themoviedb.org" target="_blank" rel="noreferrer">
        Metadata by TMDB ↗
      </a>
      <p>
        This product uses the TMDB API but is not endorsed or certified by TMDB.
      </p>
    </main>
  );
}
