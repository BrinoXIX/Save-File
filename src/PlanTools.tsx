import { useEffect, useState } from "react";
import {
  CalendarDays,
  Clapperboard,
  IndianRupee,
  ListChecks,
  Sparkles,
  Vote,
} from "lucide-react";
import { supabase } from "./supabase";
export const paths = [
  ["smart", "Smart Pick", Sparkles],
  ["radar", "Release Radar", CalendarDays],
  ["watch", "Where to Watch", Clapperboard],
  ["prices", "Price Tracker", IndianRupee],
  ["episodes", "Episode Tracker", ListChecks],
  ["tonight", "Tonight 2.0", Vote],
] as const;
export function PlanNav({
  active = "",
  close,
}: {
  active?: string;
  close?: () => void;
}) {
  const links = paths.map(([path, title, Icon]) =>
    close && path === "tonight" ? null : (
      <a
        key={path}
        href={"#" + path}
        aria-current={active === path ? "page" : undefined}
        onClick={close}
      >
        <Icon size={18} />
        {title}
      </a>
    ),
  );
  return close ? (
    <>{links}</>
  ) : (
    <nav className="planNav" aria-label="Plan your evening">
      {links}
    </nav>
  );
}
export const label: Record<string, string> = {
  game: "Game",
  tv: "Series",
  movie: "Movie",
};
export const nominate = (kind: string, title: string) =>
  "#tonight?" + new URLSearchParams({ kind, title });
export const findPrice = (title: string) =>
  "#prices?q=" + encodeURIComponent(title.replace(/[®™]/g, ""));
export async function request(params: Record<string, string>, path = "plan") {
  const {
    data: { session },
  } = await supabase!.auth.getSession();
  if (!session) throw Error("Sign in again to continue.");
  const r = await fetch("/api/" + path + "?" + new URLSearchParams(params), {
    headers: { Authorization: "Bearer " + session.access_token },
  });
  if (!r.ok)
    throw Error(
      "Could not reach " +
        (params.action === "steam"
          ? "Steam"
          : params.kind === "game"
            ? "RAWG"
            : "the catalogue") +
        ". Try again shortly.",
    );
  return r.json();
}
export function useLookup(key: string) {
  const [result, set] = useState<{ key: string; data?: any; error?: string }>({
      key: "",
    }),
    [retry, again] = useState(0);
  useEffect(() => {
    if (!key) return;
    let live = true;
    set({ key });
    const [path, query] = key.split("?");
    request(Object.fromEntries(new URLSearchParams(query)), path)
      .then((data) => {
        if (live) set({ key, data });
      })
      .catch((e) => {
        if (live) set({ key, error: e.message });
      });
    return () => {
      live = false;
    };
  }, [key, retry]);
  const data = key === result.key ? result.data : undefined;
  return {
    data,
    state:
      !key || data ? null : result.key === key && result.error ? (
        <p role="alert">
          {result.error}{" "}
          <button onClick={() => again((n) => n + 1)}>Retry</button>
        </p>
      ) : (
        <p role="status">Checking…</p>
      ),
  };
}
export function Providers({ id, kind }: { id: number; kind: string }) {
  const [region, choose] = useState(
    () => localStorage.getItem("watch-country") || "IN",
  );
  const { data, state } = useLookup(
    "plan?action=providers&kind=" + kind + "&id=" + id,
  );
  const local = data?.[region],
    regions = [
      ...new Set([
        "IN",
        "US",
        "GB",
        "CA",
        "AU",
        "AE",
        region,
        ...Object.keys(data || {})
          .filter((x) => /^[A-Z]{2}$/.test(x))
          .sort(),
      ]),
    ];
  const country = new Intl.DisplayNames(["en"], { type: "region" });
  return (
    <section className="providerList">
      <div className="planLine">
        <h3>Where to Watch</h3>
        <select
          aria-label="Watch country"
          value={region}
          onChange={(e) => {
            choose(e.target.value);
            localStorage.setItem("watch-country", e.target.value);
          }}
        >
          {regions.map((x) => (
            <option key={x} value={x}>
              {country.of(x)}
            </option>
          ))}
        </select>
      </div>
      {state}
      {data && !local && (
        <p>No providers listed in {country.of(region)}. Try another country.</p>
      )}
      {Object.entries({
        flatrate: "Subscription",
        free: "Free",
        ads: "With ads",
        rent: "Rent",
        buy: "Buy",
      }).map(([key, name]) =>
        local?.[key]?.length ? (
          <div className="planLine" key={key}>
            <b>{name}</b>
            {local[key].map((p: any) => (
              <span className="provider" key={p.provider_id}>
                <img
                  alt=""
                  width="24"
                  height="24"
                  src={"https://image.tmdb.org/t/p/w92" + p.logo_path}
                />
                {p.provider_name}
              </span>
            ))}
          </div>
        ) : null,
      )}
      <a
        href={
          local?.link?.startsWith("https://")
            ? local.link
            : "https://www.justwatch.com/"
        }
        target="_blank"
        rel="noreferrer"
      >
        Availability by JustWatch via TMDB ↗
      </a>
    </section>
  );
}
export type Progress = { season: number; episode: number; status: string };
type Entry = {
  id: string;
  title: string;
  kind?: string;
  tmdb_id?: number | null;
  season?: number;
  episode?: number;
  status: string;
};
function Episodes({
  entry: e,
  update,
}: {
  entry: Entry;
  update: (patch: Progress) => void;
}) {
  const current = e.season || 1,
    next = e.episode || 1,
    [season, select] = useState(current),
    [busy, set] = useState(false),
    [error, warn] = useState("");
  useEffect(() => select(current), [current]);
  const { data, state } = useLookup(
    e.tmdb_id
      ? "plan?action=episodes&kind=tv&id=" + e.tmdb_id + "&season=" + season
      : "",
  );
  const list: any[] = data?.episodes || [],
    seasons: number[] = data?.seasons || [],
    complete = e.status === "completed";
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
  async function save(s: number, n: number, status = "watching") {
    if (busy) return;
    set(true);
    warn("");
    const patch = { season: s, episode: n, status };
    try {
      const { error } = await supabase!
        .from("screenfile_titles")
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq("id", e.id)
        .eq("season", current)
        .eq("episode", next)
        .eq("status", e.status)
        .select("id")
        .single();
      if (error)
        throw Error(
          "Progress could not be saved. Refresh to check for changes.",
        );
      update(patch);
      select(s);
    } catch (err) {
      warn((err as Error).message);
    } finally {
      set(false);
    }
  }
  function advance(i: number) {
    if (list[i + 1]) return save(season, list[i + 1].n);
    const following = seasons.find((x) => x > season);
    if (following) return save(following, 1);
    if (["Ended", "Canceled"].includes(data?.status))
      return save(season, list[i].n, "completed");
    return save(season, list[i].n + 1);
  }
  return (
    <section className="episodeBox">
      <div className="planLine">
        <h3>Episode Tracker</h3>
        <strong>
          {complete ? "Completed" : "Up next · S" + current + " E" + next}
        </strong>
        {seasons.length > 0 && (
          <select
            aria-label="Season"
            disabled={busy}
            value={season}
            onChange={(ev) => select(+ev.target.value)}
          >
            {seasons.map((n) => (
              <option key={n} value={n}>
                Season {n}
              </option>
            ))}
          </select>
        )}
      </div>
      {state}
      {list.length > 0 ? (
        <>
          <p>
            {
              list.filter(
                (x) =>
                  complete ||
                  season < current ||
                  (season === current && x.n < next),
              ).length
            }{" "}
            of {list.length} watched this season · Progress includes every
            earlier episode.
          </p>
          {season === current && !complete && next > list.at(-1).n && (
            <p>Caught up. Check back for new episodes.</p>
          )}
          <div className="episodeScroll" key={season}>
            {list.map((x, i) => {
              const seen =
                  complete ||
                  season < current ||
                  (season === current && x.n < next),
                upcoming = x.date && x.date > today;
              return (
                <div className="planLine" key={x.n}>
                  <span>
                    {seen ? "✓ " : ""}E{x.n} · {x.title}
                    {x.minutes ? " · " + x.minutes + " min" : ""}
                  </span>
                  <button
                    disabled={busy || (!!upcoming && !seen)}
                    onClick={() => (seen ? save(season, x.n) : advance(i))}
                  >
                    {seen
                      ? "Rewatch from here"
                      : upcoming
                        ? x.date
                        : season === current && next === x.n
                          ? "Mark watched"
                          : "Watched through E" + x.n}
                  </button>
                </div>
              );
            })}
          </div>
        </>
      ) : !e.tmdb_id || !state ? (
        <button
          disabled={busy || complete || next >= 10000}
          onClick={() => save(current, next + 1)}
        >
          Mark E{next} watched
        </button>
      ) : null}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
export function TitleTools({
  entry: e,
  update,
}: {
  entry: Entry;
  update?: (patch: Progress) => void;
}) {
  const [open, toggle] = useState(false);
  return (
    <div className="planTools">
      <div className="planLine">
        <a href={nominate(e.kind || "game", e.title)}>Suggest for Tonight ↗</a>
        {!e.kind ? (
          <a href={findPrice(e.title)}>Check Steam prices ↗</a>
        ) : e.tmdb_id ? (
          <button aria-expanded={open} onClick={() => toggle(!open)}>
            Where to Watch {open ? "−" : "+"}
          </button>
        ) : (
          <a href={"#watch?q=" + encodeURIComponent(e.title)}>
            Where to Watch ↗
          </a>
        )}
      </div>
      {open && e.kind && e.tmdb_id && (
        <Providers id={e.tmdb_id} kind={e.kind} />
      )}
      {e.kind === "tv" && update && <Episodes entry={e} update={update} />}
    </div>
  );
}
