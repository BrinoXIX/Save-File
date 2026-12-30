import { useState, useEffect, useRef } from "react";
import { useRows } from "./Archive";
import { supabase } from "./supabase";
import {
  Heart,
  Plus,
  Trash2,
  Clapperboard,
  Joystick,
  Shuffle,
  ThumbsDown,
} from "lucide-react";
type Night = {
  id: string;
  author: string;
  kind: string;
  title: string;
  sf_ballots: { voter: string; vote: boolean }[];
};
const db = supabase!;
export default function Tonight({
  uid,
  initialPair = "",
}: {
  uid: string;
  initialPair?: string;
}) {
  const pairs = useRows("sf_pairs"),
    people = useRows("sf_people", "handle", "id,name,handle");
  const [pair, choose] = useState(initialPair);
  const friends = pairs.rows
    .filter((p) => p.accepted && (p.sender === uid || p.recipient === uid))
    .map((p) => ({
      id: p.id,
      friend: people.rows.find(
        (x) => x.id === (p.sender === uid ? p.recipient : p.sender),
      ),
    }));
  const active = pair ? friends.find((f) => f.id === pair) : friends[0];
  return (
    <main className="terminal nights">
      <header className="pollHead"><small>FRIENDS　/　PRIVATE POLLS</small>
      <h1>Tonight</h1>
      <p>
        Swipe right for yes or left to pass. Vote to reveal your friend’s
        answer. Two yes votes make a match.
      </p>
      </header>{pairs.error || people.error ? (
        <p role="alert">{pairs.error || people.error}</p>
      ) : pairs.loading || people.loading ? (
        <p>Finding friends…</p>
      ) : pair && !active ? (
        <p>
          This poll is no longer available.{" "}
          <a href="#tonight">See other friends ↗</a>
        </p>
      ) : active ? (
        <>
          <label className="nightPeer">
            Planning with
            <select value={active.id} onChange={(e) => choose(e.target.value)}>
              {friends.map(({ id, friend }) => (
                <option value={id} key={id}>
                  {friend?.name} @{friend?.handle}
                </option>
              ))}
            </select>
          </label>
          <Ballot
            key={active.id}
            pair={active.id}
            uid={uid}
            handle={active.friend?.handle}
          />
        </>
      ) : (
        <section className="nightEmpty">
          <Heart size={34} />
          <h2>Invite a friend first</h2>
          <p>Once they accept your request, you can start a private vote.</p>
          <a href="#friends">Find friends ↗</a>
        </section>
      )}
    </main>
  );
}
const labels: Record<string, string> = {
  game: "Game",
  movie: "Movie",
  tv: "Series",
};
export function Ballot({
  pair,
  uid,
  handle,
}: {
  pair: string;
  uid: string;
  handle: string;
}) {
  const params = new URLSearchParams(location.hash.split("?")[1]);
  const origin = useRef<number | null>(null);
  const [drag, move] = useState(0);
  const [rows, set] = useState<Night[]>([]),
    [title, write] = useState((params.get("title") || "").slice(0, 150)),
    [kind, format] = useState(
      Object.keys(labels).find((k) => k === params.get("kind")) || "game",
    ),
    [error, warn] = useState(""),
    [busy, lock] = useState(false),
    [tick, refresh] = useState(0),
    [reveal, pick] = useState(""),
    [loading, wait] = useState(true),
    [failure, fail] = useState("");
  useEffect(() => {
    let live = true,
      pending = false;
    async function load() {
      if (pending || document.hidden) return;
      pending = true;
      const r = await db
        .from("sf_nights")
        .select("id,author,kind,title,sf_ballots(voter,vote)")
        .eq("pair", pair)
        .order("created_at", { ascending: false });
      pending = false;
      if (live) {
        fail(r.error?.message || "");
        set(r.data || []);
        wait(false);
      }
    }
    void load();
    const t = setInterval(load, 6500);
    document.addEventListener("visibilitychange", load);
    return () => {
      live = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", load);
    };
  }, [pair, tick]);
  async function act(req: PromiseLike<any>, clear = false) {
    if (busy) return;
    lock(true);
    warn("");
    const { error } = await req;
    if (error)
      warn(error.code === "23505" ? "Already on this list." : error.message);
    else if (clear) write("");
    lock(false);
    refresh((n) => n + 1);
  }
  const unvoted = rows.filter(
    (r) => !r.sf_ballots.some((b) => b.voter === uid),
  );
  const top = unvoted[0];
  useEffect(() => {
    move(0);
    origin.current = null;
  }, [top?.id]);
  function vote(v: boolean) {
    if (!top || busy) return;
    void act(db.from("sf_ballots").insert({ nomination: top.id, vote: v }));
  }
  const matches = rows.filter(
    (r) => r.sf_ballots.filter((v) => v.vote).length === 2,
  );
  // Nomination IDs are random UUIDs assigned by Postgres. Their order gives
  // both people the same draw, even after a refresh or a change of device.
  const draw = matches.map((m) => m.id).sort();
  const signature = draw.join(",");
  const winner =
    reveal === signature && draw.length > 1
      ? matches.find((m) => m.id === draw[0])
      : undefined;
  return (
    <div className="ballot">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim())
            void act(
              db.from("sf_nights").insert({ pair, title: title.trim(), kind }),
              true,
            );
        }}
      >
        <select
          value={kind}
          aria-label="Title type"
          onChange={(e) => format(e.target.value)}
        >
          {Object.entries(labels).map(([k, n]) => (
            <option value={k} key={k}>
              {n}
            </option>
          ))}
        </select>
        <input
          aria-label="Title to suggest"
          placeholder="Suggest a title…"
          required
          maxLength={150}
          value={title}
          disabled={busy}
          onChange={(e) => write(e.target.value)}
        />
        <button disabled={!title.trim() || busy}>
          <Plus size={18} />
          Suggest
        </button>
      </form>
      {(error || failure) && <p role="alert">{error || failure}</p>}
      {top && (
        <section className="nightDeck" key={top.id}>
          <article
            style={{
              transform:
                "perspective(800px) translateX(" +
                drag +
                "px) rotateY(" +
                drag / 8 +
                "deg) rotateZ(" +
                drag / 18 +
                "deg)",
            }}
            onPointerDown={(e) => {
              if (!busy && e.isPrimary) {
                origin.current = e.clientX;
                e.currentTarget.setPointerCapture(e.pointerId);
              }
            }}
            onPointerMove={(e) => {
              if (e.isPrimary && origin.current !== null)
                move(Math.min(145, Math.max(-145, e.clientX - origin.current)));
            }}
            onPointerCancel={() => {
              move(0);
              origin.current = null;
            }}
            onPointerUp={(e) => {
              if (!e.isPrimary || origin.current === null) return;
              const dx = e.clientX - origin.current;
              origin.current = null;
              move(0);
              if (Math.abs(dx) > 60) vote(dx > 0);
            }}
          >
            <small>
              {labels[top.kind]} · {unvoted.length} left to vote
            </small>
            <h2>{top.title}</h2>
            <span>
              {drag > 60
                ? "Release to say yes"
                : drag < -60
                  ? "Release to pass"
                  : "← Pass　 /　 Yes →"}
            </span>
          </article>
          <div className="planLine">
            <button disabled={busy} onClick={() => vote(false)}>
              Pass
            </button>
            <button
              className="planPrimary"
              disabled={busy}
              onClick={() => vote(true)}
            >
              ♥ Yes
            </button>
          </div>
        </section>
      )}
      {matches.length > 1 && (
        <p>Matched · {matches.map((x) => x.title).join(" · ")}</p>
      )}
      <div className="nightWinner" aria-live="polite">
        <strong>
          {winner
            ? "Tonight’s pick · " + winner.title
            : matches.length === 1
              ? "You both picked " + matches[0].title
              : matches.length
                ? matches.length + " mutual picks"
                : "Vote yes on the same title to match."}
        </strong>
        {matches.length > 1 && !winner && (
          <button onClick={() => pick(signature)}>
            <Shuffle size={17} />
            Break the tie
          </button>
        )}
      </div>
      {loading ? (
        <p>Checking votes…</p>
      ) : (
        !failure &&
        !rows.length && (
          <p>
            No suggestions yet. Start with something you’d like to play or
            watch. <a href="#discover">Discover games ↗</a>
          </p>
        )
      )}
      <div className="nightGrid">
        {rows.map((r) => {
          const mine = r.sf_ballots.find((v) => v.voter === uid),
            theirs = r.sf_ballots.find((v) => v.voter !== uid);
          return (
            <article key={r.id} data-match={matches.includes(r)}>
              <header>
                {r.kind === "game" ? <Joystick /> : <Clapperboard />}
                {labels[r.kind]}
                {r.author === uid && (
                  <button
                    aria-label={"Remove " + r.title}
                    disabled={busy}
                    onClick={() => {
                      if (confirm("Remove this suggestion and both votes?"))
                        void act(db.from("sf_nights").delete().eq("id", r.id));
                    }}
                  >
                    <Trash2 size={17} />
                  </button>
                )}
              </header>
              <h3>{r.title}</h3>
              <p>
                @{handle}{" "}
                {!mine
                  ? "· Vote to reveal"
                  : theirs
                    ? theirs.vote
                      ? "voted yes"
                      : "passed"
                    : "hasn’t voted yet"}
              </p>
              <div>
                {[true, false].map((v) => (
                  <button
                    disabled={busy}
                    key={String(v)}
                    aria-pressed={mine?.vote === v}
                    onClick={() => {
                      const table = db.from("sf_ballots");
                      void act(
                        !mine
                          ? table.insert({ nomination: r.id, vote: v })
                          : mine.vote === v
                            ? table
                                .delete()
                                .eq("nomination", r.id)
                                .eq("voter", uid)
                            : table
                                .update({ vote: v })
                                .eq("nomination", r.id)
                                .eq("voter", uid),
                      );
                    }}
                  >
                    {v ? (
                      <>
                        <Heart size={16} />
                        Yes
                      </>
                    ) : (
                      <>
                        <ThumbsDown size={16} />
                        Pass
                      </>
                    )}
                  </button>
                ))}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
