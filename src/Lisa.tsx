import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  RotateCcw,
  X,
  Sparkles,
  Gamepad2,
  Clapperboard,
  ChartNoAxesColumn,
} from "lucide-react";
import { answer, summarize } from "./lisaCommands.mjs";
import { supabase } from "./supabase";
import "./lisa.css";

type Row = { id: string; title: string; kind: string; status: string };
type Message = {
  suggestions?: string[];
  time?: string;
  mine?: boolean;
  text: string;
  link?: string;
};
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
  const memory = useRef({ turn: 0, topic: "" });
  const [typing, respond] = useState(false);
  const suggestions = messages.at(-1)?.suggestions?.length
    ? messages.at(-1)!.suggestions!
    : ["My stats", "Pick a game", "Pick a movie"];
  useEffect(() => {
    const viewport = window.visualViewport;
    const panel = document.getElementById("lisaPanel");
    if (!open || !viewport || !panel) return;
    function fit() {
      if (!viewport || !panel) return;
      const offset = Math.max(
        0,
        window.innerHeight - viewport.height - viewport.offsetTop,
      );
      panel.style.maxHeight = Math.max(180, viewport.height - 56) + "px";
      panel.style.transform = "translateY(-" + offset + "px)";
      if (log.current) log.current.scrollTop = log.current.scrollHeight;
    }
    fit();
    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    return () => {
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
    };
  }, [open]);
  function close() {
    expand(false);
    trigger.current?.focus();
  }
  useEffect(() => {
    if (open) {
      if (window.matchMedia("(pointer:fine)").matches) field.current?.focus();
      const escape = (e: KeyboardEvent) => {
        if (e.key === "Escape") close();
      };
      window.addEventListener("keydown", escape);
      return () => window.removeEventListener("keydown", escape);
    }
  }, [open]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [open, messages, busy, typing]);
  async function send(value: string) {
    const text = value.trim();
    if (!text || busy || typing) return;
    type("");
    field.current?.focus();
    const add = (m: Message) =>
      set((prev) => [
        ...prev.slice(-59),
        {
          ...m,
          time: new Date().toLocaleTimeString([], {
            hour: "numeric",
            minute: "2-digit",
          }),
        },
      ]);
    add({ mine: true, text });
    const a = answer(text, admin, name, memory.current);
    memory.current = { topic: a.topic || "", turn: memory.current.turn + 1 };
    if (a.route) {
      add({ text: "Opened " + label(a.route) + "." });
      location.hash = a.route;
      close();
      return;
    }
    if (a.text) {
      respond(true);
      await new Promise((resolve) =>
        setTimeout(resolve, Math.min(550, 180 + a.text!.length * 3)),
      );
      respond(false);
      add({ text: a.text, link: a.link, suggestions: a.suggestions });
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
    <div className="lisaDock" data-expanded={open}>
      {open && (
        <section id="lisaPanel" aria-label="Chat with Lisa">
          <div className="lisaRow">
            <span className="lisaFace">
              <img src="/faces/32.jpg" alt="" />
            </span>
            <div className="lisaIdentity">
              <strong>Lisa</strong>
              <small>SaveFile assistant</small>
            </div>
            <button
              title="Clear chat"
              aria-label="Clear chat"
              disabled={typing || busy}
              onClick={() => {
                set([]);
                last.current = null;
                memory.current = { turn: 0, topic: "" };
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
            <div className="lisaIntro">
              <img src="/faces/32.jpg" alt="" />
              <strong>Hey {name.split(" ")[0]} 👋</strong>
              <span>I’m Lisa. What’s on your mind?</span>
            </div>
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
                <time>{m.time}</time>
              </p>
            ))}
            {(typing || busy) && (
              <span className="lisaTyping" role="status">
                <i />
                <i />
                <i />
                <span className="lisaSr">
                  {busy ? "Checking your collection" : "Lisa is typing"}
                </span>
              </span>
            )}
          </div>
          <div className="lisaRow">
            {suggestions.map((q) => (
              <button key={q} disabled={typing || busy} onClick={() => send(q)}>
                {q === "Pick a game" ? (
                  <Gamepad2 />
                ) : q === "Pick a movie" ? (
                  <Clapperboard />
                ) : q === "My stats" ? (
                  <ChartNoAxesColumn />
                ) : null}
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
            <button
              aria-label="Send message"
              disabled={typing || busy || !input.trim()}
            >
              <ArrowUp />
            </button>
          </form>
        </section>
      )}
      <button
        className="lisaTrigger"
        ref={trigger}
        aria-label="Chat with Lisa"
        aria-expanded={open}
        aria-controls={open ? "lisaPanel" : undefined}
        onClick={() => (open ? close() : expand(true))}
      >
        <img src="/faces/32.jpg" alt="" /> Lisa <Sparkles />
      </button>
    </div>
  );
}
