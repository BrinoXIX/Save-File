import { useState, useEffect } from "react";
import { Heart, Disc3, Plus } from "lucide-react";
import { useRows } from "./Archive";
import { supabase } from "./supabase";
const db = supabase!;
const today = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
export function Music({ uid }: { uid: string }) {
  const library = useRows("sf_tracks", "created_at", "*", uid);
  const [selected, highlight] = useState(() =>
    new URLSearchParams(location.hash.split("?")[1]).get("track"),
  );
  const [query, type] = useState(""),
    [results, show] = useState<any[] | null>(null),
    [region, country] = useState("IN"),
    [busy, lock] = useState(false),
    [error, warn] = useState(""),
    [only, filter] = useState(false),
    [term, match] = useState("");
  async function search(q: string) {
    if (!q.trim() || busy) return;
    lock(true);
    warn("");
    try {
      const { data } = await db.auth.getSession();
      const res = await fetch(
        "/api/music?" + new URLSearchParams({ q, country: region }),
        { headers: { Authorization: "Bearer " + data.session?.access_token } },
      );
      const out = await res.json();
      if (!res.ok) throw Error(out.error);
      show(out.songs);
    } catch (e: any) {
      warn(e.message);
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    const q = new URLSearchParams(location.hash.split("?")[1]).get("q");
    if (q) {
      type(q);
      void search(q);
    }
  }, []);
  async function save(t: any, patch?: any) {
    if (busy) return;
    lock(true);
    warn("");
    const table = db.from("sf_tracks");
    const { error } = await (patch === null
      ? table.delete().eq("track", t.track).eq("user_id", uid)
      : patch
        ? table.update(patch).eq("track", t.track).eq("user_id", uid)
        : table.insert({ ...t, listened: today() }));
    lock(false);
    if (error)
      warn(
        error.code === "23505" ? "Already in your collection." : error.message,
      );
    else library.refresh();
    return !error;
  }
  const songs = library.rows
    .filter(
      (t) =>
        (!selected || t.track === selected) &&
        (!only || t.favourite) &&
        [t.title, t.artist, t.album]
          .join(" ")
          .toLowerCase()
          .includes(term.toLowerCase()),
    )
    .sort((a, b) => b.listened.localeCompare(a.listened));
  function card(t: any, add = false) {
    const own = library.rows.some((x) => x.track === t.track);
    return (
      <article className="record" key={t.track}>
        {t.link ? (
          <a href={t.link} target="_blank" rel="noreferrer">
            {t.art ? (
              <img alt={t.album} src={t.art} loading="lazy" />
            ) : (
              <Disc3 />
            )}
            <span>Apple Music ↗</span>
          </a>
        ) : (
          <div className="noArt">
            <Disc3 size={90} />
          </div>
        )}
        <h3>{t.title}</h3>
        <p>
          {t.artist} · {t.album}
        </p>
        {add ? (
          <button disabled={own || busy} onClick={() => save(t)}>
            <Plus size={16} />
            {own ? "Collected" : "Add to library"}
          </button>
        ) : (
          <>
            <input
              type="date"
              aria-label={"Listened on for " + t.title}
              value={t.listened}
              max={today()}
              disabled={busy}
              onChange={(e) => {
                if (e.target.value && e.target.value <= today())
                  void save(t, { listened: e.target.value });
              }}
            />
            <div className="padTools">
              <button
                disabled={busy}
                aria-label="Favourite"
                aria-pressed={t.favourite}
                onClick={() => save(t, { favourite: !t.favourite })}
              >
                <Heart size={17} />
              </button>
              <button
                disabled={busy}
                onClick={() => {
                  if (confirm("Remove " + t.title + " from your library?"))
                    void save(t, null);
                }}
              >
                Remove
              </button>
            </div>
          </>
        )}
      </article>
    );
  }
  return (
    <main className="terminal pageV musicV">
      <small>PRIVATE　/　LISTENING HISTORY</small>
      <h1>Record shelf</h1>
      {selected && (
        <button
          onClick={() => {
            highlight(null);
            location.hash = "music";
          }}
        >
          ← All tracks
        </button>
      )}
      <form
        className="lookup"
        onSubmit={(e) => {
          e.preventDefault();
          void search(query);
        }}
      >
        <input
          type="search"
          placeholder="Search Apple Music by track or artist"
          value={query}
          onChange={(e) => type(e.target.value)}
          maxLength={150}
          required
        />
        <select
          aria-label="Music region"
          value={region}
          onChange={(e) => country(e.target.value)}
        >
          {["IN", "US", "GB", "AE", "CA", "AU", "JP", "FR", "DE", "BR"].map(
            (c) => (
              <option key={c}>{c}</option>
            ),
          )}
        </select>
        <button className="goRed" disabled={busy}>
          Search
        </button>
      </form>
      <details>
        <summary>Add manually</summary>
        <form
          className="lookup"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const x = Object.fromEntries(new FormData(form));
            if (await save({ ...x, track: crypto.randomUUID() })) form.reset();
          }}
        >
          <input placeholder="Track" required name="title" maxLength={400} />
          <input placeholder="Artist" required name="artist" maxLength={400} />
          <input placeholder="Album" name="album" maxLength={500} />
          <button disabled={busy}>Add</button>
        </form>
      </details>
      <p role="status">{error || library.error || (busy ? "Working…" : "")}</p>
      {results && (
        <>
          <div className="padTools">
            <h2>{results.length ? "Search results" : "No matches"}</h2>
            <button onClick={() => show(null)}>Close</button>
          </div>
          <div className="recordsV">{results.map((t) => card(t, true))}</div>
        </>
      )}
      <div className="padTools">
        <h2>My tracks · {songs.length}</h2>
        <input
          type="search"
          placeholder="Filter collection"
          value={term}
          onChange={(e) => match(e.target.value)}
        />
        <button aria-pressed={only} onClick={() => filter(!only)}>
          Favourites
        </button>
      </div>
      <div className="recordsV">{songs.map((t) => card(t))}</div>
      {!songs.length && !library.loading && (
        <p>Search for a track above or add one manually.</p>
      )}
    </main>
  );
}
