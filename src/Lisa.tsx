import { useEffect, useRef, useState } from "react";
import { MessageCircle, ArrowUp, RotateCcw, X } from "lucide-react";
import { answer, summarize } from "./lisaCommands.mjs";
import { supabase } from "./supabase";
import "./lisa.css";

type Row = { id: string; title: string; kind: string; status: string };
type Message = { mine?: boolean; text: string; link?: string };
const labels: Record<string, string> = {
  screenfile: "ScreenFile",
  blogs: "Journal",
  inbox: "Notifications",
};
const label = (s: string) =>
  labels[s] || s.charAt(0).toUpperCase() + s.slice(1);
async function library(uid: string, kind: string) {
  if (!supabase) throw Error();
  const result: Row[] = [];
  for (let i = 0; ; i += 500) {
    const games = kind === "games";
    const { data, error } = await supabase
      .from(games ? "savefile_games" : "screenfile_titles")
      .select(
        games
          ? "id,title:data->>title,status:data->>status"
          : "id,title,status",
      )
      .eq("user_id", uid)
      .order("id")
      .range(i, i + 499);
    if (error || !data) throw Error();
    for (const item of data) if (item.title) result.push({ ...item, kind });
    if (data.length < 500) return result;
  }
}

export default function Lisa({
  admin,
  uid,
  name,
}: {
  admin: boolean;
  uid: string;
  name: string;
}) {
  const [open, expand] = useState(false),
    [messages, set] = useState<Message[]>([]),
    [input, type] = useState(""),
    [busy, wait] = useState(false);
  const field = useRef<HTMLInputElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    log = useRef<HTMLDivElement>(null),
    last = useRef<Row | null>(null);
  function close() {
    expand(false);
    trigger.current?.focus();
  }
  useEffect(() => {
    if (open) {
      field.current?.focus();
      const escape = (e: KeyboardEvent) => {
        if (e.key === "Escape") close();
      };
      window.addEventListener("keydown", escape);
      return () => window.removeEventListener("keydown", escape);
    }
  }, [open]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [open, messages, busy]);
  async function send(value: string) {
    const text = value.trim();
    if (!text || busy) return;
    type("");
    field.current?.focus();
    const add = (m: Message) => set((prev) => [...prev.slice(-59), m]);
    add({ mine: true, text });
    const a = answer(text, admin, name);
    if (a.route) {
      add({ text: "Opened " + label(a.route) + "." });
      location.hash = a.route;
      close();
      return;
    }
    if (a.text) {
      add({ text: a.text, link: a.link });
      return;
    }
    wait(true);
    try {
      if (a.pick) {
        const kind =
          a.pick === "again" ? last.current?.kind || "games" : a.pick;
        const rows = await library(uid, kind);
        const choices = rows.filter(
          (r) => r.status !== "completed" && r.status !== "wishlist",
        );
        const pool = choices.length
          ? choices
          : rows.filter((r) => r.status !== "wishlist");
        if (!pool.length) {
          add({
            text:
              "I couldn’t find a saved title to pick. Add one in " +
              label(kind) +
              " first.",
            link: kind,
          });
          return;
        }
        const available =
          pool.length > 1
            ? pool.filter((r) => r.id !== last.current?.id)
            : pool;
        const r = available[Math.floor(Math.random() * available.length)];
        last.current = r;
        add({
          text:
            (r.status === "completed"
              ? "Worth revisiting"
              : r.status === "playing" || r.status === "watching"
                ? "Pick up where you left off"
                : "My pick") +
            " — " +
            r.title +
            ".",
          link: kind === "games" ? "games/" + encodeURIComponent(r.id) : kind,
        });
      } else {
        const rows = (
          await Promise.all(["games", "screenfile"].map((k) => library(uid, k)))
        ).flat();
        if (a.stats) add({ text: summarize(rows) });
        else if (a.query) {
          const matches = rows.filter((r) =>
            r.title.toLowerCase().includes(a.query!),
          );
          add({
            text: matches.length
              ? matches
                  .slice(0, 8)
                  .map(
                    (r) => r.title + " · " + label(r.kind) + " · " + r.status,
                  )
                  .join("\n") +
                (matches.length > 8
                  ? "\nAnd " + (matches.length - 8) + " more."
                  : "")
              : "No matches in your collection. Try a shorter title.",
            link: matches[0]?.kind,
          });
        }
      }
    } catch {
      add({
        text: "I couldn’t read your collection. Check your connection and try again.",
      });
    } finally {
      wait(false);
    }
  }
  return (
    <div className="lisaDock">
      {open && (
        <section id="lisaPanel" aria-label="Chat with Lisa">
          <div className="lisaRow">
            <strong>Lisa</strong>
            <button
              title="Clear chat"
              aria-label="Clear chat"
              disabled={busy}
              onClick={() => {
                set([]);
                last.current = null;
                type("");
                field.current?.focus();
              }}
            >
              <RotateCcw />
            </button>
            <button aria-label="Close chat" onClick={close}>
              <X />
            </button>
          </div>
          <div
            role="log"
            aria-label="Conversation"
            className="lisaLog"
            ref={log}
          >
            <p>
              Hi {name}! I’m Lisa. I can find a saved title, show your stats or
              open a section for you.
            </p>
            {messages.map((m, i) => (
              <p key={i} className={m.mine ? "mine" : ""}>
                <span className="lisaSr">{m.mine ? "You" : "Lisa"} — </span>
                {m.text}
                {m.link && (
                  <a href={"#" + m.link} onClick={close}>
                    {m.link.startsWith("games/")
                      ? "View game"
                      : "Open " + label(m.link)}{" "}
                    ↗
                  </a>
                )}
              </p>
            ))}
            {busy && <small>Checking your collection…</small>}
          </div>
          <div className="lisaRow">
            {["My stats", "Pick a game", "Pick a movie"].map((q) => (
              <button key={q} disabled={busy} onClick={() => send(q)}>
                {q}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
          >
            <input
              ref={field}
              aria-label="Message Lisa"
              placeholder="Message Lisa…"
              value={input}
              maxLength={300}
              autoComplete="off"
              onChange={(e) => type(e.target.value)}
            />
            <button aria-label="Send message" disabled={busy || !input.trim()}>
              <ArrowUp />
            </button>
          </form>
        </section>
      )}
      <button
        className="lisaTrigger"
        ref={trigger}
        aria-expanded={open}
        aria-controls={open ? "lisaPanel" : undefined}
        onClick={() => (open ? close() : expand(true))}
      >
        <MessageCircle />
        Lisa
      </button>
    </div>
  );
}
