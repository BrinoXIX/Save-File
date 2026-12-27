import { useState } from "react";
import { Heart, Bookmark, MessageSquare, RefreshCw } from "lucide-react";
import { Discussion } from "./Discussion";
import { useRows } from "./Archive";
import { supabase } from "./supabase";
import PhotoImport from "./PhotoImport";
const db = supabase!;
export function Wall({ uid, admin }: { uid: string; admin: boolean }) {
  const wall = useRows("sf_wall"),
    marks = useRows("sf_marks", "post", "post,actor,kind");
  const [text, write] = useState(""),
    [image, photo] = useState(""),
    [crop, cropping] = useState(false),
    [busy, lock] = useState(false),
    [error, warn] = useState(""),
    [tab, set] = useState("All"),
    [active, discuss] = useState(""),
    [n, more] = useState(10),
    [version, reset] = useState(0);
  function refresh() {
    wall.refresh();
    marks.refresh();
  }
  async function run(req: PromiseLike<any>, posted = false) {
    if (busy) return;
    lock(true);
    warn("");
    try {
      const result = await req;
      if (result.error) throw result.error;
      if (posted) {
        photo("");
        write("");
        reset(version + 1);
        set("All");
      }
      refresh();
    } catch {
      warn("Couldn’t save changes. Refresh and try again.");
    } finally {
      lock(false);
    }
  }
  const has = (post: string, kind: string) =>
    marks.rows.some(
      (m) => m.post === post && m.actor === uid && m.kind === kind,
    );
  function mark(post: string, kind: string) {
    const table = db.from("sf_marks");
    return run(
      has(post, kind)
        ? table.delete().eq("post", post).eq("kind", kind).eq("actor", uid)
        : table.insert({ post, kind }),
    );
  }
  const posts = wall.rows.filter(
    (p) =>
      tab === "All" || (tab === "Mine" ? p.author === uid : has(p.id, "save")),
  );
  return (
    <main className="terminal pageV wall">
      <small>INVITED MEMBERS ONLY</small>
      <h1>Posts</h1>
      <form
        className="pad"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim())
            void run(
              db.from("sf_wall").insert({ body: text.trim(), image }),
              true,
            );
        }}
      >
        <textarea
          required
          maxLength={3500}
          rows={3}
          placeholder="Share a thought, a review or a photo…"
          value={text}
          onChange={(e) => write(e.target.value)}
        />
        {image ? (
          <>
            <img className="attachment" src={image} alt="Attachment" />
            <button type="button" onClick={() => photo("")}>
              Remove photo
            </button>
          </>
        ) : (
          <details key={version}>
            <summary>Add photo</summary>
            <PhotoImport onBusy={cropping} onApply={photo} />
          </details>
        )}
        <button className="goRed" disabled={!text.trim() || busy || crop}>
          Post to members
        </button>
      </form>
      <div className="padTools">
        {["All", "Mine", "Saved"].map((t) => (
          <button key={t} aria-pressed={t === tab} onClick={() => set(t)}>
            {t}
          </button>
        ))}
        <button aria-label="Refresh posts" onClick={refresh}>
          <RefreshCw size={16} />
        </button>
      </div>
      <p role="status">
        {error ||
          wall.error ||
          marks.error ||
          (wall.loading
            ? "Opening posts…"
            : !posts.length
              ? "No posts here yet."
              : "")}
      </p>
      {posts.slice(0, n).map((p) => (
        <article key={p.id} className="pad">
          <header>
            {p.avatar && <img alt="" src={p.avatar} />}
            <b>{p.byline}</b>
            <time>{new Date(p.created_at).toLocaleString()}</time>
          </header>
          <p>{p.body}</p>
          {p.image && (
            <img
              loading="lazy"
              className="attachment"
              src={p.image}
              alt={"Photo from " + p.byline}
            />
          )}
          <div className="padTools">
            <button
              disabled={busy}
              aria-pressed={has(p.id, "like")}
              onClick={() => mark(p.id, "like")}
            >
              <Heart size={16} />{" "}
              {
                marks.rows.filter((m) => m.post === p.id && m.kind === "like")
                  .length
              }{" "}
              Likes
            </button>
            <button
              aria-expanded={active === p.id}
              onClick={() => discuss(active === p.id ? "" : p.id)}
            >
              <MessageSquare size={16} />
              Comments
            </button>
            <button
              disabled={busy}
              aria-pressed={has(p.id, "save")}
              onClick={() => mark(p.id, "save")}
            >
              <Bookmark size={16} />
              {has(p.id, "save") ? "Saved" : "Save"}
            </button>
            {p.author === uid && (
              <button
                disabled={busy}
                onClick={() => {
                  const body = prompt("Edit post", p.body)?.trim();
                  if (body)
                    void run(
                      db.from("sf_wall").update({ body }).eq("id", p.id),
                    );
                }}
              >
                Edit
              </button>
            )}
            {(admin || p.author === uid) && (
              <button
                disabled={busy}
                onClick={() => {
                  if (confirm("Delete this post and its discussion?"))
                    void run(db.from("sf_wall").delete().eq("id", p.id));
                }}
              >
                Delete
              </button>
            )}
          </div>
          {active === p.id && (
            <Discussion wall admin={admin} uid={uid} post={p.id} />
          )}
        </article>
      ))}
      {posts.length > n && (
        <button onClick={() => more(n + 10)}>More posts</button>
      )}
    </main>
  );
}
