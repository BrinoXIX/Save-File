import { useState, useEffect } from "react";
import {
  ArrowBigUp,
  ArrowBigDown,
  Bookmark,
  MessageCircle,
  Send,
  ArrowUpRight,
  RefreshCw,
  Plus,
  ImagePlus,
  Radio,
  Newspaper,
  UsersRound,
} from "lucide-react";
import { supabase } from "./supabase";
import { useRows, searchGame } from "./Archive";
import { Discussion } from "./Discussion";
import { nominate, paths } from "./PlanTools";
import { Picture } from "./BannerArt";
type Card = {
  source: "entry" | "post" | "update";
  id: string;
  title: string;
  time: string;
  copy: string;
  image?: string;
  url: string;
  author?: string;
  rating?: number;
  tag?: string;
};
type Action = {
  source: Card["source"];
  item: string;
  action: "up" | "down" | "save";
};
const db = supabase!;
const cardKey = (p: Card) => p.source + p.id;
const tidy = (x: string) => x.replace(/(^## |^> |\*\*)/gm, "").trim();
export function Stream({ uid, admin }: { uid: string; admin: boolean }) {
  const [filter, pick] = useState("For you"),
    [sort, order] = useState("New"),
    [limit, more] = useState(8),
    [active, comments] = useState(""),
    [notice, msg] = useState(""),
    [busy, lock] = useState(false),
    [tick, sync] = useState(0);
  const [cards, fill] = useState<Card[]>([]),
    [loading, wait] = useState(true),
    [error, warn] = useState(""),
    [votes, record] = useState<Action[]>([]),
    [scores, score] = useState<Record<string, number>>({});
  const people = useRows("sf_people", "handle", "id,name,avatar,handle"),
    links = useRows("sf_links");
  const follows = links.rows
    .filter((l) => l.actor === uid)
    .map((l) => l.target);
  useEffect(() => {
    let live = true;
    async function read() {
      const [entries, posts, updates, actions, totals] = await Promise.all([
        db
          .from("sf_entries")
          .select("id,title,author,poster,review,shelf,rating,created_at")
          .order("created_at", { ascending: false })
          .limit(75),
        db
          .from("savefile_posts")
          .select("id,title,image,content,created_at")
          .eq("published", true)
          .order("created_at", { ascending: false })
          .limit(24),
        db
          .from("savefile_updates")
          .select("id,title,content,version,product,created_at")
          .eq("published", true)
          .order("created_at", { ascending: false })
          .limit(24),
        db
          .from("sf_feed_actions")
          .select("source,item,action")
          .eq("member", uid),
        db.rpc("sf_feed_scores"),
      ]);
      if (!live) return;
      // Fetch bookmarked posts that have moved out of the recent feed window.
      const saved = (actions.data || []).filter((a) => a.action === "save");
      async function restore<T extends { id: string }>(
        source: Card["source"],
        rows: T[] | null,
        fetchRows: (
          ids: string[],
        ) => PromiseLike<{ data: T[] | null; error: unknown }>,
      ) {
        if (!rows) return false;
        const ids = saved
          .filter(
            (a) =>
              a.source === source && !rows.some((row) => row.id === a.item),
          )
          .map((a) => a.item);
        for (let offset = 0; offset < ids.length; offset += 80) {
          if (!live) return false;
          const result = await fetchRows(ids.slice(offset, offset + 80));
          if (result.error || !result.data) return true;
          rows.push(...result.data);
        }
        return false;
      }
      const extra = await Promise.all([
        restore("entry", entries.data, (ids) =>
          db
            .from("sf_entries")
            .select("id,title,author,poster,review,shelf,rating,created_at")
            .in("id", ids),
        ),
        restore("post", posts.data, (ids) =>
          db
            .from("savefile_posts")
            .select("id,title,image,content,created_at")
            .in("id", ids)
            .eq("published", true),
        ),
        restore("update", updates.data, (ids) =>
          db
            .from("savefile_updates")
            .select("id,title,content,version,product,created_at")
            .in("id", ids)
            .eq("published", true),
        ),
      ]);
      if (!live) return;
      warn(
        extra.some(Boolean) ||
          [entries, posts, updates, actions, totals].some((r) => r.error)
          ? "Some posts or reactions couldn’t load. Refresh to try again."
          : "",
      );
      record(actions.data || []);
      score(
        Object.fromEntries(
          (totals.data || []).map((x: any) => [
            x.source + x.item,
            Number(x.score),
          ]),
        ),
      );
      fill([
        ...(entries.data || []).map((e): Card => ({
          source: "entry",
          id: e.id,
          title: e.title,
          author: e.author,
          copy: e.review,
          image: e.poster,
          rating: e.rating,
          tag: e.shelf || "Game",
          time: e.created_at,
          url: searchGame(e.title),
        })),
        ...(posts.data || []).map((p): Card => ({
          source: "post",
          id: p.id,
          title: p.title,
          copy: p.content,
          image: p.image,
          time: p.created_at,
          url: "#blogs/" + p.id,
        })),
        ...(updates.data || []).map((u): Card => ({
          source: "update",
          id: u.id,
          title: u.title,
          copy: u.content,
          tag: [u.product, u.version].filter(Boolean).join(" · "),
          time: u.created_at,
          url: "#updates",
        })),
      ]);
      wait(false);
    }
    void read().catch(() => {
      if (live) {
        warn("Feed unavailable. Try refreshing.");
        wait(false);
      }
    });
    return () => {
      live = false;
    };
  }, [uid, tick]);
  const acted = (c: Card, a: Action["action"]) =>
    votes.some(
      (v) => v.item === c.id && v.source === c.source && v.action === a,
    );
  async function react(c: Card, a: Action["action"]) {
    if (busy) return;
    lock(true);
    msg("");
    const prev = votes.find(
      (v) =>
        v.item === c.id &&
        v.source === c.source &&
        (v.action === "save") === (a === "save"),
    );
    const action = { source: c.source, item: c.id, action: a };
    try {
      const table = db.from("sf_feed_actions");
      const result = await (prev
        ? (prev.action === a ? table.delete() : table.update({ action: a }))
            .eq("source", c.source)
            .eq("item", c.id)
            .eq("action", prev.action)
            .select("item")
            .single()
        : table.insert(action).select("item").single());
      if (result.error) throw result.error;
      const next = votes.filter((v) => v !== prev);
      if (prev?.action !== a) next.push(action);
      record(next);
      const delta = (x?: string) => (x === "up" ? 1 : x === "down" ? -1 : 0);
      const k = cardKey(c);
      score((old) => ({
        ...old,
        [k]:
          (old[k] || 0) -
          delta(prev?.action) +
          delta(prev?.action === a ? "" : a),
      }));
    } catch {
      msg("Couldn’t save your reaction. Refresh and try again.");
    } finally {
      lock(false);
    }
  }
  async function share(c: Card) {
    const url =
      location.origin + "/" + (c.author ? "#player/" + c.author : c.url);
    try {
      if (navigator.share)
        await navigator.share({ title: c.title, text: c.title, url });
      else {
        await navigator.clipboard.writeText(url);
        msg("Link copied");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") msg(url);
    }
  }
  const sorted = cards
    .filter(
      (c) =>
        filter === "For you" ||
        (filter === "Following" && c.author && follows.includes(c.author)) ||
        (filter === "Saved" && acted(c, "save")),
    )
    .sort(
      (a, b) =>
        (sort === "Top"
          ? (scores[cardKey(b)] || 0) - (scores[cardKey(a)] || 0)
          : 0) || Date.parse(b.time) - Date.parse(a.time),
    );
  return (
    <section className="stream" aria-label="Home feed">
      <nav className="storyRail" aria-label="Shortcuts">
        <a href="#profile">
          <i>
            <Plus />
          </i>
          Share game
        </a>
        {people.rows
          .filter((p) => p.id !== uid && cards.some((x) => x.author === p.id))
          .slice(0, 6)
          .map((p) => (
            <a href={"#player/" + p.id} key={p.id}>
              <i>{p.avatar ? <img src={p.avatar} alt="" /> : p.name[0]}</i>
              {p.handle}
            </a>
          ))}
        {paths.map(([to, title, Icon]) => (
          <a key={to} href={"#" + to}>
            <i>
              <Icon />
            </i>
            {title}
          </a>
        ))}
      </nav>
      <div className="streamSort">
        {["For you", "Following", "Saved"].map((t) => (
          <button
            key={t}
            aria-pressed={filter === t}
            onClick={() => {
              pick(t);
              more(8);
            }}
          >
            {t}
          </button>
        ))}
        <select
          aria-label="Sort feed"
          value={sort}
          onChange={(e) => order(e.target.value)}
        >
          <option>New</option>
          <option>Top</option>
        </select>
        <button
          aria-label="Refresh posts"
          disabled={loading || busy}
          onClick={() => {
            msg("");
            wait(true);
            sync((n) => n + 1);
            links.refresh();
            people.refresh();
          }}
        >
          <RefreshCw size={16} />
        </button>
      </div>
      {(notice || error) && <p role="status">{notice || error}</p>}
      {loading && !cards.length ? (
        <p role="status">Loading your feed…</p>
      ) : !sorted.length ? (
        <div className="streamEmpty">
          <UsersRound />
          <h2>
            {filter === "Saved"
              ? "No saved posts yet"
              : filter === "Following"
                ? "Follow a player to see their games"
                : "Start the conversation"}
          </h2>
          <p>
            {filter === "Saved"
              ? "Use the bookmark on any post to keep it here."
              : "Only games shared on public profiles appear here."}
          </p>
          <a href={filter === "Saved" ? "#blogs" : "#friends"}>
            {filter === "Saved" ? "Read the journal" : "Find friends"} ↗
          </a>
        </div>
      ) : null}
      {sorted.slice(0, limit).map((c) => {
        const k = cardKey(c),
          author = people.rows.find((p) => p.id === c.author),
          blog = c.source === "post",
          game = c.source === "entry";
        return (
          <article key={k} className="streamCard" data-type={c.source}>
            <header>
              <a href={game ? "#player/" + c.author : c.url}>
                <i>
                  {game ? (
                    author?.avatar ? (
                      <img src={author.avatar} alt="" />
                    ) : (
                      <ImagePlus />
                    )
                  ) : blog ? (
                    <Newspaper />
                  ) : (
                    <Radio />
                  )}
                </i>
                <span>
                  <b>
                    {game
                      ? "@" + (author?.handle || "player")
                      : blog
                        ? "SaveFile Journal"
                        : "Updates"}
                  </b>
                  <time dateTime={c.time}>
                    {new Date(c.time).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </time>
                </span>
              </a>
              <small>{c.tag || "Journal"}</small>
            </header>
            {c.source === "update" && !c.image && (
              <a href={c.url} className="streamSplash">
                {c.tag || "What’s new"}
              </a>
            )}
            {c.image && (
              <a className="streamMedia" href={c.url}>
                <Picture url={c.image} alt={c.title} />
              </a>
            )}
            <a className="streamTitle" href={c.url}>
              <h2>
                {c.title}
                {c.rating != null && "  ★ " + c.rating}
              </h2>
              <ArrowUpRight />
            </a>
            {c.copy && (
              <p>
                {tidy(c.copy).slice(0, 230)}
                {c.copy.length > 230 ? "…" : ""}
              </p>
            )}
            <footer>
              <div>
                <button
                  disabled={busy}
                  aria-label="Upvote"
                  aria-pressed={acted(c, "up")}
                  onClick={() => react(c, "up")}
                >
                  <ArrowBigUp />
                </button>
                {scores[k] || 0}
                <button
                  aria-label="Downvote"
                  disabled={busy}
                  aria-pressed={acted(c, "down")}
                  onClick={() => react(c, "down")}
                >
                  <ArrowBigDown />
                </button>
              </div>
              {blog ? (
                <button
                  aria-expanded={active === k}
                  onClick={() => comments(active === k ? "" : k)}
                >
                  <MessageCircle /> Discuss
                </button>
              ) : (
                <a href={game ? nominate("game", c.title) : c.url}>
                  {game ? "Tonight" : "Read update"} ↗
                </a>
              )}
              <button aria-label="Share link" onClick={() => share(c)}>
                <Send />
              </button>
              <button
                aria-label="Bookmark post"
                disabled={busy}
                aria-pressed={acted(c, "save")}
                onClick={() => react(c, "save")}
              >
                <Bookmark />
              </button>
            </footer>
            {active === k && blog && (
              <Discussion post={c.id} uid={uid} admin={admin} />
            )}
          </article>
        );
      })}
      {limit < sorted.length && (
        <button className="ember" onClick={() => more((n) => n + 8)}>
          More posts
        </button>
      )}
    </section>
  );
}
