import { useEffect, useState, useRef } from "react";
import { Search, X, ArrowUpRight, Gamepad2, Film } from "lucide-react";
import { useCollection, typeName, refFor, Cover } from "./Lists";
import type { pages as navPages } from "./Dock";
export default function QuickFind({
  pages,
  uid,
  close,
  admin,
}: {
  pages: typeof navPages;
  uid: string;
  close: () => void;
  admin: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [q, set] = useState(""),
    [selected, pick] = useState(0),
    [filter, choose] = useState("All");
  const { all, error, busy } = useCollection(uid);
  useEffect(() => {
    const target = document.activeElement;
    ref.current?.showModal();
    return () => {
      if (target instanceof HTMLElement) target.focus();
    };
  }, []);
  const term = q.trim().toLowerCase();
  const results = all
    .filter(
      (x) =>
        (filter === "All" || typeName(x) === filter) &&
        [x.title, x.genre, x.release].join(" ").toLowerCase().includes(term),
    )
    .sort(
      (a, b) =>
        Number(b.title.toLowerCase().startsWith(term)) -
        Number(a.title.toLowerCase().startsWith(term)),
    )
    .slice(0, 50);
  const links =
    filter === "All"
      ? pages
          .filter(
            ([id, label]) =>
              (admin || id !== "admin") && label.toLowerCase().includes(term),
          )
          .slice(0, term ? 8 : 4)
      : [];
  const rows = [
    ...links.map(([id, label, Icon]) => ({
      href: "#" + id,
      label,
      icon: <Icon />,
      sub: "Go to page",
    })),
    ...results.map((x) => ({
      href: "#" + refFor(x),
      label: x.title,
      icon: <Cover item={x} />,
      sub: typeName(x) + " · " + (x.release?.slice(0, 4) || "In library"),
    })),
    ...(term
      ? [
          {
            href: "#games?find=" + encodeURIComponent(q),
            label: "Search RAWG for “" + q + "”",
            icon: <Gamepad2 />,
            sub: "Add game",
          },
          {
            href: "#screenfile?find=" + encodeURIComponent(q),
            label: "Search TMDB for “" + q + "”",
            icon: <Film />,
            sub: "Add movie or series",
          },
        ]
      : []),
  ];
  const index = Math.min(selected, rows.length - 1);
  return (
    <dialog
      ref={ref}
      className="find19"
      aria-label="Search libraries and pages"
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
            aria-label="Search your libraries"
            placeholder="Search titles, genres, years or pages"
            value={q}
            onChange={(e) => {
              set(e.target.value);
              pick(0);
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || !rows.length) return;
              if (e.key === "Enter") {
                e.preventDefault();
                ref.current?.querySelectorAll("a")[index]?.click();
              }
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                const n =
                  (index + (e.key === "ArrowDown" ? 1 : -1) + rows.length) %
                  rows.length;
                pick(n);
                ref.current
                  ?.querySelectorAll("a")
                  [n]?.scrollIntoView({ block: "nearest" });
              }
            }}
          />
          <button aria-label="Close search" onClick={close}>
            <X />
          </button>
        </header>
        <div className="tabs19">
          {["All", "Game", "Movie", "Series"].map((k) => (
            <button
              key={k}
              aria-pressed={filter === k}
              onClick={() => {
                choose(k);
                pick(0);
              }}
            >
              {k}
            </button>
          ))}
        </div>
        <section key={filter + term}>
          {(error || busy || !rows.length) && (
            <p>
              {error || (busy ? "Searching…" : "No matches in this library.")}
            </p>
          )}
          {rows.map(({ href, label, icon, sub }, i) => (
            <a key={href} data-focus={index === i} onClick={close} href={href}>
              {icon}
              <span>
                {label}
                <small>{sub}</small>
              </span>
              <ArrowUpRight />
            </a>
          ))}
        </section>
        <footer>↑ ↓ Navigate　 Enter Open　 Esc Close</footer>
      </div>
    </dialog>
  );
}
