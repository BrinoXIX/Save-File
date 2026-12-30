import { useState, useRef } from "react";
import { HomeBanner } from "./BannerArt";
import { Badge } from "./Circle";
import { useRows } from "./Archive";
import { Item, Tile, Cover, refFor, statusText, useCollection } from "./Lists";
import {
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  Clapperboard,
  Gamepad2,
  Star,
  CheckCheck,
  Pencil,
  Plus,
  Users,
  ListPlus,
  BarChart3,
  Bookmark,
} from "lucide-react";
const tabs = ["All", "Games", "Movies", "Series"];
const match = (x: Item, k: string) =>
  k === "All" ||
  (k === "Games" && !x.kind) ||
  (k === "Movies" && x.kind === "movie") ||
  (k === "Series" && x.kind === "tv");
const average = (rows: Item[]) => {
  const rated = rows.filter((x) => Number(x.rating) > 0);
  return rated.length
    ? (rated.reduce((n, x) => n + Number(x.rating), 0) / rated.length).toFixed(
        1,
      )
    : "—";
};
function Filters({ tab, set }: { tab: string; set: (x: string) => void }) {
  return (
    <div className="tabs19">
      {tabs.map((k) => (
        <button key={k} aria-pressed={k === tab} onClick={() => set(k)}>
          {k}
        </button>
      ))}
    </div>
  );
}
function Empty({ has }: { has: boolean }) {
  return (
    <section className="blank19">
      <Bookmark size={32} />
      <h2>{has ? "Nothing in this view" : "Start your collection"}</h2>
      <p>
        {has
          ? "Choose a different filter to see more titles."
          : "Add your first game, movie or series to see it here."}
      </p>
      <a href="#games?add">
        <Plus />
        Add game
      </a>{" "}
      <a href="#screenfile?add">
        <Plus />
        Add movie or series
      </a>
    </section>
  );
}
export function Insights({ uid }: { uid: string }) {
  const { all, busy, error } = useCollection(uid);
  const [genre, byGenre] = useState("");
  const [tab, set] = useState("All"),
    [star, choose] = useState(0),
    [mode, change] = useState(
      location.hash.includes("?finished") ? "completed" : "All statuses",
    ),
    [query, search] = useState("");
  const list = all.filter((x) => match(x, tab));
  const counts = Array.from(
    { length: 10 },
    (_, i) => list.filter((x) => Math.ceil(Number(x.rating)) === i + 1).length,
  );
  const found = list.filter(
    (x) =>
      (!genre || x.genre?.split(",").some((g) => g.trim() === genre)) &&
      (!star || Math.ceil(Number(x.rating)) === star) &&
      (mode === "All statuses" || x.status === mode) &&
      x.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const genres = new Map<string, number>();
  list.forEach((x) =>
    x.genre
      ?.split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((g) => genres.set(g, 1 + (genres.get(g) || 0))),
  );
  const top = Array.from(genres)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const reviews = useRows(
    "sf_title_reviews",
    "created_at",
    "id,author,source,body,rating,edition",
  );
  const mine = reviews.rows.filter((x) => x.author === uid);
  function reset() {
    byGenre("");
    change("All statuses");
    choose(0);
    search("");
  }
  return (
    <main className="zone19">
      <header className="line19 listHeading">
        <div>
          <small className="tag19">Collection report</small>
          <h1>Insights</h1>
        </div>
        <Filters
          tab={tab}
          set={(t) => {
            reset();
            set(t);
          }}
        />
      </header>
      {error || busy ? (
        <p>{error || "Reading your library…"}</p>
      ) : (
        <>
          <div className="report19">
            <section>
              <small className="tag19">Rating distribution</small>
              <h2>
                {average(list)}{" "}
                <small>
                  average · {counts.reduce((a, b) => a + b, 0)} rated
                </small>
              </h2>
              <div className="hist19">
                {counts.map((count, i) => (
                  <button
                    key={i}
                    disabled={!count}
                    aria-label={
                      "Filter by ratings over " + i + " through " + (i + 1)
                    }
                    aria-pressed={star === i + 1}
                    onClick={() => choose(star === i + 1 ? 0 : i + 1)}
                  >
                    <small>{count || ""}</small>
                    <i
                      style={{
                        height: 3 + (count * 84) / Math.max(1, ...counts),
                      }}
                    />
                    {i + 1}
                  </button>
                ))}
              </div>
            </section>
            <section>
              <small className="tag19">Top genres</small>
              {!top.length && <p>Genres will appear here as you add titles.</p>}
              {top.map(([g, n]) => (
                <button
                  type="button"
                  className="genre19"
                  key={g}
                  aria-pressed={genre === g}
                  onClick={() => byGenre(genre === g ? "" : g)}
                >
                  <span>{g}</span>
                  <span className="track19">
                    <i style={{ width: (100 * n) / top[0][1] + "%" }} />
                  </span>
                  <b>{n}</b>
                </button>
              ))}
            </section>
          </div>
          <div className="line19 reportSearch">
            <h2>
              {found.length} {found.length === 1 ? "title" : "titles"}
              {genre ? " · " + genre : ""}
              {star ? " · " + (star - 1) + " < ★ ≤ " + star : ""}
            </h2>
            <input
              type="search"
              aria-label="Search activity"
              placeholder="Search activity"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <select
              aria-label="Progress"
              value={mode}
              onChange={(e) => change(e.target.value)}
            >
              <option>All statuses</option>
              {Object.keys(statusText).map((k) => (
                <option key={k} value={k}>
                  {statusText[k]}
                </option>
              ))}
            </select>
            {star || genre || query || mode !== "All statuses" ? (
              <button onClick={reset}>Clear filters</button>
            ) : null}
          </div>
          <div className="activity19">
            {found.map((x) => (
              <a key={refFor(x)} href={"#" + refFor(x)}>
                <Cover item={x} />
                <b>{x.title}</b>
                <small>{statusText[x.status]}</small>
                <strong>{Number(x.rating) > 0 ? "★ " + x.rating : "—"}</strong>
                <time>
                  {new Date(x.updated_at).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </time>
                <ArrowUpRight size={16} />
              </a>
            ))}
          </div>
          {!found.length && <Empty has={!!all.length} />}
          <h2>My reviews</h2>
          {reviews.error ||
            (!mine.length && !reviews.loading && (
              <p>Add a review from a title page.</p>
            ))}
          {mine.map((r) => (
            <section key={r.id} className="review19">
              <b>
                {r.edition || r.source} · {r.rating}/5
              </b>
              <p>{r.body}</p>
            </section>
          ))}
        </>
      )}
    </main>
  );
}
export default function Base({
  uid,
  profile,
  edit,
  ready,
}: {
  uid: string;
  profile: { avatar: string; display_name: string; username: string };
  edit: () => void;
  ready: boolean;
  admin: boolean;
}) {
  const { all, busy, error } = useCollection(uid);
  const [tab, set] = useState("All"),
    [mode, sort] = useState("Recently updated");
  const rail = useRef<HTMLDivElement>(null);
  const list = all.filter((x) => match(x, tab));
  const finished = all.filter((x) => x.status === "completed").length;
  const queue = list.filter((x) =>
    ["backlog", "watchlist", "wishlist"].includes(x.status),
  );
  const visible =
    mode === "Up next"
      ? queue
      : mode === "Highest rated"
        ? list
            .filter((x) => Number(x.rating) > 0)
            .sort((a, b) => Number(b.rating) - Number(a.rating))
        : list;
  const stats = [
    {
      Icon: Gamepad2,
      label: "Games",
      value: all.filter((x) => !x.kind).length,
      href: "#games",
    },
    {
      Icon: Clapperboard,
      label: "Movies & series",
      value: all.filter((x) => x.kind).length,
      href: "#screenfile",
    },
    {
      Icon: CheckCheck,
      label: "Completed",
      value: finished,
      href: "#insights?finished",
    },
    {
      Icon: Star,
      label: "Avg. rating",
      value: average(all),
      href: "#insights",
    },
  ];
  const scroll = (direction: number) =>
    rail.current?.scrollBy({
      left: direction * rail.current.clientWidth * 0.83,
      behavior: matchMedia("(prefers-reduced-motion:reduce)").matches
        ? "instant"
        : "smooth",
    });
  const people = useRows("sf_people", "handle", "id,bio");
  const bio = people.rows.find((r) => r.id === uid)?.bio;
  return (
    <main className="zone19 dashboard19">
      <HomeBanner>
        <div className="salute">
          <div className="member19">
            <button
              className="face19"
              disabled={!ready}
              aria-label="Edit profile photo"
              onClick={edit}
            >
              {profile.avatar ? (
                <img alt="" src={profile.avatar} />
              ) : (
                profile.display_name[0]
              )}
            </button>
            <span>@{profile.username || "member"}</span>
            <Badge id={uid} />
          </div>
          <h1>
            Welcome back,
            <br />
            <span>{profile.display_name}.</span>
          </h1>
          {bio && <p>{bio}</p>}
          <div className="heroActions">
            <a className="ignite" href="#discover">
              Discover <ArrowUpRight size={18} />
            </a>
            <button onClick={edit} disabled={!ready}>
              <Pencil size={15} />
              Edit profile
            </button>
          </div>
        </div>
      </HomeBanner>
      <div className="stats19">
        {stats.map(({ Icon, label, value, href }) => (
          <a key={label} href={href}>
            <i>
              <Icon />
            </i>
            <div>
              <strong>{busy || error ? "—" : value}</strong>
              <span>{label}</span>
            </div>
            <ArrowUpRight />
          </a>
        ))}
      </div>
      <section className="shelf19">
        <header className="line19">
          <div className="select19">
            <select
              aria-label="Dashboard shelf"
              value={mode}
              onChange={(e) => {
                sort(e.target.value);
                rail.current?.scrollTo(0, 0);
              }}
            >
              {["Recently updated", "Up next", "Highest rated"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </div>
          <Filters
            tab={tab}
            set={(t) => {
              set(t);
              rail.current?.scrollTo(0, 0);
            }}
          />
          {visible.length > 1 && (
            <div className="turn19">
              <button onClick={() => scroll(-1)} aria-label="Previous titles">
                <ArrowLeft />
              </button>
              <button onClick={() => scroll(1)} aria-label="More titles">
                <ArrowRight />
              </button>
            </div>
          )}
        </header>
        {error ? (
          <p role="alert">{error}</p>
        ) : busy ? (
          <p>Loading collection…</p>
        ) : visible.length ? (
          <div className="reel19" ref={rail}>
            {visible.map((x) => (
              <Tile item={x} key={refFor(x)} />
            ))}
          </div>
        ) : (
          <Empty has={!!all.length} />
        )}
      </section>
      <div className="jump19">
        {[
          {
            title: "Plan tonight",
            text: "Vote with a friend",
            Icon: Users,
            href: "tonight",
          },
          {
            title: "My lists",
            text: "Build a new lineup",
            Icon: ListPlus,
            href: "lists",
          },
          {
            title: "Insights",
            text: "Explore your ratings",
            Icon: BarChart3,
            href: "insights",
          },
        ].map(({ title, text, Icon, href }) => (
          <a href={"#" + href} key={title}>
            <Icon />
            <span>
              <strong>{title}</strong>
              {text}
            </span>
            <ArrowRight />
          </a>
        ))}
      </div>
    </main>
  );
}
