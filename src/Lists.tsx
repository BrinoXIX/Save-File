import { useEffect, useRef, useState } from "react";
import {
  BookmarkPlus,
  ChevronLeft,
  ChevronRight,
  Check,
  ListPlus,
  Plus,
  Trash2,
  X,
  Film,
  Gamepad2,
  Star,
  Shuffle,
  ArrowDown,
  ArrowUp,
  Pencil,
  Layers,
} from "lucide-react";
import { useRows } from "./Archive";
import { supabase } from "./supabase";

export const statusText: Record<string, string> = {
  completed: "Completed",
  watchlist: "Watchlist",
  watching: "Watching",
  playing: "Playing",
  hold: "On hold",
  wishlist: "Wishlist",
  backlog: "Backlog",
};
export type Item = {
  id: string;
  title: string;
  poster: string;
  rating: number | null;
  updated_at: string;
  kind?: string;
  status: string;
  release: string;
  genre: string;
};
export const refFor = (x: Item) => (x.kind ? "screenfile/" : "games/") + x.id;
export const typeName = (x: Item) =>
  x.kind === "tv" ? "Series" : x.kind ? "Movie" : "Game";
export function useCollection(uid: string) {
  const games = useRows(
    "savefile_games",
    "updated_at",
    "id,updated_at,title:data->>title,poster:data->>poster,status:data->>status,rating:data->>rating,genre:data->>genre,release:data->>release",
    uid,
  );
  const films = useRows(
    "screenfile_titles",
    "updated_at",
    "id,updated_at,title,poster,status,rating,kind,genre:genres,release",
    uid,
  );
  const all = ([...games.rows, ...films.rows] as Item[]).sort((a, b) =>
    b.updated_at.localeCompare(a.updated_at),
  );
  return {
    all,
    busy: games.loading || films.loading,
    error: games.error || films.error,
  };
}
type List = { id: string; name: string; entries: string[]; revision: number };
function useLists(uid: string) {
  const { rows, loading, error, refresh } = useRows(
    "sf_lists",
    "updated_at",
    "id,name,entries,revision",
    uid,
  );
  const [busy, lock] = useState(false),
    [notice, say] = useState("");
  const lists = rows as List[];
  useEffect(() => {
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);
  async function change(
    name: string,
    entries: string[],
    current?: List,
    remove = false,
  ) {
    if (busy || loading) return;
    if (error) {
      refresh();
      say("Reloading lists. Please try again.");
      return;
    }
    if (!name.trim()) return say("Give the list a name.");
    if (entries.length > 2000)
      return say("This list holds up to 2,000 titles.");
    lock(true);
    say("");
    try {
      const table = supabase!.from("sf_lists");
      const payload = {
        name: name.trim(),
        entries,
        user_id: uid,
        updated_at: new Date().toISOString(),
      };
      const q = current
        ? (remove
            ? table.delete()
            : table.update({ ...payload, revision: current.revision + 1 })
          )
            .eq("user_id", uid)
            .eq("id", current.id)
            .eq("revision", current.revision)
        : table.insert(payload);
      const { data, error } = await q.select("id").maybeSingle();
      if (error)
        throw Error(
          error.code === "23505"
            ? "You already have a list with that name."
            : error.message,
        );
      if (!data)
        throw Error(
          "This list changed on another device. Reopen it to see the latest version.",
        );
      refresh();
      return data.id as string;
    } catch (e: any) {
      say(e.message || "Unable to save. Please try again.");
      refresh();
    } finally {
      lock(false);
    }
  }
  return {
    lists,
    loading,
    error: error || notice,
    change,
    busy,
    clear: () => say(""),
  };
}
export function Cover({ item }: { item: Item }) {
  const [failed, fail] = useState("");
  return item.poster && item.poster !== failed ? (
    <img
      loading="lazy"
      alt=""
      src={item.poster}
      onError={() => fail(item.poster)}
    />
  ) : (
    <span className="blankPrint">
      {item.kind ? <Film /> : <Gamepad2 />}
      {item.title}
    </span>
  );
}
export function Tile({ item: x }: { item: Item }) {
  return (
    <a className="reelTile" href={"#" + refFor(x)}>
      <div className="reelArt">
        <Cover item={x} />
        <span>
          {x.kind ? <Film size={15} /> : <Gamepad2 size={16} />} {typeName(x)}
        </span>
      </div>
      <strong>{x.title}</strong>
      <small>
        {statusText[x.status] || typeName(x)}
        {Number(x.rating) > 0 && (
          <b>
            <Star size={12} fill="currentColor" />
            {x.rating}
          </b>
        )}
      </small>
    </a>
  );
}
function ListDialog({
  uid,
  entry,
  close,
}: {
  uid: string;
  entry: string;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    [name, set] = useState("");
  const { lists, loading, error, busy, change } = useLists(uid);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      className="listSheet"
      ref={ref}
      onCancel={close}
      aria-label="Save to list"
    >
      <div className="line19">
        <h2>Save to list</h2>
        <button aria-label="Close" disabled={busy} onClick={close}>
          <X />
        </button>
      </div>
      {loading
        ? "Loading…"
        : lists.map((l) => {
            const saved = l.entries.includes(entry);
            return (
              <button
                className="listChoice"
                key={l.id}
                aria-pressed={saved}
                disabled={busy}
                onClick={async () => {
                  if (
                    await change(
                      l.name,
                      saved
                        ? l.entries.filter((x) => x !== entry)
                        : [...l.entries, entry],
                      l,
                    )
                  )
                    close();
                }}
              >
                {saved ? <Check /> : <Plus />}
                {l.name}
                <small>{saved ? "Remove" : "Add"}</small>
              </button>
            );
          })}
      <form
        className="line19"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await change(name, [entry])) close();
        }}
      >
        <input
          maxLength={60}
          aria-label="New list name"
          placeholder="New list name"
          required
          value={name}
          onChange={(e) => set(e.target.value)}
        />
        <button className="ignite" disabled={busy || !name.trim() || loading}>
          Create & add
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      <a href="#lists">Manage lists ↗</a>
    </dialog>
  );
}
export function ListButton({ uid, entry }: { uid: string; entry: string }) {
  const [open, set] = useState(false);
  return (
    <>
      <button onClick={() => set(true)}>
        <BookmarkPlus size={16} />
        Save to list
      </button>
      {open && <ListDialog uid={uid} entry={entry} close={() => set(false)} />}
    </>
  );
}
export default function Lists({ uid }: { uid: string }) {
  const { all, busy: pending, error: issue } = useCollection(uid);
  const { lists, loading, error, change, busy, clear } = useLists(uid);
  const cancelled = useRef(false);
  const [draft, edit] = useState<List>(),
    [term, search] = useState(""),
    [tab, filter] = useState("All");
  useEffect(() => {
    const create = () => {
      if (!draft) start();
    };
    if (location.hash === "#lists?new" && !draft && !cancelled.current)
      create();
    window.addEventListener("sf-add", create);
    return () => window.removeEventListener("sf-add", create);
  }, [!!draft]);
  const selected = lists.find((l) => l.id === location.hash.split("/")[1]);
  const byId = new Map(all.map((x) => [refFor(x), x]));
  const live = (l: List) =>
    l.entries.map((k) => byId.get(k)).filter((x): x is Item => !!x);
  const choices = all.filter(
    (x) =>
      (tab === "All" || tab === typeName(x)) &&
      x.title.toLowerCase().includes(term.trim().toLowerCase()),
  );
  function start(l?: List) {
    clear();
    search("");
    filter("All");
    edit(l || { id: "", name: "", revision: 0, entries: [] });
  }
  function link(id?: string) {
    location.hash = id ? "lists/" + id : "lists";
    edit(undefined);
    clear();
  }
  if (issue || pending || loading)
    return <main className="zone19">{issue || "Loading lists…"}</main>;
  const order = draft?.entries || [];
  const members = selected ? live(selected) : [];
  return (
    <main className="zone19">
      <header className="line19 listHeading">
        <div>
          <small className="tag19">Private library</small>
          <h1>
            {draft
              ? draft.id
                ? "Edit list"
                : "New list"
              : selected?.name || "My lists"}
          </h1>
        </div>
        {draft ? (
          <>
            <button
              disabled={busy}
              onClick={() => {
                cancelled.current = true;
                edit(undefined);
                clear();
              }}
            >
              Cancel
            </button>
            <button
              className="ignite"
              disabled={busy || !draft.name.trim()}
              onClick={async () => {
                const id = await change(
                  draft.name,
                  order,
                  draft.id ? draft : undefined,
                );
                if (id) link(id);
              }}
            >
              <Check />
              Save list
            </button>
          </>
        ) : selected ? (
          <>
            <button onClick={() => link()}>
              <ChevronLeft />
              All lists
            </button>
            <button onClick={() => start(selected)}>
              <Pencil />
              Edit
            </button>
            <button
              title="Delete list"
              aria-label="Delete list"
              disabled={busy}
              onClick={async () => {
                if (
                  confirm(
                    "Delete this list? Your games and screen titles will stay in your library.",
                  ) &&
                  (await change(
                    selected.name,
                    selected.entries,
                    selected,
                    true,
                  ))
                )
                  link();
              }}
            >
              <Trash2 />
            </button>
          </>
        ) : (
          <button className="ignite" onClick={() => start()}>
            <Plus />
            New list
          </button>
        )}
      </header>
      {error && <p role="alert">{error}</p>}
      {draft ? (
        <div className="listEdit">
          <section>
            <label>
              List name
              <input
                maxLength={60}
                autoFocus
                placeholder="Weekend marathon"
                value={draft.name}
                onChange={(e) => edit({ ...draft, name: e.target.value })}
              />
            </label>
            <h3>Lineup · {order.length}</h3>
            {!order.length && (
              <p>Select titles from your library to build this list.</p>
            )}
            {order.map((k, i) => {
              const x = byId.get(k);
              const move = (offset: number) => {
                const entries = [...order];
                entries.splice(i, 1);
                if (offset) entries.splice(i + offset, 0, k);
                edit({ ...draft, entries });
              };
              return (
                <div className="listRow" key={k}>
                  {x && <Cover item={x} />}
                  <b>{x?.title || "Unavailable title"}</b>
                  <button
                    aria-label="Move up"
                    disabled={!i}
                    onClick={() => move(-1)}
                  >
                    <ArrowUp />
                  </button>
                  <button
                    aria-label="Move down"
                    disabled={i === order.length - 1}
                    onClick={() => move(1)}
                  >
                    <ArrowDown />
                  </button>
                  <button aria-label="Remove title" onClick={() => move(0)}>
                    <X />
                  </button>
                </div>
              );
            })}
          </section>
          <section>
            <label>
              Search your library
              <input
                type="search"
                placeholder="Find a game, film or series"
                value={term}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <div className="tabs19">
              {["All", "Game", "Movie", "Series"].map((t) => (
                <button
                  key={t}
                  aria-pressed={t === tab}
                  onClick={() => filter(t)}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="choiceRows">
              {choices.map((x) => {
                const k = refFor(x),
                  added = order.includes(k);
                return (
                  <button
                    key={k}
                    className="listRow"
                    aria-pressed={added}
                    onClick={() =>
                      edit({
                        ...draft,
                        entries: added
                          ? order.filter((id) => id !== k)
                          : [...order, k],
                      })
                    }
                  >
                    <Cover item={x} />
                    <b>{x.title}</b>
                    <small>{typeName(x)}</small>
                    {added ? <Check /> : <Plus />}
                  </button>
                );
              })}
              {!choices.length && <p>No matching titles in your library.</p>}
            </div>
          </section>
        </div>
      ) : selected ? (
        <>
          <div className="line19">
            <p>
              {members.length} titles ·{" "}
              {members.filter((x) => x.status === "completed").length} finished
            </p>
            {members.length > 0 && (
              <button
                onClick={() =>
                  (location.hash = refFor(
                    members[Math.floor(Math.random() * members.length)],
                  ))
                }
              >
                <Shuffle />
                Shuffle
              </button>
            )}
          </div>
          <div className="tileGrid">
            {members.map((x) => (
              <Tile item={x} key={refFor(x)} />
            ))}
          </div>
          {!members.length && (
            <button onClick={() => start(selected)}>
              <ListPlus />
              Add titles
            </button>
          )}
        </>
      ) : !lists.length ? (
        <section className="blank19">
          <Layers size={42} />
          <h2>What goes together?</h2>
          <p>
            Group games, movies and series into a private list. Reorder the
            lineup or let shuffle decide.
          </p>
          <button onClick={() => start()}>
            <ListPlus />
            Create your first list
          </button>
        </section>
      ) : (
        <div className="stackGrid">
          {lists.map((l) => (
            <a key={l.id} href={"#lists/" + l.id}>
              <div>
                {live(l)
                  .slice(0, 3)
                  .map((x) => (
                    <div key={refFor(x)}>
                      <Cover item={x} />
                    </div>
                  ))}
                {!live(l).length && <Layers size={42} />}
              </div>
              <strong>
                {l.name}
                <ChevronRight />
              </strong>
              <small>{live(l).length} titles</small>
            </a>
          ))}
        </div>
      )}
    </main>
  );
}
