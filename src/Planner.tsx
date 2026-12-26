import { useEffect, useRef, useState } from "react";
import { useRows } from "./Archive";
import { supabase } from "./supabase";
import {
  PlanNav,
  paths,
  request,
  nominate,
  findPrice,
  Providers,
  label,
  useLookup,
} from "./PlanTools";
import { fetchGames, remember } from "./gameCache";
import { appFetch } from "./data";
import { validateGame } from "./validate.mjs";
const db = supabase!;
type Item = {
  id: number;
  kind: string;
  title: string;
  poster: string;
  date: string;
  genres: string[];
  summary: string;
};
const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
  }).format(n / 100);
const code = (x: Item) => x.kind + x.id;
const norm = (s: string) => s.toLowerCase().replace(/[®™]/g, "").trim();
const dateLabel = (d: string) =>
  new Date(d + "T12:00:00").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
function Search({
  initial,
  run,
  placeholder,
}: {
  initial: string;
  run: (s: string) => void;
  placeholder: string;
}) {
  const [text, type] = useState(initial);
  return (
    <form
      className="planLine planSearch"
      onSubmit={(e) => {
        e.preventDefault();
        run(text.trim());
      }}
    >
      <input
        required
        maxLength={150}
        value={text}
        onChange={(e) => type(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
      <button className="planPrimary" disabled={!text.trim()}>
        Search
      </button>
    </form>
  );
}
function Watch({ q }: { q: string }) {
  const [term, find] = useState(q),
    [pick, choose] = useState<any>();
  const result = useRef<HTMLElement>(null);
  useEffect(() => {
    if (pick) result.current?.scrollIntoView({ block: "start" });
  }, [pick]);
  const { data, state } = useLookup(
    term ? "tmdb?search=" + encodeURIComponent(term) : "",
  );
  return (
    <>
      <p>Check subscriptions, rentals and purchases by country.</p>
      <Search
        initial={q}
        run={(s) => {
          find(s);
          choose(null);
        }}
        placeholder="Find a movie or series"
      />
      {state}
      {pick && (
        <section
          ref={result}
          style={{ scrollMarginTop: 150 }}
          className="planPaper"
        >
          <h2>{pick.title || pick.name}</h2>
          <Providers id={pick.id} kind={pick.media_type} />
        </section>
      )}
      {data && !data.results.length && <p>No titles found.</p>}
      <div className="planRows">
        {data?.results.map((x: any) => (
          <button
            key={x.media_type + x.id}
            aria-pressed={
              x.id === pick?.id && x.media_type === pick?.media_type
            }
            onClick={() => choose(x)}
          >
            {x.poster_path && (
              <img
                alt=""
                src={"https://image.tmdb.org/t/p/w92" + x.poster_path}
              />
            )}
            <span>
              {x.title || x.name}
              <small>
                {label[x.media_type]} ·{" "}
                {(x.release_date || x.first_air_date || "").slice(0, 4)}
              </small>
            </span>
            ↗
          </button>
        ))}
      </div>
    </>
  );
}
function Series({ uid }: { uid: string }) {
  const { rows, loading, error } = useRows(
    "screenfile_titles",
    "updated_at",
    "id,title,kind,season,episode,status,poster",
    uid,
  );
  const list = rows
    .filter((x) => x.kind === "tv")
    .sort(
      (a, b) =>
        Number(a.status === "completed") - Number(b.status === "completed"),
    );
  return (
    <>
      <p>
        Open a series to mark episodes watched or rewind to an earlier episode.
      </p>
      {loading
        ? "Loading series…"
        : error ||
          (!list.length && (
            <a href="#screenfile">Add your first series in ScreenFile ↗</a>
          ))}
      <div className="planRows">
        {list.map((x) => (
          <a key={x.id} href={"#screenfile/" + x.id}>
            {x.poster && <img alt="" src={x.poster} />}
            <span>
              {x.title}
              <small>
                {x.status === "completed"
                  ? "Completed"
                  : x.status + " · S" + x.season + " E" + x.episode}
              </small>
            </span>
            ↗
          </a>
        ))}
      </div>
    </>
  );
}
function Prices({ q }: { q: string }) {
  const [term, find] = useState(q),
    [msg, notify] = useState(""),
    [busy, lock] = useState(false);
  const { data, state } = useLookup(
    term ? "plan?action=steam&q=" + encodeURIComponent(term) : "",
  );
  const { rows, refresh, error, loading } = useRows("sf_prices", "id");
  useEffect(() => {
    const t = setInterval(() => {
      if (!document.hidden) refresh();
    }, 60000);
    return () => clearInterval(t);
  }, []);
  async function change(req: PromiseLike<any>, message: string) {
    lock(true);
    notify("");
    try {
      const r = await req;
      notify(r.error?.message || message);
      refresh();
    } finally {
      lock(false);
    }
  }
  function row(x: any, tracked: boolean) {
    const amount = tracked ? x.current_price : x.price;
    const hit = tracked && amount != null && amount <= x.target;
    return (
      <article className="planPaper" key={x.id}>
        {x.poster && <img className="steamImage" alt="" src={x.poster} />}
        <h3>
          <a
            href={"https://store.steampowered.com/app/" + x.id + "/"}
            target="_blank"
            rel="noreferrer"
          >
            {x.title} ↗
          </a>
        </h3>
        <strong>
          {amount == null ? "First check pending" : money(amount)}{" "}
          {x.base > amount && <del>{money(x.base)}</del>}{" "}
          {hit && " · Target reached"}
        </strong>
        {tracked && (
          <p>
            {x.checked_at
              ? "Lowest tracked " +
                money(x.lowest) +
                " · Checked " +
                new Date(x.checked_at).toLocaleString()
              : "Waiting for a verified price from Steam India."}
          </p>
        )}
        <form
          className="planLine"
          onSubmit={(e) => {
            e.preventDefault();
            const target = Math.round(
              Number(new FormData(e.currentTarget).get("target")) * 100,
            );
            const table = db.from("sf_prices");
            void change(
              tracked
                ? table.update({ target }).eq("id", x.id)
                : table.insert({ target, title: x.title, id: x.id }),
              "Target saved for " + x.title,
            );
          }}
        >
          <label>
            Target ₹
            <input
              key={x.target}
              name="target"
              type="number"
              min="0"
              max="1000000"
              required
              step="0.01"
              defaultValue={tracked ? x.target / 100 : Math.floor(amount / 200)}
            />
          </label>
          <button disabled={busy} className="planPrimary">
            {tracked ? "Update" : "Track"}
          </button>
          {tracked && (
            <button
              disabled={busy}
              onClick={() =>
                void change(
                  db.from("sf_prices").delete().eq("id", x.id),
                  "Stopped tracking " + x.title,
                )
              }
              type="button"
            >
              Remove
            </button>
          )}
        </form>
      </article>
    );
  }
  const results = data?.filter((x: any) => !rows.some((y) => y.id === x.id));
  return (
    <>
      <p>
        Steam India · Set a target in rupees. Your inbox will show deals at or
        below your target. First checks take a few minutes, then run about every
        six hours.
      </p>
      <Search initial={q} run={find} placeholder="Search Steam games" />
      {state}
      {msg && <p role="status">{msg}</p>}
      {data && !data.length && (
        <p>No priced Steam India listings found. Try a shorter title.</p>
      )}
      {results?.length > 0 && (
        <div className="planGrid">{results.map((x: any) => row(x, false))}</div>
      )}
      <div className="planLine">
        <h2>Tracking · {rows.length}</h2>
        <button onClick={refresh}>Reload prices</button>
      </div>
      {error ||
        (!loading && !rows.length && (
          <p>Search above to track your first game.</p>
        ))}
      <div className="planGrid">{rows.map((x) => row(x, true))}</div>
    </>
  );
}
async function saveItem(x: Item, uid: string) {
  if (x.kind === "game") {
    const rows = await fetchGames(uid),
      known = rows.find(
        (g) => g.rawgId === x.id || norm(g.title) === norm(x.title),
      );
    if (known) return "#games/" + known.id;
    const d = await request({ id: String(x.id) }, "rawg");
    const record = validateGame({
      id: crypto.randomUUID(),
      rawgId: x.id,
      title: x.title,
      status: "backlog",
      rating: null,
      genre: x.genres.join(", "),
      platform: (x.summary || "").slice(0, 500),
      poster: x.poster || "",
      release: x.date,
      developer: (d.developers || []).map((g: any) => g.name).join(", "),
      synopsis: (d.description_raw || "").slice(0, 10000),
    });
    const r = await appFetch("/api/games", {
        method: "POST",
        body: JSON.stringify(record),
      }),
      result = await r.json();
    if (!r.ok) throw Error(result.error);
    remember(uid, [result, ...rows]);
    return "#games/" + result.id;
  }
  const existing = await db
    .from("screenfile_titles")
    .select("id")
    .eq("user_id", uid)
    .eq("kind", x.kind)
    .eq("tmdb_id", x.id)
    .limit(1);
  if (existing.error) throw existing.error;
  if (existing.data.length) return "#screenfile/" + existing.data[0].id;
  const { fromTMDB } = await import("./ScreenFile");
  const row = fromTMDB(
    await request({ type: x.kind, id: String(x.id) }, "tmdb"),
    x.kind === "tv" ? "tv" : "movie",
  );
  const r = await db.from("screenfile_titles").insert({ ...row, user_id: uid });
  if (r.error) throw r.error;
  return "#screenfile/" + row.id;
}
function Card({
  x,
  uid,
  reason,
  follow,
  onSave,
}: {
  onSave: () => void;
  x: Item;
  uid: string;
  reason: string;
  follow?: { active: boolean; toggle: () => Promise<void> };
}) {
  const [busy, set] = useState(false),
    [error, warn] = useState(""),
    [link, open] = useState(""),
    [show, toggle] = useState(false);
  async function run(fn: () => Promise<void>) {
    set(true);
    warn("");
    try {
      await fn();
    } catch (e) {
      warn((e as Error).message || "Unable to save. Try again.");
    } finally {
      set(false);
    }
  }
  return (
    <article className="planCard">
      {x.poster && <img loading="lazy" src={x.poster} alt="" />}
      <div>
        <small>
          {label[x.kind]} · {dateLabel(x.date)}
        </small>
        <h3>{x.title}</h3>
        <strong>{reason}</strong>
        {x.summary && <p>{x.summary}</p>}
        <div className="planLine">
          {follow && (
            <button
              className="planPrimary"
              disabled={busy}
              onClick={() => run(follow.toggle)}
            >
              {follow.active ? "✓ Following · Remove" : "+ Follow release"}
            </button>
          )}
          {link ? (
            <a href={link}>Open in library ↗</a>
          ) : (
            <button
              disabled={busy}
              className={follow ? "" : "planPrimary"}
              onClick={() =>
                run(async () => {
                  open(await saveItem(x, uid));
                  onSave();
                })
              }
            >
              {busy
                ? "Saving…"
                : x.kind === "game"
                  ? "+ Backlog"
                  : "+ Watchlist"}
            </button>
          )}
          {x.kind === "game" ? (
            <a href={findPrice(x.title)}>Price ↗</a>
          ) : (
            <button onClick={() => toggle(!show)}>Where to Watch</button>
          )}
          <a href={nominate(x.kind, x.title)}>Tonight ↗</a>
        </div>
        {show && <Providers kind={x.kind} id={x.id} />}
        {error && <p role="alert">{error}</p>}
      </div>
    </article>
  );
}
const formats = {
  all: "All formats",
  game: "Games",
  movie: "Movies",
  tv: "Series",
};
function Catalogue({ uid, radar }: { uid: string; radar: boolean }) {
  const [kind, format] = useState("all"),
    [mood, feel] = useState("Any"),
    [minutes, time] = useState("0"),
    [company, group] = useState("Solo"),
    [day, limit] = useState(90);
  const [pool, store] = useState<Item[]>([]),
    [loading, wait] = useState(false),
    [error, warn] = useState(""),
    [round, roll] = useState(0),
    [only, following] = useState(
      radar && location.hash.includes("following=1"),
    );
  const seen = useRef(new Set<string>());
  const added = useRef(new Set<string>());
  const follows = useRows("sf_radar");
  const titles = useRows(
    "screenfile_titles",
    "updated_at",
    "id,title,tmdb_id,kind,rating,genres",
    uid,
  );
  const [games, setGames] = useState<Awaited<ReturnType<typeof fetchGames>>>(
    [],
  );
  const [gameErr, gameError] = useState(false),
    [gamesReady, ready] = useState(false),
    [retry, again] = useState(0);
  useEffect(() => {
    if (!radar)
      fetchGames(uid)
        .then(setGames)
        .catch(() => gameError(true))
        .finally(() => ready(true));
  }, [uid, radar]);
  useEffect(() => {
    let live = true;
    wait(true);
    warn("");
    store([]);
    const kinds = kind === "all" ? ["game", "movie", "tv"] : [kind];
    Promise.allSettled(
      kinds.map((k) =>
        request({
          kind: k,
          action: radar ? "radar" : "pick",
          mood,
          minutes,
          company,
          days: String(day),
        }),
      ),
    ).then((rs) => {
      if (!live) return;
      const failed = kinds.filter((_, i) => rs[i].status === "rejected");
      if (failed.length)
        warn(
          "Unavailable right now · " + failed.map((k) => label[k]).join(", "),
        );
      store(rs.flatMap((r) => (r.status === "fulfilled" ? r.value : [])));
      wait(false);
    });
    return () => {
      live = false;
    };
  }, [kind, mood, minutes, company, radar, day, retry]);
  const today = Math.floor((Date.now() + 19800000) / 86400000);
  const days = (x: Item) => Math.round(Date.parse(x.date) / 86400000) - today;
  const pending =
    (!radar && (titles.loading || !gamesReady)) ||
    (radar && only && follows.loading);
  const saved: Item[] = follows.rows.map(
    (r) => ({ ...r, date: r.release_date }) as Item,
  );
  const preferences = new Set(
    [
      ...games
        .filter((g) => g.favorite || (g.rating || 0) >= 8)
        .map((g) => g.genre),
      ...titles.rows.filter((t) => t.rating >= 8).map((t) => t.genres),
    ]
      .flatMap((s) => (s || "").toLowerCase().split(/,\s*/))
      .filter(Boolean),
  );
  const affinity = (x: Item) =>
    x.genres.find((g) => preferences.has(g.toLowerCase()));
  const candidates = pool
    .filter((x) => !added.current.has(code(x)))
    .filter((x) =>
      x.kind === "game"
        ? !games.some(
            (g) => g.rawgId === x.id || norm(x.title) === norm(g.title),
          )
        : !titles.rows.some(
            (t) =>
              t.kind === x.kind &&
              (t.tmdb_id === x.id || norm(t.title) === norm(x.title)),
          ),
    );
  const ranked = candidates
    .map((x, i) => ({
      x,
      score:
        (affinity(x) ? 4 : 0) +
        (seen.current.has(code(x)) ? -10 : 0) +
        Math.sin((x.id + 1) * (round + 1)) +
        1 / (i + 1),
    }))
    .sort((a, b) => b.score - a.score);
  const picks =
    kind === "all"
      ? Object.keys(label)
          .map((k) => ranked.find((v) => v.x.kind === k))
          .filter((v) => !!v)
          .map((v) => v.x)
      : [];
  for (const { x } of ranked)
    if (picks.length < 3 && !picks.includes(x)) picks.push(x);
  const list = radar
    ? (only
        ? saved.filter((x) => kind === "all" || x.kind === kind)
        : pool.filter((x) => days(x) <= day)
      ).sort((a, b) => a.date.localeCompare(b.date))
    : picks;
  function reason(x: Item) {
    if (radar)
      return days(x) < 0
        ? "Release date passed"
        : days(x) === 0
          ? "Due today"
          : "In " + days(x) + (days(x) === 1 ? " day" : " days");
    const taste = affinity(x);
    return [
      taste ? "You like " + taste : x.genres[0] || label[x.kind],
      company === "Friends" && x.kind === "game"
        ? "Co-op"
        : company === "Family"
          ? "Family genre"
          : mood === "Any"
            ? ""
            : mood,
      minutes !== "0"
        ? x.kind === "game"
          ? "Try a " + minutes + " min session"
          : "Up to " +
            minutes +
            " min" +
            (x.kind === "tv" ? " per episode" : "")
        : "",
    ]
      .filter(Boolean)
      .join(" · ");
  }
  return (
    <>
      <p>
        {radar
          ? "Upcoming games, movie releases and series premieres. Follow a date for an inbox reminder. Reminders use the date saved when you follow. Dates are global estimates, shown in IST."
          : "Three suggestions outside your library, weighted toward favourites and genres you rate 8 or higher. Game session times are suggestions. Friends mode looks for co-op games."}
      </p>
      <div className="planFilters">
        <label>
          Format
          <select value={kind} onChange={(e) => format(e.target.value)}>
            {Object.entries(formats).map(([k, v]) => (
              <option value={k} key={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        {radar ? (
          <>
            <label>
              Window
              <select
                disabled={only}
                value={day}
                onChange={(e) => limit(+e.target.value)}
              >
                {[7, 30, 90].map((n) => (
                  <option key={n} value={n}>
                    Next {n} days
                  </option>
                ))}
              </select>
            </label>
            <button aria-pressed={only} onClick={() => following(!only)}>
              {only ? "Show upcoming" : "Following · " + saved.length}
            </button>
          </>
        ) : (
          <>
            <label>
              Company
              <select value={company} onChange={(e) => group(e.target.value)}>
                {["Solo", "Friends", "Family"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Mood
              <select
                disabled={company === "Family"}
                value={company === "Family" ? "Family" : mood}
                onChange={(e) => feel(e.target.value)}
              >
                {(company === "Family"
                  ? ["Family"]
                  : ["Any", "Exciting", "Chill", "Suspense", "Immersive"]
                ).map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Time
              <select value={minutes} onChange={(e) => time(e.target.value)}>
                {[0, 30, 60, 90, 120, 180].map((n) => (
                  <option key={n} value={n}>
                    {n ? n + " min" : "Any length"}
                  </option>
                ))}
              </select>
            </label>
            <button
              disabled={loading || pending}
              className="planPrimary"
              onClick={() => {
                if (candidates.every((x) => seen.current.has(code(x))))
                  seen.current.clear();
                picks.forEach((x) => seen.current.add(code(x)));
                roll((n) => n + 1);
              }}
            >
              Pick again ↻
            </button>
          </>
        )}
      </div>
      {error && !only && (
        <p role="alert">
          {error} <button onClick={() => again((n) => n + 1)}>Retry</button>
        </p>
      )}
      {radar && follows.error && <p role="alert">{follows.error}</p>}
      {!radar && (gameErr || titles.error) && (
        <p>Part of your library is unavailable. Some suggestions may repeat.</p>
      )}
      {pending || (loading && !only) ? (
        <p role="status">Checking catalogues…</p>
      ) : !list.length ? (
        <p>
          {only
            ? "No followed releases here yet."
            : "Nothing matched. Try a different format or time window."}
        </p>
      ) : (
        <div className="planGrid">
          {list.map((x) => {
            const active = saved.some((y) => code(y) === code(x));
            return (
              <Card
                onSave={() => added.current.add(code(x))}
                key={code(x)}
                x={x}
                uid={uid}
                reason={reason(x)}
                follow={
                  radar
                    ? {
                        active,
                        toggle: async () => {
                          const table = db.from("sf_radar");
                          const r = await (active
                            ? table.delete().eq("kind", x.kind).eq("id", x.id)
                            : table.insert({
                                kind: x.kind,
                                id: x.id,
                                title: x.title,
                                poster: x.poster || "",
                                release_date: x.date,
                              }));
                          follows.refresh();
                          if (r.error) throw r.error;
                        },
                      }
                    : undefined
                }
              />
            );
          })}
        </div>
      )}
      <p>
        <a href="https://rawg.io/" target="_blank" rel="noreferrer">
          Game data by RAWG ↗
        </a>{" "}
        ·{" "}
        <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer">
          Film and TV data by TMDB ↗
        </a>
      </p>
    </>
  );
}
export default function Planner({
  uid,
  route,
}: {
  uid: string;
  route: string;
}) {
  const path = route.slice(1).split("?")[0],
    q = (new URLSearchParams(route.split("?")[1]).get("q") || "").slice(0, 150);
  return (
    <main className="terminal planner">
      <small>SAVEFILE / PLANNER</small>
      <h1>{paths.find(([name]) => name === path)?.[1]}</h1>
      <PlanNav active={path} />
      {path === "prices" ? (
        <Prices q={q} />
      ) : path === "watch" ? (
        <Watch q={q} />
      ) : path === "episodes" ? (
        <Series uid={uid} />
      ) : (
        <Catalogue uid={uid} radar={path === "radar"} />
      )}
    </main>
  );
}
