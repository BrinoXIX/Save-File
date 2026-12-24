import { useEffect, useState, useRef } from "react";
import {
  Palmtree,
  Volume2,
  VolumeX,
  Coins,
  Trophy,
  BookOpen,
  Undo2,
  Trash2,
  Check,
  Pause,
  Play,
  X,
  Timer,
  SlidersHorizontal,
} from "lucide-react";
import { supabase } from "./supabase";
import "./tropical.css";
const db = supabase!;
const stock = [
  ["Pineapple", "#ffbd24", "Juice"],
  ["Orange", "#ff710a", "Juice"],
  ["Coconut", "#fff5d9", "Milk"],
  ["Soda", "#b8faff", "Sparkling"],
  ["Cola", "#772411", "Original"],
  ["Strawberry", "#e52c43", "Syrup"],
  ["Watermelon", "#ff606c", "Juice"],
  ["Ice", "#daffff", "🧊"],
  ["Lemon", "#fff476", "🍋"],
  ["Lime", "#afe24a", "🍋‍🟩"],
  ["Mint", "#33c97c", "🌿"],
  ["Cherry", "#ec1756", "🍒"],
  ["Umbrella", "#f87d6e", "⛱️"],
  ["Pacific Gold", "#df9428", "Beer"],
  ["Arctic Saint", "#aadfff", "Vodka"],
  ["Emerald Coast", "#1e977a", "Gin"],
  ["Isla Blanca", "#eedb96", "White rum"],
  ["Black Mariner", "#722f1e", "Dark rum"],
  ["King’s Reserve", "#b9550d", "Whisky"],
  ["Sol Dorado", "#f5ab31", "Tequila"],
  ["Coco Bay", "#fff2d6", "Coconut rum"],
];
const food = (n: number) => n >= 7 && n < 13;
const menu: [string, number[]][] = [
  ["Sunset Paradise", [1, 5, 7, 8]],
  ["Coconut Cove", [0, 2, 7, 12]],
  ["Coral Cooler", [6, 3, 9, 10]],
  ["SaveFile Sunrise", [0, 1, 5, 11]],
  ["Lagoon Fizz", [3, 6, 7, 10, 9]],
  ["Cherry Drift", [4, 8, 11, 7]],
  ["Pacific Breeze", [13, 8, 3]],
  ["Ocean Breeze", [14, 6, 9, 7]],
  ["Emerald Tide", [15, 3, 10, 9]],
  ["Caribbean Crush", [16, 0, 9, 7]],
  ["Tropical Heartbreak", [17, 4, 11]],
  ["Golden Hour", [18, 1, 7]],
  ["Brino’s Special", [19, 0, 5, 8]],
  ["Malibu Midnight", [20, 2, 0, 12]],
];
const guests = ["Maya", "Kai", "Sofia", "Leo", "Anya", "Noah"];
const modes = ["Mocktail Island", "Free Mix", "Bartender Shift", "Rush Hour"];
const scenery = ["Sunset", "Daylight", "Midnight"];
type Profile = {
  coins: number;
  served: number;
  best: number;
  streak: number;
  recipes: Record<string, number[]>;
};
function Bottle({ n }: { n: number }) {
  const [name, color, label] = stock[n];
  return food(n) ? (
    <span className="fruit">{label}</span>
  ) : (
    <span className="rum" style={{ "--juice": color } as React.CSSProperties}>
      <i />
      <b>{name[0]}</b>
    </span>
  );
}
function Glass({
  items,
  shaken,
  style,
  wood,
}: {
  items: number[];
  shaken: boolean;
  style: number;
  wood: number;
}) {
  const wet = items.filter((n) => !food(n));
  const liquid = wet.map((n) => stock[n][1]);
  const color =
    "rgb(" +
    [1, 3, 5]
      .map((i) =>
        Math.round(
          liquid.reduce((s, c) => s + parseInt(c.slice(i, i + 2), 16), 0) /
            Math.max(1, liquid.length),
        ),
      )
      .join(",") +
    ")";
  const height = wet.length
    ? Math.min(97, wet.length * 26 + (items.includes(7) ? 15 : 0))
    : 0;
  const path = [
    "M48 46 L60 212 Q61 224 74 224 H166 Q179 224 180 212 L192 46Z",
    "M31 90 L46 210 Q48 224 65 224 H175 Q192 224 194 210 L209 90Z",
    "M28 46 Q29 124 110 155 L114 211 L65 224 H175 L126 211 L130 155 Q211 124 212 46Z",
  ][style];
  const top = style === 1 ? 90 : 46;
  return (
    <svg
      className={"tGlass " + (shaken ? "mixed" : "")}
      viewBox="0 0 240 250"
      aria-hidden="true"
    >
      <defs>
        <clipPath id="rim">
          <path d={path} />
        </clipPath>
        <linearGradient id="crystal">
          <stop stopColor="white" stopOpacity=".8" />
          <stop offset=".08" stopColor="white" stopOpacity=".14" />
          <stop offset=".16" stopColor="white" stopOpacity=".65" />
          <stop offset=".25" stopColor="white" stopOpacity=".08" />
          <stop offset=".72" stopColor="#fff" stopOpacity=".02" />
          <stop offset=".88" stopColor="#410e00" stopOpacity=".24" />
          <stop offset=".95" stopColor="#fff" stopOpacity=".66" />
          <stop offset="1" stopColor="white" stopOpacity=".2" />
        </linearGradient>
        <linearGradient id="drink" x1="0" x2="0" y1="1" y2="0">
          {liquid.map((v, i) => (
            <stop
              key={i}
              offset={i / Math.max(1, liquid.length - 1)}
              stopColor={shaken ? color : v}
            />
          ))}
        </linearGradient>
      </defs>
      <ellipse cx="120" cy="226" rx="107" ry="15" fill="#32110066" />
      <ellipse
        cx="120"
        cy="224"
        rx="92"
        ry="11"
        fill={["#d29b55", "#157365", "#30231f"][wood]}
        stroke="#ffda89"
        strokeWidth="2"
      />
      <g clipPath="url(#rim)">
        {height > 0 && (
          <g
            style={{
              transform:
                "translateY(" +
                ((style === 2 ? 151 : 215) -
                  (((style === 2 ? 151 : 215) - top) * height) / 100) +
                "px)",
              transition: "transform .4s",
            }}
          >
            <rect
              width="240"
              height={style === 2 ? 151 - top : 215 - top}
              fill="url(#drink)"
            />
            <ellipse
              cx="120"
              cy="1"
              rx="104"
              ry="6"
              fill={shaken ? "#fffcdd" : liquid.at(-1)}
              stroke="#fff9"
            />
          </g>
        )}
        {items.includes(7) &&
          [0, 1, 2, 3].map((i) => (
            <rect
              key={i}
              x={76 + (i % 2) * 44}
              y={
                style === 2
                  ? 55
                  : Math.max(top + 6, 143 - height * 0.9) +
                    Math.floor(i / 2) * 35
              }
              width={35}
              height={33}
              rx="7"
              fill="#dcffff88"
              stroke="#ffffffe0"
              strokeWidth="2"
              transform={"rotate(" + (i % 2 ? 14 : -16) + " 120 135)"}
            />
          ))}
        <path d={path} fill="url(#crystal)" />
        {Array.from({ length: 35 }, (_, i) => (
          <circle
            key={i}
            cx={55 + ((i * 59) % 131)}
            cy={top + 15 + ((i * 33) % 135)}
            r={1 + (i % 3) * 0.65}
            fill="#fff6"
            stroke="#fff8"
            strokeWidth=".5"
          />
        ))}
      </g>
      <path d={path} fill="none" stroke="#fffde6db" strokeWidth="3" />
      <ellipse
        cx="120"
        cy={top}
        rx={[72, 89, 92][style]}
        ry="6"
        fill="#fffaef2b"
        stroke="white"
        strokeWidth="2"
      />
      {items
        .filter((n) => food(n) && n !== 7)
        .map((n, i) => (
          <text
            key={n}
            x={[145, 27, 96, 65, 170][i]}
            y={top + 12 - i * 6}
            fontSize="47"
          >
            {stock[n][2]}
          </text>
        ))}
    </svg>
  );
}
export default function Tropical({ uid, age }: { uid: string; age?: number }) {
  const [mode, M] = useState(0),
    [order, O] = useState(0),
    [turn, T] = useState(0),
    [items, I] = useState<number[]>([]),
    [shaken, S] = useState(false),
    [tab, B] = useState(0),
    [profile, P] = useState<Profile>({
      coins: 0,
      served: 0,
      best: 0,
      streak: 0,
      recipes: {},
    }),
    [error, E] = useState(""),
    [msg, F] = useState(""),
    [busy, L] = useState(true),
    [ready, R] = useState(false),
    [panel, A] = useState(""),
    [board, H] = useState<{ player: string; score: number }[]>([]),
    [name, N] = useState(""),
    [end, D] = useState(0),
    [now, W] = useState(Date.now()),
    [patience, U] = useState(0),
    [audio, V] = useState(false),
    [moving, Q] = useState(
      () => !matchMedia("(prefers-reduced-motion: reduce)").matches,
    ),
    [sky, Y] = useState(0),
    [glass, G] = useState(0),
    [wood, C] = useState(0),
    [pour, J] = useState(-1),
    [shake, K] = useState(false),
    [confirmed, Z] = useState(false);
  const [isle, setIsle] = useState(0);
  const preference = "tropical.styles." + uid;
  const hydrated = useRef(false);
  useEffect(() => {
    if (!ready) return;
    if (!hydrated.current) {
      hydrated.current = true;
      try {
        const raw = JSON.parse(localStorage.getItem(preference) || "[]");
        const pick = (i: number) => ([0, 1, 2].includes(raw[i]) ? raw[i] : 0);
        Y(pick(0));
        G(pick(1) * 30 <= profile.coins ? pick(1) : 0);
        C(pick(2) * 30 <= profile.coins ? pick(2) : 0);
        setIsle(profile.coins >= 50 && pick(3) === 1 ? 1 : 0);
      } catch {}
      return;
    }
    try {
      localStorage.setItem(
        preference,
        JSON.stringify([sky, glass, wood, isle]),
      );
    } catch {}
  }, [ready, sky, glass, wood, isle]);
  const skipClick = useRef(false);
  const video = useRef<HTMLVideoElement>(null),
    sound = useRef<HTMLAudioElement>(null),
    dialog = useRef<HTMLDialogElement>(null),
    drag = useRef<number | null>(null),
    drop = useRef<HTMLDivElement>(null),
    pourTimer = useRef(0);
  const adult = age === undefined ? confirmed : Number(age) >= 18;
  const spirits = adult && mode !== 0;
  const free = mode === 1,
    rush = mode === 3;
  const [title, wanted] = menu[order];
  const [reaction, setReaction] = useState("");
  const [servedAt, setServedAt] = useState(0);
  useEffect(() => {
    if (!reaction) return;
    const id = setTimeout(() => setReaction(""), 1800);
    return () => clearTimeout(id);
  }, [servedAt, reaction]);
  const remaining = Math.max(0, Math.ceil((end - now) / 1000)),
    running = rush && remaining > 0;
  const locked = busy || shake || (rush && !running);
  const count = profile.served;
  async function play(action: string) {
    L(true);
    E("");
    try {
      const { data, error } = await db.rpc("tropical_play", { action });
      if (error || !data)
        throw Error(error?.message || "Reconnect to the bar.");
      P(Array.isArray(data) ? data[0] : data);
      R(true);
      return true;
    } catch (e) {
      E((e as Error).message);
      return false;
    } finally {
      L(false);
    }
  }
  useEffect(() => {
    void play("load");
    return () => clearTimeout(pourTimer.current);
  }, []);
  useEffect(() => {
    if (moving) void video.current?.play().catch(() => Q(false));
    else video.current?.pause();
  }, [moving, isle]);
  useEffect(() => {
    if (!panel) return;
    dialog.current?.showModal();
    if (panel === "Friends") {
      H([]);
      db.rpc("tropical_board").then(({ data, error }) => {
        if (error) E(error.message);
        else H(data);
      });
    }
  }, [panel]);
  useEffect(() => {
    if (!running && !patience) return;
    const id = setInterval(() => W(Date.now()), 250);
    return () => clearInterval(id);
  }, [end, patience, running]);
  function reset() {
    I([]);
    S(false);
    F("");
    J(-1);
  }
  function next(m = mode) {
    reset();
    T((t) => t + 1);
    const size = m === 0 || !adult ? 6 : menu.length;
    O((i) => (i + 1 + Math.floor(Math.random() * (size - 1))) % size);
    const t = Date.now();
    W(t);
    U(m === 2 ? t + 60000 : 0);
  }
  useEffect(() => {
    if (patience && now >= patience && !busy && !shake) {
      next();
      F("Guest left. A new order is ready.");
    }
  }, [now, patience, busy, shake]);
  function change(m: number) {
    if (m === mode) return;
    if (running && !confirm("End this rush early?")) return;
    M(m);
    D(0);
    B(0);
    next(m);
  }
  function add(n: number) {
    if (locked || items.includes(n) || (!spirits && n >= 13)) return;
    if (items.length >= 7) {
      F("Seven ingredients max. Undo a pick.");
      return;
    }
    F("");
    I([...items, n]);
    S(false);
    J(n);
    clearTimeout(pourTimer.current);
    pourTimer.current = window.setTimeout(() => J(-1), 600);
  }
  async function serve() {
    if (free) {
      A("Save recipe");
      return;
    }
    if ((rush && Date.now() >= end) || (patience && Date.now() >= patience))
      return;
    if (
      items.length !== wanted.length ||
      !wanted.every((n) => items.includes(n))
    ) {
      F("Check the ticket. Undo any extra ingredients.");
      return;
    }
    if (!shaken) {
      F("Shake the drink before serving.");
      return;
    }
    if (await play(rush ? "rush" : mode === 2 ? "shift" : "mocktail")) {
      setReaction(["Love it!", "Just right!", "Beautiful!"][turn % 3]);
      setServedAt(Date.now());
      next();
      F("Perfect mix! +" + (rush ? 15 : 10) + " coins");
    }
  }
  async function save(recipes: Profile["recipes"]) {
    L(true);
    E("");
    try {
      const { error } = await db
        .from("sf_tropical")
        .update({ recipes })
        .eq("member", uid)
        .select("member")
        .single();
      if (error) throw error;
      P({ ...profile, recipes });
      N("");
      A("");
      F("Recipe book updated.");
    } catch {
      E("Could not save your recipes. Please try again.");
    } finally {
      L(false);
    }
  }
  const zones = [
    [0, 1, 2, 3, 4, 5, 6],
    [7, 8, 9, 10, 11, 12],
    [13, 14, 15, 16, 17, 18, 19, 20],
  ];
  return (
    <main className="tropic">
      <audio ref={sound} preload="none" loop src="/surf.mp3" />
      <header>
        <h1>
          <Palmtree /> Tropical
        </h1>
        <div className="barTools">
          <strong>
            <Coins size={17} />
            {profile.coins}
          </strong>
          <button
            aria-label="Ocean sound"
            aria-pressed={audio}
            onClick={async () => {
              if (audio) sound.current?.pause();
              else
                try {
                  await sound.current?.play();
                } catch {
                  E("Ocean audio unavailable.");
                  return;
                }
              V(!audio);
            }}
          >
            {audio ? <Volume2 /> : <VolumeX />}
          </button>
          <button
            aria-label="Play island video"
            aria-pressed={moving}
            onClick={() => Q(!moving)}
          >
            {moving ? <Pause /> : <Play />}
          </button>
          {["Recipes", "Friends", "Bar settings"].map((s, i) => (
            <button key={s} title={s} aria-label={s} onClick={() => A(s)}>
              {[<BookOpen />, <Trophy />, <SlidersHorizontal />][i]}
            </button>
          ))}
        </div>
      </header>
      <section className={"island sky" + sky + " wood" + wood}>
        <video
          playsInline
          ref={video}
          loop
          muted
          key={isle}
          poster={isle ? "/reef.webp" : "/island.webp"}
          src={isle ? "/reef.mp4" : "/tide.mp4"}
          aria-hidden="true"
        />
        <div className="tModes">
          {modes.map((s, i) => (
            <button
              disabled={busy || shake}
              aria-pressed={mode === i}
              onClick={() => change(i)}
              key={s}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="barFloor">
          <aside className="tTicket">
            {free ? (
              <>
                <em>OPEN BAR</em>
                <h2>Free Mix</h2>
                <p>
                  Tap an ingredient or drag it to the glass. Shake, name and
                  save your creation.
                </p>
                <button onClick={() => A("Recipes")}>My recipes ↗</button>
              </>
            ) : rush && !running ? (
              <>
                <em>03:00　 /　 RUSH HOUR</em>
                <h2>{end ? "Time’s up!" : "Beat the clock"}</h2>
                <p>
                  {end ? profile.streak + " served · " : ""}Best shift ·{" "}
                  {profile.best} drinks
                </p>
                <button
                  disabled={busy || !ready}
                  onClick={async () => {
                    if (await play("start")) {
                      next();
                      D(Date.now() + 180000);
                    }
                  }}
                >
                  Start 3 minutes
                </button>
              </>
            ) : (
              <>
                <div className="tGuest" key={turn}>
                  <img src={"/faces/" + (turn % 36) + ".jpg"} alt="" />
                  <em>
                    {guests[turn % 6]}　/　#{turn + 1}
                  </em>
                </div>
                <h2>{title}</h2>
                {wanted.map((n) => (
                  <div key={n} className="tLine" data-added={items.includes(n)}>
                    <Check size={14} />
                    {stock[n][0]}
                    {n >= 13 ? " · " + stock[n][2] : ""}
                  </div>
                ))}
                <div className="tLine" data-added={shaken}>
                  <Check size={14} />
                  Shake & serve
                </div>
                {mode === 2 && (
                  <progress
                    aria-label="Guest patience"
                    max={60000}
                    value={Math.max(0, patience - now)}
                  />
                )}
                {rush && (
                  <strong>
                    <Timer size={15} /> {Math.floor(remaining / 60)}:
                    {String(remaining % 60).padStart(2, "0")} · {profile.streak}{" "}
                    served
                  </strong>
                )}
              </>
            )}
          </aside>
          <div className={"station " + (shake ? "shaking" : "")} ref={drop}>
            {pour >= 0 && !food(pour) && (
              <div
                className="pouring"
                key={pour}
                style={{ color: stock[pour][1] }}
              >
                <Bottle n={pour} />
              </div>
            )}
            <Glass items={items} shaken={shaken} style={glass} wood={wood} />
          </div>
        </div>
        {reaction && (
          <div key={servedAt} className="tReaction">
            <img src={"/faces/" + ((turn + 35) % 36) + ".jpg"} alt="" />
            {reaction}
          </div>
        )}
        <div className="tStatus" role="status">
          {error ||
            msg ||
            (!items.length
              ? "Tap or drag ingredients to the glass"
              : items.map((n) => stock[n][0]).join(" · "))}
          {!busy && !ready && (
            <button onClick={() => play("load")}>Retry</button>
          )}
        </div>
      </section>
      <section className="barRack">
        <div className="rackHead">
          <div>
            {["Mixers", "Ice & garnish", "Bottles"].map((s, i) =>
              i === 2 && !spirits ? null : (
                <button key={s} aria-pressed={i === tab} onClick={() => B(i)}>
                  {s}
                </button>
              ),
            )}
          </div>
          <div className="barActions">
            <button
              aria-label="Undo"
              disabled={locked || !items.length}
              onClick={() => {
                I(items.slice(0, -1));
                S(false);
                F("");
              }}
            >
              <Undo2 />
            </button>
            <button
              aria-label="Empty glass"
              disabled={locked || !items.length}
              onClick={reset}
            >
              <Trash2 />
            </button>
            <button
              disabled={locked || !items.some((n) => !food(n)) || shaken}
              onClick={() => {
                K(true);
                F("");
                setTimeout(() => {
                  K(false);
                  S(true);
                }, 600);
              }}
            >
              {shaken ? "Shaken ✓" : "Shake"}
            </button>
            <button
              className="tGold"
              disabled={locked || !ready || !items.length || (free && !shaken)}
              onClick={serve}
            >
              {free ? "Save mix" : "Serve"}
            </button>
          </div>
        </div>
        <div className="bottles">
          {zones[tab].map((n) => (
            <button
              key={n}
              disabled={locked || items.includes(n)}
              aria-label={stock[n][0] + (n >= 13 ? " " + stock[n][2] : "")}
              onClick={(e) => {
                if (!e.detail || !skipClick.current) add(n);
                skipClick.current = false;
              }}
              onPointerDown={(e) => {
                skipClick.current = false;
                drag.current = e.clientX;
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (drag.current === null) return;
                const el = e.currentTarget.firstElementChild as HTMLElement,
                  r = e.currentTarget.getBoundingClientRect();
                el.style.transform =
                  "translate(" +
                  (e.clientX - drag.current) +
                  "px," +
                  (e.clientY - r.top - r.height / 2) +
                  "px) rotate(-22deg)";
              }}
              onPointerCancel={(e) => {
                drag.current = null;
                (
                  e.currentTarget.firstElementChild as HTMLElement
                ).style.transform = "";
              }}
              onPointerUp={(e) => {
                drag.current = null;
                const el = e.currentTarget;
                (el.firstElementChild as HTMLElement).style.transform = "";
                const box = el.getBoundingClientRect();
                skipClick.current =
                  e.clientY < box.top ||
                  e.clientY > box.bottom ||
                  e.clientX < box.left ||
                  e.clientX > box.right;
                const r = drop.current!.getBoundingClientRect();
                if (
                  e.clientX >= r.left &&
                  e.clientX <= r.right &&
                  e.clientY >= r.top &&
                  e.clientY <= r.bottom
                )
                  add(n);
              }}
            >
              <Bottle n={n} />
              {stock[n][0]}
              <span>
                {items.includes(n)
                  ? "Added ✓"
                  : food(n)
                    ? "Garnish"
                    : stock[n][2]}
              </span>
            </button>
          ))}
        </div>
        {!adult && mode !== 0 && (
          <p>
            Alcohol-free menu.{" "}
            {age === undefined && (
              <button onClick={() => A("Age check")}>
                Age check for bottles
              </button>
            )}
          </p>
        )}
        <p>
          {count} served　·　
          {count >= 10
            ? "Sunset Club"
            : count >= 3
              ? "Island regular"
              : count
                ? "First pour"
                : "Serve a drink to stamp your Passport"}
          　·　<button onClick={() => A("Bar settings")}>Unlocks ↗</button>
        </p>
      </section>
      {panel && (
        <dialog
          ref={dialog}
          aria-label={panel}
          onCancel={() => A("")}
          className="tDialog"
        >
          <header>
            <h2>{panel}</h2>
            <button aria-label="Close" onClick={() => A("")}>
              <X />
            </button>
          </header>
          {panel === "Age check" && (
            <>
              <p>
                Alcoholic drink simulations are for adults aged 18 and over.
                Confirm your age to enable them for this visit.
              </p>
              <button
                onClick={() => {
                  Z(true);
                  A("");
                }}
              >
                I’m 18 or older
              </button>
            </>
          )}
          {panel === "Save recipe" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (name.trim())
                  void save({ ...profile.recipes, [name.trim()]: items });
              }}
            >
              <input
                aria-label="Recipe name"
                required
                maxLength={32}
                value={name}
                onChange={(e) => N(e.target.value)}
                placeholder="Recipe name"
              />
              <button
                disabled={
                  busy ||
                  !name.trim() ||
                  Object.hasOwn(profile.recipes, name.trim())
                }
              >
                Save recipe
              </button>
            </form>
          )}
          {panel === "Recipes" && (
            <>
              {menu.slice(0, spirits ? 14 : 6).map(([s, a]) => (
                <p key={s}>
                  <b>{s}</b>
                  <br />
                  {a.map((n) => stock[n][0]).join(" · ")}
                </p>
              ))}
              <h3>My recipes</h3>
              {!Object.keys(profile.recipes).length && (
                <p>Save a drink in Free Mix to add it here.</p>
              )}
              {Object.entries(profile.recipes).map(
                ([s, a]) =>
                  Array.isArray(a) &&
                  a.every(
                    (n) => Number.isInteger(n) && stock[n] && (adult || n < 13),
                  ) && (
                    <p key={s}>
                      <b>{s}</b>
                      <br />
                      {a.map((n) => stock[n][0]).join(" · ")}{" "}
                      <button
                        disabled={busy}
                        onClick={() => {
                          const r = { ...profile.recipes };
                          delete r[s];
                          void save(r);
                        }}
                      >
                        Remove
                      </button>
                    </p>
                  ),
              )}
            </>
          )}
          {panel === "Friends" && (
            <>
              <p>Best Rush Hour shifts · drinks served in three minutes</p>
              {board.map((p, i) => (
                <p key={i}>
                  {i + 1}. {p.player}　<b>{p.score}</b>
                </p>
              ))}
              <a href="#friends">Find friends ↗</a>
            </>
          )}
          {panel === "Bar settings" && (
            <>
              <p>
                Island Coins unlock styles automatically. Your balance stays
                with you.
              </p>
              <h3>Location</h3>
              <button aria-pressed={!isle} onClick={() => setIsle(0)}>
                Sunset Bay
              </button>
              <button
                disabled={profile.coins < 50}
                aria-pressed={!!isle}
                onClick={() => setIsle(1)}
              >
                Pearl Reef {profile.coins < 50 ? "· 50 coins" : ""}
              </button>
              {[
                scenery,
                ["Highball", "Rocks", "Coupe"],
                ["Teak", "Jade", "Ebony"],
              ].map((names, i) => (
                <section key={i}>
                  <h3>{["Island light", "Glassware", "Bar finish"][i]}</h3>
                  {names.map((s, j) => {
                    const cost = i ? j * 30 : 0;
                    return (
                      <button
                        key={s}
                        aria-pressed={[sky, glass, wood][i] === j}
                        disabled={profile.coins < cost}
                        onClick={() => [Y, G, C][i](j)}
                      >
                        {s}
                        {cost > profile.coins ? " · " + cost + " coins" : ""}
                      </button>
                    );
                  })}
                </section>
              ))}
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </dialog>
      )}
    </main>
  );
}
