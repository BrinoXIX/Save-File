import { useState, useEffect, useRef, type ReactNode } from "react";
import { supabase } from "./supabase";
import { founder } from "./Circle";
import { useRows } from "./Archive";
import { tilt, resetTilt } from "./depth";
import {
  X,
  Plus,
  ChevronRight,
  Layers,
  LibraryBig,
  Boxes,
  Combine,
  Pencil,
} from "lucide-react";
const db = supabase!;
type Data = Record<string, any>;
type Fields = {
  title: string;
  creator: string;
  release: string;
  genre: string;
  platform: string;
  poster: string;
  backdrop: string;
  synopsis: string;
  credits: string;
};
type Part = "related" | "dlc" | "editions" | "series";
type Link = {
  section: Part;
  title: string;
  poster: string;
  release: string;
  synopsis: string;
  source?: string;
  route?: string;
};
type RecordData = {
  source: string;
  label: string;
  overrides: Partial<Fields>;
  links: Link[];
  hidden: Part[];
  updated_at?: string;
};
const art = (url: string) =>
  url ? "https://image.tmdb.org/t/p/w500" + url : "";
const parts = (film: boolean): [Part, string][] => [
  ["related", film ? "Related titles" : "Related games"],
  ["dlc", film ? "Seasons & extras" : "DLC"],
  ["editions", film ? "Cuts & editions" : "Editions"],
  ["series", "Series"],
];
export function sourceOf(e: Data) {
  return (
    (e.kind || "game") +
    ":" +
    (e.rawgId ||
      e.tmdb_id ||
      "manual:" +
        e.title.toLowerCase().trim().replace(/\s+/g, " ").slice(0, 225) +
        "-" +
        (e.release || "").slice(0, 4))
  );
}
const blank = (source: string, label: string): RecordData => ({
  source,
  label,
  overrides: {},
  links: [],
  hidden: [],
});
function apiFields(d: Data, film: boolean): Fields {
  const names = (arr?: Data[]) =>
    (arr || [])
      .map((x) => x?.name)
      .filter(Boolean)
      .join(", ");
  return {
    title: d.title || d.name || "",
    creator: film
      ? names(
          d.created_by ||
            d.credits?.crew?.filter((c: Data) => c.job === "Director"),
        )
      : names(d.developers),
    release:
      d.released || d.release_date || d.first_air_date || d.air_date || "",
    poster: film ? art(d.poster_path) : d.background_image || "",
    backdrop: film
      ? art(d.backdrop_path).replace("w500", "w1280")
      : d.background_image || "",
    genre: names(d.genres),
    platform: names(d.platforms?.map((x: Data) => x.platform)),
    synopsis: d.overview || d.description_raw || "",
    credits: names(d.credits?.cast?.slice(0, 6)),
  };
}
export function makeLink(d: Data, film: boolean, section: Part): Link {
  const { title, release, poster, synopsis } = apiFields(d, film);
  return {
    title,
    release,
    poster,
    synopsis: synopsis.slice(0, 1800),
    section,
    source:
      d.id && (!film || d.media_type)
        ? (film ? d.media_type : "game") + ":" + d.id
        : undefined,
  };
}
async function lookup(film: boolean, query: string, signal?: AbortSignal) {
  const {
    data: { session },
  } = await db.auth.getSession();
  if (!session) throw Error("Sign in again.");
  const r = await fetch((film ? "/api/tmdb?" : "/api/rawg?") + query, {
    headers: { Authorization: "Bearer " + session.access_token },
    signal,
  });
  if (!r.ok) throw Error("Catalogue unavailable. Try again later.");
  return r.json();
}
export function useTitle(e: Data) {
  const source: string = e.source || sourceOf(e),
    film = !!e.kind;
  const [record, set] = useState<RecordData>(),
    [error, err] = useState(""),
    [api, fill] = useState<Data>({}),
    [version, refresh] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    err("");
    set(undefined);
    db.from("sf_titles")
      .select("*")
      .eq("source", source)
      .abortSignal(c.signal)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!c.signal.aborted) {
          if (error) err("Could not load shared edits.");
          else set(data || blank(source, e.title));
        }
      });
    return () => c.abort();
  }, [source, version]);
  const a = apiFields(api, film);
  const fields: Fields = {
    title: e.title,
    poster: e.poster || a.poster,
    backdrop: e.backdrop || a.backdrop,
    creator: e.developer || a.creator,
    platform: e.platform || a.platform,
    genre: e.genre || e.genres || a.genre,
    release: e.release || a.release,
    credits: e.credits || a.credits,
    synopsis: e.synopsis || a.synopsis,
  };
  const auto: Link[] = film
    ? [
        ...(api.recommendations?.results || [])
          .filter((x: Data) => !x.adult)
          .map((d: Data) => makeLink(d, true, "related")),
        ...(api.seasons || []).map((d: Data) => makeLink(d, true, "dlc")),
      ]
    : [];
  return {
    record,
    error,
    fields,
    display: { ...fields, ...record?.overrides },
    auto,
    fill,
    retry: () => refresh((n) => n + 1),
    set,
    source,
    film,
  };
}
type Title = ReturnType<typeof useTitle>;
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      className="sheetV6"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-label={title}
    >
      <div className="sheetHead">
        <h2>{title}</h2>
        <button type="button" aria-label="Close" onClick={close}>
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function SearchTitles({
  film,
  onPick,
}: {
  film: boolean;
  onPick: (v: Link) => void;
}) {
  const [q, type] = useState(""),
    [hits, results] = useState<Link[]>([]),
    [status, msg] = useState("");
  const ctrl = useRef<AbortController | null>(null);
  useEffect(() => () => ctrl.current?.abort(), []);
  async function find() {
    if (!q.trim()) return;
    ctrl.current?.abort();
    const c = (ctrl.current = new AbortController());
    msg("Searching…");
    results([]);
    try {
      const d = await lookup(
        film,
        "search=" + encodeURIComponent(q.trim()),
        c.signal,
      );
      if (!c.signal.aborted) {
        results(d.results.map((x: Data) => makeLink(x, film, "related")));
        msg(d.results.length ? "" : "No results. Try a different title.");
      }
    } catch {
      if (!c.signal.aborted)
        msg("Search unavailable. You can still enter details manually.");
    }
  }
  return (
    <div className="deskSearch">
      <div>
        <input
          maxLength={200}
          placeholder={film ? "Search TMDB" : "Search RAWG"}
          aria-label="API search"
          value={q}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void find();
            }
          }}
          onChange={(e) => {
            ctrl.current?.abort();
            type(e.target.value);
            results([]);
            msg("");
          }}
        />
        <button type="button" onClick={find}>
          Search
        </button>
      </div>
      {status && <p role="status">{status}</p>}
      {!!hits.length && (
        <div className="hitList">
          {hits.map((x) => (
            <button
              type="button"
              key={x.source}
              onClick={() => {
                onPick(x);
                type("");
                results([]);
              }}
            >
              {x.poster && <img src={x.poster} alt="" />}
              {x.title} · {x.release.slice(0, 4)} {x.source?.split(":")[0]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
function Editor({
  record,
  fields,
  done,
  close,
}: {
  record: RecordData;
  fields: Fields;
  done: (r: RecordData) => void;
  close: () => void;
}) {
  const [draft, write] = useState(record),
    [busy, wait] = useState(false),
    [error, msg] = useState(""),
    film = !record.source.startsWith("game:");
  const [slot, pick] = useState<Part>("related");
  const choices = parts(film);
  function add(x?: Link) {
    write({
      ...draft,
      links: [
        ...draft.links,
        x
          ? { ...x, section: slot }
          : { section: slot, title: "", release: "", poster: "", synopsis: "" },
      ],
    });
  }
  async function save(reset = false) {
    if (busy) return;
    if (
      reset &&
      !confirm("Clear all shared corrections and custom links for this title?")
    )
      return;
    const overrides = Object.fromEntries(
      Object.entries(draft.overrides)
        .filter(([, v]) => v?.trim())
        .map(([k, v]) => [k, v.trim()]),
    );
    const next = {
      ...draft,
      overrides,
      updated_at: new Date().toISOString(),
      links: draft.links.map((x) => ({ ...x, title: x.title.trim() })),
    };
    if (!reset && next.links.some((l) => !l.title))
      return msg("Give every linked item a title.");
    wait(true);
    msg("");
    const q = reset
      ? db.from("sf_titles").delete()
      : record.updated_at
        ? db.from("sf_titles").update(next)
        : db.from("sf_titles").insert(next);
    const result = await (
      record.updated_at
        ? q.eq("source", record.source).eq("updated_at", record.updated_at)
        : q
    )
      .select()
      .single();
    wait(false);
    if (result.error)
      return msg(
        "Changes couldn’t be saved. Reopen the title to check for newer edits. " +
          result.error.message,
      );
    done(reset ? blank(record.source, record.label) : result.data);
  }
  const labels: Partial<Record<keyof Fields, string>> = {
    title: "Title",
    creator: film ? "Director / Creator" : "Developer",
    release: "Release date",
    genre: "Genres",
    ...(film ? { credits: "Cast" } : { platform: "Platforms" }),
    poster: "Poster URL",
    backdrop: "Backdrop URL",
    synopsis: "Synopsis",
  };
  return (
    <Modal
      title="Edit catalogue"
      close={() => {
        if (!busy) close();
      }}
    >
      <p>
        {record.label} · {record.source}
      </p>
      <p>
        Changes apply to every member’s title page. Leave a field blank to use
        the original value.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <fieldset disabled={busy}>
          <div className="fieldGrid">
            {(Object.keys(labels) as (keyof Fields)[]).map((k) => {
              const props = {
                value: draft.overrides[k] || "",
                placeholder: fields[k]?.startsWith("data:")
                  ? "Personal image"
                  : fields[k]?.slice(0, 300) || "Use original",
                onChange: (e: any) =>
                  write({
                    ...draft,
                    overrides: { ...draft.overrides, [k]: e.target.value },
                  }),
              };
              return (
                <label key={k}>
                  {labels[k]}
                  {k === "synopsis" ? (
                    <textarea {...props} rows={4} maxLength={12000} />
                  ) : (
                    <input
                      {...props}
                      {...(k === "poster" || k === "backdrop"
                        ? {
                            type: "url",
                            pattern: "https://.+",
                            title: "Use an HTTPS image URL",
                            maxLength: 2048,
                          }
                        : k === "release"
                          ? { type: "date" }
                          : { maxLength: 300 })}
                    />
                  )}
                </label>
              );
            })}
          </div>
          <h3>Linked titles</h3>
          <select
            aria-label="Link category"
            value={slot}
            onChange={(e) => pick(e.target.value as Part)}
          >
            {choices.map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <label className="checkV6">
            <input
              type="checkbox"
              checked={draft.hidden.includes(slot)}
              onChange={(e) =>
                write({
                  ...draft,
                  hidden: e.target.checked
                    ? [...draft.hidden, slot]
                    : draft.hidden.filter((x) => x !== slot),
                })
              }
            />
            Only show my links in this tab
          </label>
          <SearchTitles key={slot} film={film} onPick={add} />
          <button type="button" onClick={() => add()}>
            <Plus size={16} />
            Add manually
          </button>
          {draft.links.map((x, i) => (
            <div className="linkEdit" key={i}>
              <strong>
                {choices.find(([id]) => id === x.section)?.[1]} · {i + 1}
              </strong>
              <div className="fieldGrid">
                {(["title", "release", "poster", "synopsis"] as const).map(
                  (k) => (
                    <label key={k}>
                      {k === "poster" ? "Poster URL" : k}
                      <input
                        value={x[k]}
                        required={k === "title"}
                        type={
                          k === "poster"
                            ? "url"
                            : k === "release"
                              ? "date"
                              : "text"
                        }
                        pattern={k === "poster" ? "https://.+" : undefined}
                        maxLength={k === "title" ? 300 : 2048}
                        onChange={(e) =>
                          write({
                            ...draft,
                            links: draft.links.map((l, j) =>
                              i === j ? { ...l, [k]: e.target.value } : l,
                            ),
                          })
                        }
                      />
                    </label>
                  ),
                )}
              </div>
              <button
                type="button"
                onClick={() =>
                  write({
                    ...draft,
                    links: draft.links.filter((_, j) => i !== j),
                  })
                }
              >
                Remove link
              </button>
            </div>
          ))}
          <div className="deskSave">
            {error && <p role="alert">{error}</p>}
            <button className="hotV6">
              {busy ? "Saving…" : "Save for everyone"}
            </button>
            {record.updated_at && (
              <button type="button" onClick={() => save(true)}>
                Reset all edits
              </button>
            )}
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}
export function CatalogueAdmin() {
  const [film, change] = useState(false),
    [focus, open] = useState<Data>(),
    [msg, notice] = useState(""),
    [rows, set] = useState<
      Pick<RecordData, "source" | "overrides" | "label">[]
    >([]),
    [term, type] = useState("");
  const games = useRows("savefile_games", "updated_at", "id,data", founder),
    films = useRows(
      "screenfile_titles",
      "updated_at",
      "id,title,kind,tmdb_id,release,genres,poster,backdrop,synopsis,credits",
      founder,
    );
  useEffect(() => {
    db.from("sf_titles")
      .select("source,label,overrides")
      .order("updated_at", { ascending: false })
      .then(({ data, error }) =>
        error ? notice(error.message) : set(data || []),
      );
  }, [focus]);
  const list = (film ? films.rows : games.rows.map((x) => x.data)).filter((x) =>
    x.title.toLowerCase().includes(term.trim().toLowerCase()),
  );
  return (
    <div className="deskV6">
      <p>
        Correct shared title pages and organise expansions, editions and series.
        Member ratings and progress stay private.
      </p>
      <button aria-pressed={!film} onClick={() => change(false)}>
        Games
      </button>{" "}
      <button aria-pressed={film} onClick={() => change(true)}>
        ScreenFile
      </button>
      <SearchTitles key={String(film)} film={film} onPick={open} />
      <p role="status">{msg}</p>
      <h3>Shared edits</h3>
      {rows.length ? (
        rows.map((x) => (
          <button
            key={x.source}
            onClick={() => open({ source: x.source, title: x.label })}
          >
            {x.overrides.title || x.label}
          </button>
        ))
      ) : (
        <p>No shared edits yet.</p>
      )}
      <h3>My library</h3>
      <input
        placeholder="Filter my titles"
        aria-label="Filter my titles"
        value={term}
        onChange={(e) => type(e.target.value)}
      />
      <div className="hitList">
        {list.map((x) => (
          <button key={x.id} onClick={() => open(x)}>
            {x.title} {x.release?.slice(0, 4)}
          </button>
        ))}
      </div>
      {focus && (
        <OpenEditor
          e={focus}
          close={() => open(undefined)}
          done={() => {
            notice("Saved for all members.");
            open(undefined);
          }}
        />
      )}
    </div>
  );
}
function OpenEditor({
  e,
  close,
  done,
}: {
  e: Data;
  close: () => void;
  done: () => void;
}) {
  const source = e.source || sourceOf(e),
    [kind, id] = source.split(":"),
    film = kind !== "game";
  const t = useTitle({
    ...e,
    kind: film ? kind : undefined,
    [film ? "tmdb_id" : "rawgId"]: Number(id) || undefined,
    source,
  });
  const [loaded, finish] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    if (!Number(id)) finish(true);
    else
      lookup(film, "type=" + kind + "&id=" + id, c.signal)
        .then(t.fill)
        .catch(() => {})
        .finally(() => finish(true));
    return () => c.abort();
  }, [source]);
  return t.record && loaded ? (
    <Editor record={t.record} fields={t.fields} done={done} close={close} />
  ) : (
    <Modal title="Catalogue" close={close}>
      {t.error || "Opening title…"}
    </Modal>
  );
}
export function EditShared({ t }: { t: Title }) {
  const [visible, show] = useState(false),
    [saved, notice] = useState(false);
  return t.record ? (
    <>
      <button
        onClick={() => {
          show(true);
          notice(false);
        }}
      >
        Edit catalogue
      </button>
      {saved && <small>Saved for everyone</small>}
      {visible && (
        <Editor
          record={t.record}
          fields={t.fields}
          close={() => show(false)}
          done={(data) => {
            t.set(data);
            show(false);
            notice(true);
          }}
        />
      )}
    </>
  ) : null;
}
export function Connections({
  t,
  others,
  uid,
}: {
  t: Title;
  others: Data[];
  uid: string;
}) {
  const [part, choose] = useState<Part>("related"),
    [all, expand] = useState(false),
    [preview, view] = useState<Link>(),
    [api, set] = useState<Link[]>([]),
    [pending, wait] = useState(false),
    [error, msg] = useState("");
  const rawg = t.source.startsWith("game:")
    ? Number(t.source.split(":")[1])
    : 0;
  const hidden = t.record?.hidden.includes(part);
  useEffect(() => {
    const c = new AbortController();
    set([]);
    msg("");
    wait(false);
    if (!hidden && rawg && ["dlc", "series"].includes(part)) {
      wait(true);
      lookup(false, "id=" + rawg + "&relation=" + part, c.signal)
        .then((d) => {
          if (!c.signal.aborted)
            set(d.results.map((x: Data) => makeLink(x, false, part)));
        })
        .catch(() => {
          if (!c.signal.aborted) msg("RAWG links are unavailable right now.");
        })
        .finally(() => {
          if (!c.signal.aborted) wait(false);
        });
    }
    return () => c.abort();
  }, [part, rawg, hidden]);
  const genres = (s: string) =>
    s
      ?.split(/[,·]/)
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean) || [];
  const fallback = others
    .filter((x) =>
      genres(x.genre || x.genres).some((g) =>
        genres(t.display.genre).includes(g),
      ),
    )
    .map((x) => ({
      title: x.title,
      release: x.release,
      poster: x.poster,
      synopsis: x.synopsis,
      source: sourceOf(x),
      section: "related" as const,
    }));
  const merge = (p: Part) => {
    const seen = new Set<string>();
    return [
      ...(t.record?.links || []),
      ...(t.record?.hidden.includes(p) ? [] : [...t.auto, ...api, ...fallback]),
    ].filter((x) => {
      if (x.section !== p || !x.title) return false;
      const key = x.title.toLowerCase().trim() + (x.release || "").slice(0, 4);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };
  const links = merge(part),
    choices = parts(t.film);
  const row = (x: Link) =>
    others.find((o) => x.source && sourceOf(o) === x.source);
  return (
    <>
      <section className="linksV6">
        <h2>{t.film ? "Beyond the credits" : "Explore the game"}</h2>
        <div className="tabLine">
          <nav aria-label="Linked titles">
            {choices.map(([k, v]) => (
              <button
                key={k}
                onClick={() => {
                  choose(k);
                  expand(false);
                }}
                aria-pressed={part === k}
              >
                {k === "related" ? (
                  <Combine size={16} />
                ) : k === "dlc" ? (
                  <Boxes size={16} />
                ) : k === "series" ? (
                  <LibraryBig size={16} />
                ) : (
                  <Layers size={16} />
                )}
                {v}
              </button>
            ))}
          </nav>
          {links.length > 6 && (
            <button onClick={() => expand(!all)}>
              {all ? "Less" : "View all"} <ChevronRight size={15} />
            </button>
          )}
        </div>
        <div className="postersV6">
          {links.slice(0, all ? 1000 : 6).map((x, i) => (
            <button
              key={i}
              onPointerMove={tilt}
              onPointerLeave={resetTilt}
              aria-label={x.title}
              title={x.title}
              onClick={() => view(x)}
            >
              <span className="linkCover">
                {x.poster ? (
                  <img alt={x.title} loading="lazy" src={x.poster} />
                ) : (
                  <b>{x.title}</b>
                )}
              </span>
              <span className="linkCaption">{x.title}</span>
            </button>
          ))}
        </div>
        {error && <p>{error}</p>}
        {!links.length && !error && (
          <p>
            {pending
              ? "Checking RAWG…"
              : "No " +
                choices.find(([k]) => k === part)?.[1].toLowerCase() +
                " linked yet."}
          </p>
        )}
        {preview && (
          <Modal title={preview.title} close={() => view(undefined)}>
            <div className="linkedInfo">
              {preview.poster && <img src={preview.poster} alt="" />}
              <div>
                <b>{preview.release}</b>
                <p>{preview.synopsis}</p>
                {row(preview) ? (
                  <a
                    className="hotV6"
                    href={
                      "#" +
                      (t.film ? "screenfile" : "games") +
                      "/" +
                      row(preview)?.id
                    }
                  >
                    Open in collection ↗
                  </a>
                ) : (
                  <a
                    className="hotV6"
                    href={
                      "#" +
                      (t.film ? "screenfile" : "games") +
                      "?find=" +
                      encodeURIComponent(preview.title)
                    }
                  >
                    Find on {t.film ? "TMDB" : "RAWG"} ↗
                  </a>
                )}
              </div>
            </div>
          </Modal>
        )}
      </section>
      <Reviews
        uid={uid}
        source={t.source}
        title={t.display.title}
        editions={merge("editions").map((x) => x.title)}
      />
    </>
  );
}
function Reviews({
  source,
  uid,
  title,
  editions,
}: {
  source: string;
  uid: string;
  title: string;
  editions: string[];
}) {
  const [rows, list] = useState<Data[]>([]),
    [n, reload] = useState(0),
    [draft, edit] = useState<Data>(),
    [error, msg] = useState(""),
    [busy, wait] = useState(false),
    [order, sort] = useState("Latest"),
    [filter, select] = useState(""),
    [all, more] = useState(false);
  useEffect(() => {
    let keep = true;
    db.from("sf_title_reviews")
      .select("*")
      .eq("source", source)
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (keep) {
          list(data || []);
          msg(error?.message || "");
        }
      });
    return () => {
      keep = false;
    };
  }, [source, n]);
  const mine = rows.find((x) => x.author === uid);
  const options = Array.from(
    new Set(
      [title, ...editions, ...rows.map((x) => x.edition)].filter(Boolean),
    ),
  );
  async function save(id?: string) {
    if (busy || (id && !confirm("Delete this review?"))) return;
    wait(true);
    const table = db.from("sf_title_reviews");
    const d = draft && {
      body: draft.body.trim(),
      rating: draft.rating,
      edition: draft.edition,
    };
    const result = await (
      id
        ? table.delete().eq("id", id)
        : mine
          ? table.update(d!).eq("id", mine.id)
          : table.insert({ ...d, source })
    )
      .select("id")
      .single();
    wait(false);
    if (result.error) return msg(result.error.message);
    edit(undefined);
    select("");
    reload(n + 1);
  }
  const visible = rows.filter((x) => !filter || x.edition === filter);
  if (order === "Highest") visible.sort((a, b) => b.rating - a.rating);
  return (
    <section className="reviewsV6">
      <div className="hubLabel">
        <h2>
          Reviews <small>{rows.length}</small>
        </h2>
        <button
          onClick={() =>
            edit(mine || { body: "", rating: 5, edition: title.slice(0, 300) })
          }
        >
          <Pencil size={14} />
          {mine ? "Edit review" : "Write a review"}
        </button>
      </div>
      <div className="reviewBar">
        <select
          aria-label="Order reviews"
          value={order}
          onChange={(e) => sort(e.target.value)}
        >
          <option>Latest</option>
          <option>Highest</option>
        </select>
        <select
          aria-label="Filter by edition"
          value={filter}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">All editions</option>
          {options.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      {draft && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <p>Invited members will see your review, name and profile picture.</p>
          <div className="reviewBar">
            <select
              aria-label="Review rating"
              value={draft.rating}
              onChange={(e) => edit({ ...draft, rating: +e.target.value })}
            >
              {[5, 4, 3, 2, 1].map((v) => (
                <option key={v} value={v}>
                  {"★".repeat(v)}
                </option>
              ))}
            </select>
            <select
              aria-label="Review edition"
              value={draft.edition}
              onChange={(e) => edit({ ...draft, edition: e.target.value })}
            >
              {options.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          <textarea
            placeholder="What did you think?"
            required
            maxLength={3000}
            rows={4}
            value={draft.body}
            onChange={(e) => edit({ ...draft, body: e.target.value })}
          />
          <button className="hotV6" disabled={busy || !draft.body.trim()}>
            Save review
          </button>{" "}
          <button type="button" onClick={() => edit(undefined)}>
            Cancel
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      {!visible.length && !error && !draft && <p>No reviews yet.</p>}
      {visible.slice(0, all ? 1000 : 4).map((x) => (
        <article key={x.id}>
          {x.avatar ? <img src={x.avatar} alt="" /> : <b>{x.byline[0]}</b>}
          <div>
            <strong>{x.byline}</strong> reviewed {x.edition}{" "}
            <time>{new Date(x.created_at).toLocaleDateString()}</time>
            <div className="starsV6">
              {"★".repeat(x.rating)}
              {"☆".repeat(5 - x.rating)}
            </div>
            <p>{x.body}</p>
            {[x.author, founder].includes(uid) && (
              <button disabled={busy} onClick={() => save(x.id)}>
                Delete review
              </button>
            )}
          </div>
        </article>
      ))}
      {visible.length > 4 && (
        <button onClick={() => more(!all)}>
          {all ? "Show less" : "View all"}
        </button>
      )}
    </section>
  );
}
