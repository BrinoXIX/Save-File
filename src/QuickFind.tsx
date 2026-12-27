import { useEffect, useState, useRef } from "react";
import { Search, X, ArrowUpRight } from "lucide-react";
import { useRows } from "./Archive";
export default function QuickFind({
  uid,
  close,
  initial = "",
}: {
  uid: string;
  initial?: string;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    [q, set] = useState(initial);
  const songs = useRows(
    "sf_tracks",
    "created_at",
    "user_id,track,title,artist,art",
    uid,
  );
  const games = useRows(
      "savefile_games",
      "updated_at",
      "id,user_id,title:data->>title,poster:data->>poster",
      uid,
    ),
    films = useRows(
      "screenfile_titles",
      "updated_at",
      "id,user_id,title,poster,kind",
      uid,
    );
  useEffect(() => {
    const target = document.activeElement;
    ref.current?.showModal();
    return () => {
      if (target instanceof HTMLElement) target.focus();
    };
  }, []);
  const results = [
    ...games.rows,
    ...films.rows,
    ...songs.rows.map((x) => ({
      ...x,
      user_id: x.user_id,
      id: x.track,
      kind: "music",
      poster: x.art,
      title: x.title + " · " + x.artist,
    })),
  ]
    .filter(
      (x) =>
        x.user_id === uid &&
        x.title?.toLowerCase().includes(q.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(b.title.toLowerCase().startsWith(q.trim().toLowerCase())) -
        Number(a.title.toLowerCase().startsWith(q.trim().toLowerCase())),
    )
    .slice(0, 50);
  return (
    <dialog
      ref={ref}
      className="quickFind"
      aria-label="Search all collections"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <header>
          <Search />
          <input
            autoFocus
            type="search"
            placeholder="Search your games, films and music"
            aria-label="Search your libraries"
            value={q}
            onChange={(e) => set(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing)
                ref.current?.querySelector("a")?.click();
            }}
          />
          <button aria-label="Close search" onClick={close}>
            <X />
          </button>
        </header>
        {games.error || films.error || songs.error ? (
          <p role="alert">{games.error || films.error || songs.error}</p>
        ) : games.loading || films.loading || songs.loading ? (
          <p>Checking your collections…</p>
        ) : !results.length ? (
          <p>No matches in your libraries.</p>
        ) : (
          results.map((x) => (
            <a
              key={(x.kind || "game") + x.id}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                location.hash = e.currentTarget.hash;
                close();
              }}
              href={
                x.kind === "music"
                  ? "#music?track=" + encodeURIComponent(x.id)
                  : "#" + (x.kind ? "screenfile" : "games") + "/" + x.id
              }
            >
              <img
                src={x.poster || "/savefile-mark.svg"}
                loading="lazy"
                alt=""
              />
              <span>
                {x.title}
                <small>
                  {x.kind === "music"
                    ? "Music"
                    : x.kind === "tv"
                      ? "Series"
                      : x.kind
                        ? "Movie"
                        : "Game"}
                </small>
              </span>
              <ArrowUpRight />
            </a>
          ))
        )}
      </div>
    </dialog>
  );
}
