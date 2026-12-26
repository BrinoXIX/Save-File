import { useId, useState, useEffect, useRef } from "react";
import { ArrowRight, Send, X, Sparkles } from "lucide-react";
import { intents } from "./guide.mjs";
export const crew = [
  {
    name: "Zayd",
    short: "Zayd",
    line: "Ahlan, habibi! Where are we heading?",
    reply: "Right this way, habibi.",
    color: "#ffbb69",
  },
  {
    name: "Jax Wilder",
    short: "Jax",
    line: "Hey, superstar. What’s the plan?",
    reply: "You’ve got it. Let’s roll.",
    color: "#b79aff",
  },
  {
    name: "Arun",
    short: "Arun",
    line: "Namaskara! What would you like to do?",
    reply: "Here’s where to go.",
    color: "#55e8c2",
  },
];
// Jointed, original vector puppets. Each character has its own silhouette and costume.
export function Mascot({
  index,
  portrait = false,
}: {
  index: number;
  portrait?: boolean;
}) {
  const id = useId().replace(/:/g, ""),
    z = index === 0,
    j = index === 1;
  const skin = ["#c77748", "#eea273", "#995032"][index],
    suit = z ? "#f6f6ff" : j ? "#fc6242" : "#15947d",
    hair = j ? "#65351f" : "#231828";
  return (
    <svg
      className={"guideArt char" + index}
      viewBox={portrait ? "26 0 128 128" : "0 0 184 276"}
      aria-hidden="true"
      fill={skin}
      stroke="#241629"
      strokeWidth="3.3"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <defs>
        <linearGradient id={id + "s"} x2=".95" y2=".25">
          <stop stopColor="#fff" stopOpacity=".42" />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#350d56" stopOpacity=".24" />
        </linearGradient>
      </defs>
      <ellipse
        fill="#190c36"
        opacity=".28"
        stroke="none"
        cx="93"
        cy="262"
        rx="60"
        ry="8"
      />
      <g className="gBody">
        <path d="M60 213l-4 39h22l8-41m11-2 9 43h22l-5-43" />
        <path
          fill={hair}
          d="M56 242q-25 11-14 18h38l-1-16zm50 1-1 17h36q10-10-14-17z"
        />
        <path stroke={j ? "#ff7842" : "#ffc653"} d="M44 256h34m30 0h31" />
        {j ? (
          <path fill="#343053" d="M53 165h75l2 73-27 2-12-49-10 49-29-2z" />
        ) : (
          <>
            <path
              fill={z ? "#d9e2f0" : "#fff8dd"}
              d="M56 168h71l9 71q-45 10-89 0z"
            />
            <path
              fill="none"
              stroke={z ? "#c1cada" : "#df982e"}
              strokeWidth="5"
              d={
                z
                  ? "M74 175l-9 59M103 175l8 61"
                  : "M52 234q36 6 79 0M73 171q28 30 26 66M82 173q28 30 25 64"
              }
            />
            {!z && <path fill="#fff5d5" d="M60 170q29 28 72 39l-7-40z" />}
          </>
        )}
        <path d="M57 124Q29 140 30 170L50 185l14-10-14-15 19-19" />
        <path fill={suit} d="M60 120q-20 4-30 30l22 10 17-19" />
        <g className="gArm">
          <path d="M123 123q14 7 19 22l15-19 11 10q-2 24-28 34l-24-22" />
          <path fill={suit} d="M112 120q21 0 30 24l-18 18-21-13z" />
          <path d="M150 137q-9-10-6-21 3-4 8 4l-2-17q4-7 8 5l2-10q7-4 6 10 11-12 9 4 10-4 5 10l-11 16q-9 8-19-1z" />
          <path
            fill="none"
            strokeWidth="2"
            d="M153 120q12 2 8 11M158 109l1 6m7-7-1 8m10-5-4 8"
          />
        </g>
        <path fill={suit} d="M56 124l20-10h30l18 9 4 54q-36 7-75 0z" />
        <path
          fill={"url(#" + id + "s)"}
          stroke="none"
          d="M56 124l20-10h30l18 9 4 54q-36 7-75 0z"
        />
        {j ? (
          <>
            <path fill="#292136" d="M72 117l12 62 18-1 7-61z" />
            <path
              fill="#ffd862"
              d="M65 128l10-6 9 48-23-32 13 1zm48-8-9 49 18-34-10 1 9-8z"
            />
            <path
              d="M89 145l9-5-4 8 5 1-9 10 2-9h-5z"
              fill="#ffd052"
              stroke="none"
            />
          </>
        ) : (
          <>
            <path
              fill="none"
              stroke={z ? "#7888a6" : "#ffdb7c"}
              d="M81 121l10 16 10-15m-10 15v24"
            />
            <path d="M101 143l16-2v12l-8 4-7-3z" fill="none" strokeWidth="2" />
          </>
        )}
        <g className="gHead">
          {z && (
            <path
              fill="#fff"
              d="M36 57Q35 11 91 11t53 55l7 71-29-7-64 1-30 6z"
            />
          )}
          <circle cx="42" cy="76" r="12" />
          <circle cx="138" cy="76" r="12" />
          <path d="M42 60q0-40 48-40t48 40l-4 33q-4 26-44 30-39-3-44-30z" />
          <path
            fill={"url(#" + id + "s)"}
            stroke="none"
            d="M42 60q0-40 48-40t48 40l-4 33q-4 26-44 30-39-3-44-30z"
          />
          {z ? (
            <>
              <path
                fill="white"
                d="M34 78q-7-59 38-66t64 10q13 11 9 53l-24-33q-28 12-57 0z"
              />
              <path fill="#2b2335" d="M40 30Q88 6 140 29l4 12q-54-18-108 1z" />
              <path fill="none" stroke="#bfbed4" d="M52 50l-14 32" />
            </>
          ) : j ? (
            <>
              <path
                fill={hair}
                d="M42 71l-9-29 9-5-9-18 19 3 1-15 20 7q54-26 73 11l-15 6q18 3 6 39l-16-24q-29 14-62 2z"
              />
              <path
                fill="#ffbb53"
                stroke="none"
                d="M50 26q54-22 78-7L71 39l17-16-27 11z"
              />
            </>
          ) : (
            <path
              fill={hair}
              d="M45 72Q20 54 37 38q-5-15 14-15Q54 6 72 13q14-18 29-4 20-7 23 10 20-2 19 16 16 17-7 37l-10-28q-9 10-18 2-16 11-28 2-8 7-19 0z"
            />
          )}
          {z && (
            <path
              fill={hair}
              d="M45 83q14 21 29 11l34-1q15 7 27-10-1 37-45 44-43-8-45-44z"
            />
          )}
          <g className="gEyes">
            {[68, 113].map((x) => (
              <g key={x}>
                <path
                  strokeWidth="5"
                  fill="none"
                  d={"M" + (x - 10) + " 62q10-6 20-1"}
                />
                <ellipse fill="white" cx={x} cy="77" rx="10" ry="12" />
                <ellipse cx={x + 2} cy="77" rx="6" ry="9" fill={hair} />
                <circle fill="#fff" stroke="none" cx={x} cy="74" r="3" />
              </g>
            ))}
            {j && (
              <>
                <path
                  fill="#241933"
                  d="M43 64q18-5 42 1h12q25-7 40 0l-4 19q-11 12-29 3l-8-14H84l-7 14q-18 8-29-4z"
                />
                <path
                  stroke="#98e5ff"
                  strokeWidth="5"
                  d="M57 80l11-11m41 12 12-12"
                />
              </>
            )}
          </g>
          <path d="M90 79l-4 8 7 1" strokeWidth="2.4" fill="none" />
          {!j && !z && (
            <path
              fill={hair}
              d="M90 93q-10-5-21 4l-7-3q1 12 28 4 25 8 29-5l-7 4q-11-9-22-4z"
            />
          )}
          <path
            className="gSmile"
            fill="#fff"
            d={
              j
                ? "M77 98q18 4 32-3-7 21-32 3z"
                : "M76 101q14 3 28 0-13 19-28 0z"
            }
            strokeWidth="2.5"
          />
        </g>
      </g>
    </svg>
  );
}
export function Guide({
  uid,
  admin,
  route,
}: {
  uid: string;
  admin: boolean;
  route: string;
}) {
  const key = "guide-v1-" + uid;
  const [who, set] = useState(() =>
      Math.max(
        0,
        crew.findIndex((x) => x.short === localStorage.getItem(key)),
      ),
    ),
    [text, write] = useState(""),
    [question, ask] = useState("");
  const modal = useRef<HTMLDialogElement>(null),
    agent = crew[who],
    matches = intents(question, admin);
  useEffect(() => {
    modal.current?.close();
    ask("");
    write("");
  }, [route]);
  const help: Record<string, string> = {
    screenfile:
      "Use Add a title to search for a movie or series. Open a series to track episodes.",
    games: "Open a game to check Steam prices or suggest it to a friend.",
    dashboard:
      "Use the circles to explore. Bookmark a post to keep it in Saved.",
    admin: "Use the tabs to manage members, branding, reports and settings.",
    tonight: "Choose a friend, suggest a title and swipe to vote.",
    friends:
      "Search by username, then open a friend to message or compare libraries.",
    passport: "Tap your card to flip it, or choose an unlocked portrait.",
  };
  const page = route.slice(1).split(/[/?]/)[0];
  const reply = /^(hi|hello|hey|namaste|salaam|hi there)\W*$/i.test(question)
    ? agent.line
    : matches.length
      ? agent.reply
      : "Try “Open my games” or “Where can I stream a movie?”";
  return (
    <>
      <button
        className="guideButton"
        aria-label={"Ask " + agent.short + " for navigation help"}
        onClick={() => modal.current?.showModal()}
      >
        <Mascot index={who} portrait />
        <Sparkles size={14} />
      </button>
      <dialog
        className="guidePanel"
        ref={modal}
        aria-label="Navigation guide"
        onClick={(e) => {
          if (e.target === modal.current) modal.current.close();
        }}
      >
        <div>
          <header>
            <b>Meet your guides</b>
            <button
              aria-label="Close guide"
              onClick={() => modal.current?.close()}
            >
              <X />
            </button>
          </header>
          <div className="guideGroup">
            {crew.map((g, i) => (
              <button
                key={g.name}
                aria-pressed={i === who}
                onClick={() => {
                  set(i);
                  localStorage.setItem(key, g.short);
                }}
                style={{ "--g": g.color } as React.CSSProperties}
              >
                <Mascot index={i} />
                {g.short}
              </button>
            ))}
          </div>
          <h3>{agent.name}</h3>
          <p role="status">{question ? reply : agent.line}</p>
          {!question && (
            <p>
              {help[page] ||
                "Tell me what you’re looking for and I’ll find a shortcut."}
            </p>
          )}
          <div className="guideChoices">
            {(question
              ? matches
              : intents(
                  page === "screenfile" ? "where to watch" : "smart pick",
                  admin,
                ).slice(0, 1)
            ).map(({ key, title }) => (
              <a
                href={"#" + key}
                key={key}
                onClick={() => modal.current?.close()}
              >
                {title} <ArrowRight size={16} />
              </a>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(text.trim());
            }}
          >
            <input
              aria-label="Ask a guide"
              placeholder="Where do you want to go?"
              value={text}
              maxLength={160}
              onChange={(e) => write(e.target.value)}
            />
            <button disabled={!text.trim()} aria-label="Ask">
              <Send size={18} />
            </button>
          </form>
          <small>Navigation only · Processed on this device</small>
        </div>
      </dialog>
    </>
  );
}
