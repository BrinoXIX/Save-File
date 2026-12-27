import { useEffect, useRef, useState, type CSSProperties } from "react";
import { X, Send, Trash2 } from "lucide-react";
import { intents } from "./guide.mjs";
import { supabase } from "./supabase";
const team = [
  [
    "Rae",
    "Fast, direct",
    "What are we tackling first?",
    "On it.",
    "concise, witty and decisive",
  ],
  [
    "Mira",
    "Warm, curious",
    "Hey, what’s on your mind?",
    "I’ve got you.",
    "empathetic and curious",
  ],
  [
    "Lux",
    "Playful, bold",
    "What’s the vibe today?",
    "Say less.",
    "playful, lively and casual",
  ],
];
function Face({ i }: { i: number }) {
  return (
    <span
      className="faceV"
      style={{ "--pos": i * 50 + "%" } as CSSProperties}
    />
  );
}
type Line = { text: string; me?: boolean; link?: string; label?: string };
export function Guide({
  uid,
  admin,
  route,
  light,
  theme,
  search,
}: {
  uid: string;
  admin: boolean;
  route: string;
  light: boolean;
  theme: () => void;
  search: (q: string) => void;
}) {
  const key = "guide-v5-" + uid;
  const [i, select] = useState(
      () =>
        Math.min(2, Math.max(0, Number(localStorage.getItem(key)) || 0)) | 0,
    ),
    [open, toggle] = useState(false),
    [log, lines] = useState<Line[]>([]),
    [text, write] = useState(""),
    [busy, set] = useState(false),
    [ai, available] = useState(false);
  const end = useRef<HTMLDivElement>(null),
    pending = useRef(0),
    session = useRef<any>(null);
  const [name, mood, hi, ok, voice] = team[i];
  useEffect(() => {
    const lm = (window as any).LanguageModel;
    if (lm?.availability)
      lm.availability()
        .then((x: string) => available(x === "available"))
        .catch(() => {});
    return () => {
      pending.current++;
      session.current?.destroy();
      session.current = null;
    };
  }, [i]);
  useEffect(() => {
    toggle(false);
  }, [route]);
  useEffect(() => {
    end.current?.scrollTo(0, end.current.scrollHeight);
  }, [log, open, busy]);
  const go = (url: string) => {
    toggle(false);
    location.hash = url;
  };
  async function send(raw: string) {
    const q = raw.trim();
    if (!q || busy) return;
    const id = ++pending.current;
    write("");
    lines((l) => [...l.slice(-28), { me: true, text: q }]);
    set(true);
    function say(text: string, link?: string, label?: string) {
      if (id === pending.current) {
        lines((l) => [...l, { text, link, label }]);
        set(false);
      }
    }
    const s = q.toLowerCase().replace(/[.!?]+$/, "");
    const find = q.match(/^(?:find|search(?: for)?|look up) (.+)/i);
    if (
      find &&
      !/^(friends|people|games|movies)$/.test(find[1].toLowerCase())
    ) {
      say(ok + " Searching your collections.");
      toggle(false);
      search(find[1]);
      return;
    }
    if (/\b(light|dark) (theme|mode)|switch theme|toggle theme/.test(s)) {
      if (!/light|dark/.test(s) || s.includes("light") !== light) theme();
      return say(ok + " Theme set.");
    }
    if (
      /\b(pick|choose|surprise|suggest|something else|another one)\b/.test(s) &&
      !/discover/.test(s)
    ) {
      const last = log.filter((l) => l.link).at(-1)?.link;
      const film =
        /movie|film|show|watch/.test(s) ||
        (!/game|play/.test(s) && last?.startsWith("screenfile"));
      const { data, error } = await supabase!
        .from(film ? "screenfile_titles" : "savefile_games")
        .select(film ? "id,title" : "id,title:data->>title")
        .eq("user_id", uid);
      const choices = ((data as any[]) || []).filter(
        (x) => !last?.endsWith(x.id) || data?.length === 1,
      );
      const choice = choices[Math.floor(Math.random() * choices.length)];
      if (error) return say("I couldn’t open your library. Try again?");
      return choice
        ? say(
            "My vote is " + choice.title + ". Want another one?",
            (film ? "screenfile/" : "games/") + choice.id,
            "Open details",
          )
        : say(
            "That shelf is empty. Let’s explore.",
            film ? "screenfile/discover" : "discover",
            "Discover",
          );
    }
    if (/^(hi|hello|hey|yo|sup|hiya)( |$)/.test(s) && s.split(" ").length < 3)
      return say(hi + " I can pick a movie or find a game.");
    if (/thank|cheers/.test(s))
      return say(["Always.", "Anytime! Enjoy it.", "You got it ✨"][i]);
    if (/how are you|how.s it going/.test(s))
      return say(
        [
          "Ready to roll. You?",
          "I’m here with you. How’s your day going?",
          "Thriving in this tab. How about you?",
        ][i],
      );
    if (/^(help|what can you do)/.test(s))
      return say(
        "Try “open my movies”, “pick a game”, “find Dune”, “my ID card” or “dark mode”.",
      );
    if (/\b(invite|invitations)\b/.test(s) && admin)
      return say(
        "Open Invitations in Admin. Approve an email and send your friend the join link.",
        "admin/invitations",
        "Manage invitations",
      );
    if (/\b(delete|remove|publish|send|upload|pay|revoke)\b/.test(s))
      return say(
        "You’ll need to do that yourself. I can open the page for you.",
      );
    const [match] = intents(q, admin);
    if (
      match &&
      (match.score > 1.1 ||
        (match.score > 0.19 &&
          /\b(open|take|show|go|visit|navigate)\b/.test(s))) &&
      !/\b(no|don.t|not|never)\b/.test(s)
    ) {
      say(ok + " Opening " + match.title + ".");
      return go(match.key);
    }
    if (ai)
      try {
        if (!session.current) {
          const model = await (window as any).LanguageModel.create({
            initialPrompts: [
              {
                role: "system",
                content:
                  "You are " +
                  name +
                  ", a " +
                  voice +
                  " adult woman AI assistant in SaveFile. Reply in 1-3 short conversational sentences. You cannot access account data or perform actions yourself. For navigation tell them to type open followed by a section name.",
              },
            ],
          });
          if (id !== pending.current) {
            model.destroy();
            return;
          }
          session.current = model;
        }
        const response = await session.current.prompt(q);
        return say(response);
      } catch {
        available(false);
      }
    if (/bored|tired|long day|stressed/.test(s))
      return say(
        "Want a low-effort night? We can put it to a vote with friends.",
        "tonight",
        "Plan tonight",
      );
    if (match && match.score > 0.14)
      return say(
        "Do you mean " + match.title + "?",
        match.key,
        "Open " + match.title,
      );
    say("I didn’t catch that. Try “pick a movie” or “open games”.");
  }
  function reset(n: number) {
    pending.current++;
    session.current?.destroy();
    session.current = null;
    lines([]);
    set(false);
    write("");
    select(n);
    localStorage.setItem(key, String(n));
  }
  if (route.startsWith("#passport/")) return null;
  return (
    <div
      className="pilot"
      onKeyDown={(e) => {
        if (e.key === "Escape") toggle(false);
      }}
    >
      {open ? (
        <section aria-label="Personal assistant">
          <header>
            <Face i={i} />
            <div>
              <b>{name}</b>
              <small>
                {ai ? "On-device AI" : "Local commands"} · {mood}
              </small>
            </div>
            <button aria-label="Clear chat" onClick={() => reset(i)}>
              <Trash2 />
            </button>
            <button aria-label="Close assistant" onClick={() => toggle(false)}>
              <X />
            </button>
          </header>
          <div className="squad">
            {team.map(([label], n) => (
              <button
                key={label}
                aria-pressed={i === n}
                onClick={() => reset(n)}
              >
                <Face i={n} />
                {label}
              </button>
            ))}
          </div>
          <div className="linesV" ref={end} role="log">
            <p>{hi}</p>
            {log.map((l, j) => (
              <p key={j} data-you={!!l.me}>
                {l.text}
                {l.link && (
                  <button onClick={() => go(l.link!)}>{l.label} ↗</button>
                )}
              </p>
            ))}
            {busy && <span>Thinking…</span>}
          </div>
          <div className="squad">
            {["Pick a game", "Pick a movie", "Help"].map((x) => (
              <button key={x} disabled={busy} onClick={() => send(x)}>
                {x}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send(text);
            }}
          >
            <input
              aria-label="Message assistant"
              autoFocus
              placeholder={"Ask " + name + "…"}
              maxLength={550}
              value={text}
              onChange={(e) => write(e.target.value)}
            />
            <button disabled={busy || !text.trim()} aria-label="Send">
              <Send />
            </button>
          </form>
        </section>
      ) : (
        <button
          className="pilotCall"
          aria-label={"Talk to " + name}
          onClick={() => toggle(true)}
        >
          <Face i={i} />
          {name}
        </button>
      )}
    </div>
  );
}
const jokes = [
  "Bro opened the backlog again 💀",
  "One more episode? Famous last words.",
  "That watchlist has its own postcode.",
  "My web has better Wi-Fi.",
  "POV: you forgot why you opened this tab.",
  "Aura +100 for closing a tab.",
];
// Coordinates follow the original transparent 1280 × 1505 illustration.
// The raised wrist is also the anchor for the web and the body's rotation.
function SwingFigure() {
  return (
    <svg
      className="webFigure"
      viewBox="0 0 1280 1505"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <image
          id="swingArt"
          href="/swing-hero.webp"
          width="1280"
          height="1505"
        />
        <clipPath id="swingTorso">
          <path
            d="M0 0H428V218L450 232Q455 285 521 330Q584 307 580 184L585 155V0H1056L1060 93L1046 108L1021 135L1002 180L992 254H1280V1505H0V1085H475L416 917L415 882L396 868L393 859L326 866L311 860L208 897L264 1085H0Z"
            clipRule="evenodd"
          />
        </clipPath>
        <clipPath id="swingHead">
          <path d="M422 78H604L587 162C600 236 588 268 574 302Q531 391 480 327Q438 292 432 211Z" />
        </clipPath>
        <clipPath id="swingGrip">
          <path d="M1015 33L1260 56V251H990L1026 107Z" />
        </clipPath>
        <clipPath id="swingWave">
          <path d="M321 832L391 826L408 865L418 877L422 916L470 1034L451 1085H267L204 897L311 859Z" />
        </clipPath>
      </defs>
      <use href="#swingArt" clipPath="url(#swingTorso)" />
      <path fill="#a50709" d="M437 223L580 166L583 289L539 343L481 323Z" />
      <g className="maskNod">
        <use href="#swingArt" clipPath="url(#swingHead)" />
      </g>
      <g className="webGrip">
        <use href="#swingArt" clipPath="url(#swingGrip)" />
      </g>
      <g className="wristWave">
        <use href="#swingArt" clipPath="url(#swingWave)" />
      </g>
    </svg>
  );
}
export function WebBot({ replay }: { replay: number }) {
  const [joke, set] = useState("");
  const lastPlay = useRef(0);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let end = 0,
      timer = 0;
    const hide = () => {
      clearTimeout(end);
      set("");
    };
    function fly() {
      if (
        !document.hidden &&
        !motion.matches &&
        !document.querySelector(
          "dialog[open],input:focus,textarea:focus,.pilot section,.bridge .switchboard",
        ) &&
        !location.hash.startsWith("#passport/")
      ) {
        set(jokes[Math.floor(Math.random() * jokes.length)]);
        end = window.setTimeout(hide, 7600);
      }
      timer = window.setTimeout(fly, 75000 + Math.random() * 90000);
    }
    const manual = replay !== lastPlay.current;
    lastPlay.current = replay;
    if (manual) fly();
    else timer = window.setTimeout(fly, 19000);
    window.addEventListener("hashchange", hide);
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearTimeout(timer);
      clearTimeout(end);
      window.removeEventListener("hashchange", hide);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [replay]);
  return joke ? (
    <div key={replay} className="zipV" aria-hidden="true">
      <SwingFigure />
      <span>{joke}</span>
    </div>
  ) : null;
}
