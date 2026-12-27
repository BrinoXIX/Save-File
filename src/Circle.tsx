import {
  ArrowLeft,
  Dices,
  UsersRound,
  Library,
  MessageCircle,
  Search,
  Settings2,
  LockKeyhole,
  UserRound,
} from "lucide-react";
import "./friends.css";
import { Ballot } from "./Tonight";
import { useEffect, useState, useRef } from "react";
import { supabase } from "./supabase";
import { useRows } from "./Archive";
const db = supabase!;
type Row = Record<string, any>;
export const founder = "8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1";
export function Badge({ id }: { id: string }) {
  return id === founder ? <b className="founder">♛ FOUNDER</b> : null;
}
export default function Circle({
  uid,
  compact = false,
}: {
  uid: string;
  compact?: boolean;
}) {
  const people = useRows("sf_people", "handle"),
    [pairs, set] = useState<Row[]>([]),
    [sharing, share] = useState(false),
    [query, search] = useState(""),
    [error, warn] = useState(""),
    [busy, lock] = useState(false),
    [selected, pick] = useState("");
  const [sharingReady, ready] = useState(false);
  const [recent, latest] = useState<Row[]>([]);
  const me = people.rows.find((r) => r.id === uid);
  async function load() {
    const r = await db
      .from("sf_pairs")
      .select("*")
      .order("created_at", { ascending: false });
    if (r.error) warn(r.error.message);
    else set(r.data);
    if (compact) return;
    const chat = await db
      .from("sf_chat")
      .select("pair,author,created_at,body")
      .order("created_at", { ascending: false })
      .limit(80);
    if (chat.data) latest(chat.data);
  }
  useEffect(() => {
    if (!compact)
      db.from("sf_shows")
        .select("member")
        .eq("member", uid)
        .then((r) => {
          if (r.error) warn(r.error.message);
          else {
            share(!!r.data?.length);
            ready(true);
          }
        });
    void load();
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, 10000);
    return () => clearInterval(timer);
  }, []);
  async function act(request: PromiseLike<any>) {
    lock(true);
    warn("");
    const { error } = await request;
    if (error)
      warn(error.code === "23505" ? "Request already exists." : error.message);
    await load();
    lock(false);
    return !error;
  }
  const link = (id: string) =>
    pairs.find((p) => [p.sender, p.recipient].includes(id));
  useEffect(() => {
    const id = link(selected)?.id;
    const last = recent.find((m) => m.pair === id);
    if (last && !document.hidden)
      localStorage.setItem("seen-" + id, last.created_at);
  }, [selected, recent]);
  const list = people.rows
    .filter(
      (r) =>
        r.id !== uid &&
        (r.name + " " + r.handle)
          .toLowerCase()
          .includes(query.trim().replace(/^@/, "").toLowerCase()),
    )
    .sort((a, b) => Number(!!link(b.id)) - Number(!!link(a.id)));
  const peer = people.rows.find((r) => r.id === selected),
    pair = link(selected);
  if (compact)
    return (
      <section className="finder">
        <div>
          <h2>Find friends</h2>
          <a href="#friends">Requests & messages ↗</a>
        </div>
        {error || people.error ? (
          <p role="alert">{error || people.error}</p>
        ) : null}
        {people.loading ? (
          <p>Loading profiles…</p>
        ) : !me ? (
          <a href="#profile">
            Enable your member profile to find friends and send requests →
          </a>
        ) : (
          <>
            <input
              type="search"
              value={query}
              onChange={(e) => search(e.target.value)}
              aria-label="Search friends"
              placeholder="Search by name or @username"
            />
            {query.trim() && !list.length && (
              <p>No matching member profiles.</p>
            )}
            {list
              .filter(
                (p) =>
                  query.trim() ||
                  (link(p.id)?.recipient === uid && !link(p.id)?.accepted),
              )
              .slice(0, 6)
              .map((p) => {
                const f = link(p.id);
                return (
                  <div key={p.id}>
                    <a href={"#player/" + p.id}>
                      {p.avatar && <img alt="" src={p.avatar} />}
                      {p.name} · @{p.handle}
                    </a>
                    {f ? (
                      <a href="#friends">
                        {f.accepted
                          ? "Friends"
                          : f.recipient === uid
                            ? "Review request"
                            : "Request sent"}{" "}
                        ↗
                      </a>
                    ) : (
                      <button
                        disabled={busy}
                        onClick={() =>
                          act(db.from("sf_pairs").insert({ recipient: p.id }))
                        }
                      >
                        + Add friend
                      </button>
                    )}
                  </div>
                );
              })}
          </>
        )}
      </section>
    );
  const active = !!(peer && pair?.accepted);
  const accepted = pairs.some((f) => f.accepted);
  return (
    <main className="terminal friendHub">
      <div className="friendHeader">
        <h1>Friends</h1>
        <div className="friendLinks">
          <a href="#profile">
            <Settings2 size={17} />
            Profile settings
          </a>
          <a href="#tonight">
            <Dices size={18} />
            Vote tonight
          </a>
        </div>
      </div>
      {people.error || error ? (
        <p role="alert">{people.error || error}</p>
      ) : null}
      {people.loading ? (
        <p role="status">Loading profiles…</p>
      ) : !me ? (
        <a className="enableProfile" href="#profile">
          Enable your member profile to connect with friends ↗
        </a>
      ) : (
        <>
          <label className="librarySwitch">
            <Library size={22} />
            <span>
              <strong>Share my library</strong>
              <small>
                Accepted friends can see your games, films, series, ratings and
                status.
              </small>
            </span>
            <input
              role="switch"
              aria-label="Share my library with accepted friends"
              type="checkbox"
              checked={sharing}
              disabled={busy || !sharingReady}
              onChange={async () => {
                if (
                  await act(
                    sharing
                      ? db.from("sf_shows").delete().eq("member", uid)
                      : db.from("sf_shows").insert({ member: uid }),
                  )
                )
                  share(!sharing);
              }}
            />
          </label>
          <div className="friendColumns" data-active={active}>
            <aside aria-label="Member directory">
              <h2>
                <UsersRound size={20} />
                Members
              </h2>
              <label className="peopleSearch">
                <Search size={18} />
                <input
                  type="search"
                  placeholder="Search name or @username"
                  aria-label="Find player"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              <div className="peopleList">
                {" "}
                {list.map((p) => {
                  const f = link(p.id),
                    last = recent.find((m) => m.pair === f?.id),
                    incoming = f?.recipient === uid;
                  return (
                    <section key={p.id}>
                      <a href={"#player/" + p.id}>
                        {p.avatar ? (
                          <img alt="" src={p.avatar} />
                        ) : (
                          <span className="personFallback">
                            <UserRound size={21} />
                          </span>
                        )}
                        <span>
                          <strong>{p.name}</strong>
                          <small>@{p.handle}</small>
                        </span>
                        <Badge id={p.id} />
                      </a>
                      {f && last && (
                        <p className="peek">
                          {selected !== p.id &&
                            last.author !== uid &&
                            last.created_at >
                              (localStorage.getItem("seen-" + f.id) || "") && (
                              <b>NEW · </b>
                            )}
                          {last.author === uid ? "You · " : ""}
                          {last.body}
                        </p>
                      )}
                      <div className="friendButtons">
                        {!f ? (
                          <button
                            disabled={busy}
                            onClick={() =>
                              act(
                                db.from("sf_pairs").insert({ recipient: p.id }),
                              )
                            }
                          >
                            + Add friend
                          </button>
                        ) : (
                          <>
                            {f.accepted ? (
                              <button
                                aria-pressed={p.id === selected}
                                onClick={() => pick(p.id)}
                              >
                                Chat & library
                              </button>
                            ) : (
                              incoming && (
                                <button
                                  disabled={busy}
                                  onClick={() =>
                                    act(
                                      db
                                        .from("sf_pairs")
                                        .update({ accepted: true })
                                        .eq("id", f.id),
                                    )
                                  }
                                >
                                  Accept
                                </button>
                              )
                            )}
                            <button
                              disabled={busy}
                              onClick={() => {
                                if (
                                  !f.accepted ||
                                  confirm(
                                    "Remove this friend and permanently delete your shared chat and Tonight votes?",
                                  )
                                )
                                  void act(
                                    db.from("sf_pairs").delete().eq("id", f.id),
                                  );
                              }}
                            >
                              {f.accepted
                                ? "Remove"
                                : incoming
                                  ? "Decline"
                                  : "Cancel request"}
                            </button>
                          </>
                        )}
                      </div>
                    </section>
                  );
                })}
                {!list.length && (
                  <p role="status">
                    {query.trim()
                      ? "No matches. Try a different name."
                      : "No other members have set up a profile yet."}
                  </p>
                )}
              </div>
            </aside>
            {peer && pair?.accepted ? (
              <Thread
                key={pair.id}
                peer={peer}
                uid={uid}
                id={pair.id}
                back={() => pick("")}
              />
            ) : (
              <section className="friendWelcome">
                <div>
                  <MessageCircle size={32} />
                </div>
                <h2>
                  {accepted ? "Choose a friend" : "Private conversations"}
                </h2>
                <p>
                  {accepted
                    ? "Select Chat & library to see your messages, browse shared titles or vote on tonight’s pick."
                    : "Once you’re friends, you can chat, browse shared libraries and vote on what to play or watch."}
                </p>
                <small>
                  <LockKeyhole size={14} />
                  Friends only
                </small>
              </section>
            )}
          </div>
        </>
      )}
    </main>
  );
}
function Thread({
  peer,
  uid,
  id,
  back,
}: {
  peer: Row;
  uid: string;
  id: string;
  back: () => void;
}) {
  const [term, find] = useState(""),
    [tab, change] = useState("Chat"),
    [rows, set] = useState<Row[]>([]),
    [body, write] = useState(""),
    [error, warn] = useState(""),
    [busy, lock] = useState(false),
    [limit, more] = useState(50),
    [version, refresh] = useState(0),
    [library, show] = useState<Row[]>([]),
    box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (tab === "Tonight") return;
    let alive = true;
    async function load() {
      const r =
        tab === "Chat"
          ? await db
              .from("sf_chat")
              .select("*")
              .eq("pair", id)
              .order("created_at", { ascending: false })
              .limit(limit)
          : await db.rpc("circle_library", { friend: peer.id });
      if (!alive) return;
      warn(r.error?.message || "");
      if (tab === "Chat") {
        const el = box.current,
          follow = !el || el.scrollHeight - el.scrollTop - el.clientHeight < 70;
        set((r.data || []).reverse());
        if (follow)
          requestAnimationFrame(() => {
            if (el) el.scrollTop = el.scrollHeight;
          });
      } else show(r.data || []);
    }
    void load();
    const timer = setInterval(
      () => {
        if (!document.hidden) void load();
      },
      tab === "Chat" ? 4000 : 15000,
    );
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [tab, limit, version]);
  useEffect(() => {
    box.current?.parentElement?.scrollIntoView({ block: "nearest" });
  }, []);
  return (
    <section className="friendChat">
      <button className="backToMembers" onClick={back}>
        <ArrowLeft size={16} />
        Members
      </button>
      <h2>
        {peer.name} <Badge id={peer.id} />
      </h2>
      <div className="friendButtons">
        {["Chat", "Library", "Tonight"].map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => {
              show([]);
              change(t);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      {tab === "Tonight" ? (
        <Ballot pair={id} uid={uid} handle={peer.handle} />
      ) : tab === "Chat" ? (
        <>
          <input
            aria-label="Search loaded messages"
            type="search"
            placeholder="Search loaded messages"
            value={term}
            onChange={(e) => find(e.target.value)}
          />
          <div className="friendLog" ref={box} role="log">
            {rows.length === limit && limit < 1000 && (
              <button onClick={() => more(limit + 50)}>Earlier messages</button>
            )}
            {rows
              .filter((m) => m.body.toLowerCase().includes(term.toLowerCase()))
              .map((m) => (
                <div key={m.id} className={m.author === uid ? "mine" : ""}>
                  <p>{m.body}</p>
                  <time>{new Date(m.created_at).toLocaleString()}</time>
                  {m.author === uid && (
                    <button
                      onClick={async () => {
                        if (confirm("Delete for both of you?")) {
                          const r = await db
                            .from("sf_chat")
                            .delete()
                            .eq("id", m.id);
                          if (r.error) warn(r.error.message);
                          else refresh((v) => v + 1);
                        }
                      }}
                    >
                      Delete
                    </button>
                  )}
                </div>
              ))}
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!body.trim() || busy) return;
              lock(true);
              const r = await db
                .from("sf_chat")
                .insert({ pair: id, body: body.trim() });
              lock(false);
              if (r.error) warn(r.error.message);
              else {
                write("");
                find("");
                refresh((v) => v + 1);
                if (box.current)
                  box.current.scrollTop = box.current.scrollHeight;
              }
            }}
          >
            <input
              disabled={busy}
              aria-label="Message"
              maxLength={2000}
              value={body}
              onChange={(e) => write(e.target.value)}
              placeholder={"Message @" + peer.handle}
            />
            <button className="primary" disabled={busy || !body.trim()}>
              Send
            </button>
          </form>
        </>
      ) : (
        <div className="sharedTiles">
          {library.map((g, i) => (
            <div key={i}>
              <img
                alt=""
                loading="lazy"
                src={g.poster || "/savefile-mark.svg"}
              />
              <strong>{g.title}</strong>
              <p>
                {g.kind} · {g.status} {g.rating && "★ " + g.rating}
              </p>
            </div>
          ))}
          {!library.length && <p>No titles shared yet.</p>}
        </div>
      )}
    </section>
  );
}
