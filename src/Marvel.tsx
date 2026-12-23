import { useState, useRef, useEffect } from "react";
import { Plus, Star, X, Zap } from "lucide-react";
import { supabase } from "./supabase";
import { useRows } from "./Archive";
const empty = {
  id: "",
  kind: "Hero",
  title: "",
  info: "",
  image: "",
  favorite: false,
};
type Item = typeof empty;
async function compress(f: File) {
  if (f.size > 12000000 || !/^image\/(png|jpeg|webp)$/.test(f.type))
    throw Error("Choose a PNG, JPEG or WebP under 12 MB.");
  const img = await createImageBitmap(f);
  try {
    const canvas = document.createElement("canvas");
    for (const size of [900, 640, 440, 300]) {
      const scale = Math.min(1, size / Math.max(img.width, img.height));
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas
        .getContext("2d")!
        .drawImage(img, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/webp", 0.84);
      if (data.length <= 400000) return data;
    }
    throw Error("Choose a smaller image.");
  } finally {
    img.close();
  }
}
export default function Marvel() {
  const { rows, loading, error, refresh } = useRows("sf_marvel");
  const [tab, filter] = useState("All"),
    [draft, set] = useState<Item | null>(null),
    [busy, lock] = useState(false),
    [message, warn] = useState(""),
    [editing, edit] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (draft) dialog.current?.showModal();
    else dialog.current?.close();
  }, [!!draft]);
  function open(item: Item) {
    warn("");
    edit(!item.id);
    set(item);
  }
  async function save(remove = false) {
    if (!draft || busy) return;
    const { title, info, kind, image, favorite, id } = draft;
    if (remove && !confirm("Remove " + title + " from Marvel?")) return;
    if (!remove && !title.trim()) return warn("Enter a name or title.");
    lock(true);
    warn("");
    try {
      const row = {
        title: title.trim(),
        info: info.trim(),
        kind,
        image: image.trim(),
        favorite,
      };
      const db = supabase!.from("sf_marvel");
      const res = await (
        remove
          ? db.delete().eq("id", id)
          : id
            ? db.update(row).eq("id", id)
            : db.insert(row)
      )
        .select("id")
        .single();
      if (res.error) throw res.error;
      if (!remove) filter("All");
      set(null);
      refresh();
    } catch {
      warn("Could not save changes. Check your connection and retry.");
    } finally {
      lock(false);
    }
  }
  const items = (rows as Item[])
    .filter(
      (i) =>
        tab === "All" || (tab === "Favourites" ? i.favorite : tab === i.kind),
    )
    .sort((a, b) => Number(b.favorite) - Number(a.favorite));
  return (
    <main className="terminal comic">
      <header>
        <small>PERSONAL COLLECTION　 /　 VOL. 01</small>
        <h1>Marvel</h1>
        <p>Films, series and the heroes you root for.</p>
        <button
          className="primary"
          onClick={() =>
            open({
              ...empty,
              kind: ["Hero", "Movie", "Series"].includes(tab) ? tab : "Hero",
              favorite: tab === "Favourites",
            })
          }
        >
          <Plus />
          Add to Marvel
        </button>
      </header>
      <div className="refine">
        {["All", "Hero", "Movie", "Series", "Favourites"].map((v, i) => (
          <button key={v} aria-pressed={tab === v} onClick={() => filter(v)}>
            {["All", "Heroes", "Movies", "Series", "Favourites"][i]}
          </button>
        ))}
      </div>
      {error ? (
        <p role="alert">
          {error} <button onClick={refresh}>Retry</button>
        </p>
      ) : loading ? (
        <p>Opening your collection…</p>
      ) : !items.length ? (
        <div className="blankIssue">
          <Zap size={36} />
          <h2>
            {rows.length
              ? "Nothing in this view yet"
              : "Start your first issue"}
          </h2>
          <p>
            Choose Add to Marvel to save a title or upload a transparent
            portrait for a 3D hero card.
          </p>
        </div>
      ) : null}
      <div className="issues">
        {items.map((item) => (
          <button
            key={item.id}
            className={"issue " + item.kind}
            onClick={() => open(item)}
          >
            {item.image ? (
              <img
                src={item.image}
                alt=""
                loading="lazy"
                referrerPolicy="no-referrer"
              />
            ) : (
              <b>{item.title.slice(0, 1)}</b>
            )}
            <span>
              <small>
                {item.favorite ? "★ " : ""}
                {item.kind}
              </small>
              <strong>{item.title}</strong>
              <em>{item.info || "View details"}</em>
            </span>
          </button>
        ))}
      </div>
      <dialog
        className="issueDialog"
        aria-label="Marvel entry"
        ref={dialog}
        onCancel={(e) => {
          e.preventDefault();
          if (!busy) set(null);
        }}
      >
        {draft && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (editing) void save();
            }}
          >
            <button
              type="button"
              className="dismiss"
              aria-label="Close"
              disabled={busy}
              onClick={() => set(null)}
            >
              <X />
            </button>
            <small>MARVEL　 /　 {draft.kind.toUpperCase()}</small>
            {draft.image && (
              <img
                src={draft.image}
                alt={draft.title}
                referrerPolicy="no-referrer"
              />
            )}
            {editing ? (
              <fieldset disabled={busy}>
                <label>
                  Category
                  <select
                    value={draft.kind}
                    onChange={(e) => set({ ...draft, kind: e.target.value })}
                  >
                    {["Hero", "Movie", "Series"].map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Name or title
                  <input
                    required
                    maxLength={120}
                    value={draft.title}
                    onChange={(e) => set({ ...draft, title: e.target.value })}
                  />
                </label>
                <label>
                  Details
                  <textarea
                    rows={4}
                    maxLength={2000}
                    value={draft.info}
                    onChange={(e) => set({ ...draft, info: e.target.value })}
                  />
                </label>
                <label>
                  Artwork · PNG, JPEG or WebP
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      lock(true);
                      warn("");
                      try {
                        const image = await compress(f);
                        set({ ...draft, image });
                      } catch {
                        warn("Choose a valid PNG, JPEG or WebP under 12 MB.");
                      } finally {
                        lock(false);
                      }
                    }}
                  />
                </label>
                {draft.image ? (
                  <button
                    type="button"
                    onClick={() => set({ ...draft, image: "" })}
                  >
                    Clear image
                  </button>
                ) : null}
                {!draft.image.startsWith("data:") && (
                  <label>
                    Or paste an HTTPS image link
                    <input
                      type="url"
                      pattern="https://.+"
                      maxLength={2048}
                      value={draft.image}
                      onChange={(e) => set({ ...draft, image: e.target.value })}
                    />
                  </label>
                )}
                <label>
                  <input
                    type="checkbox"
                    checked={draft.favorite}
                    onChange={(e) =>
                      set({ ...draft, favorite: e.target.checked })
                    }
                  />{" "}
                  Favourite
                </label>
                <button className="primary">Save entry</button>
              </fieldset>
            ) : (
              <>
                <h2>
                  {draft.favorite && <Star />} {draft.title}
                </h2>
                <p>{draft.info}</p>
                <div className="refine">
                  <button type="button" onClick={() => edit(true)}>
                    Edit entry
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => save(true)}
                  >
                    Remove
                  </button>
                </div>
              </>
            )}
            {message && <p role="alert">{message}</p>}
          </form>
        )}
      </dialog>
    </main>
  );
}
