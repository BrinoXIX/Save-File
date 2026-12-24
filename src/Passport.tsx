import { useEffect, useRef, useState } from "react";
import { supabase } from "./supabase";
import { founder } from "./Circle";
import "./solstice.css";
import "./passport.css";
import { cropRect } from "./cropMath.mjs";
import { LockKeyhole, Download, ArrowLeft } from "lucide-react";
import PrivateRoom from "./PrivateRoom";
async function image(src: string) {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.referrerPolicy = "no-referrer";
  img.src = src;
  await img.decode();
  return img;
}
const portraits = [0, 6, 3, 21, 28, 30];
export function face(n: number) {
  return "/faces/" + portraits[n - 1] + ".jpg";
}
export function Passport({
  uid,
  name,
  handle,
  photo,
  days,
  effect,
  equip,
}: {
  uid: string;
  name: string;
  handle: string;
  photo: string;
  days: number;
  effect: number;
  equip: (n: number) => void;
}) {
  const [room, enter] = useState(false),
    [refresh, retry] = useState(0),
    [summary, describe] = useState("");
  const card = useRef<HTMLCanvasElement>(null),
    [ready, set] = useState(false),
    [error, msg] = useState(""),
    [busy, lock] = useState(false);
  useEffect(() => {
    let live = true;
    set(false);
    msg("");
    async function draw() {
      const db = supabase!;
      const [games, films, banner, island] = await Promise.all([
        db
          .from("savefile_games")
          .select("id", { count: "exact", head: true })
          .eq("user_id", uid),
        db
          .from("screenfile_titles")
          .select("id", { count: "exact", head: true })
          .eq("user_id", uid),
        db
          .from("sf_banners")
          .select("settings")
          .eq("member", uid)
          .eq("slot", "dashboard")
          .maybeSingle(),
        db.from("sf_tropical").select("served").eq("member", uid).maybeSingle(),
      ]);
      if (!live) return;
      if (banner.error || games.error || films.error) throw Error();
      const art = banner.data?.settings || {};
      const custom =
        typeof art.background === "string" &&
        /^(https:\/\/|data:image\/(png|webp|jpeg);base64,)/i.test(
          art.background,
        );
      let note = "";
      const [cover, avatar] = await Promise.all([
        image(custom ? art.background : "/lodge.webp").catch(() => {
          note =
            "Banner unavailable for export. Upload the image directly on your dashboard to replace the default artwork.";
          return image("/lodge.webp");
        }),
        image(effect ? face(effect) : photo || "/savefile-512.png").catch(() =>
          image("/savefile-512.png"),
        ),
      ]);
      await document.fonts.ready;
      if (!live) return;
      const c = card.current!.getContext("2d")!;
      function rect(
        x: number,
        y: number,
        w: number,
        h: number,
        r: number,
        color: string,
      ) {
        c.fillStyle = color;
        c.beginPath();
        c.roundRect(x, y, w, h, r);
        c.fill();
      }
      function print(
        s: string,
        x: number,
        y: number,
        size: number,
        color = "#fffaf2",
        width = 1300,
        bold = 750,
        mono = false,
      ) {
        c.fillStyle = color;
        c.font = bold + " " + size + "px " + (mono ? "monospace" : "system-ui");
        c.fillText(s, x, y, width);
      }
      const xp = days * 10 + Math.floor(days / 20) * 200;
      const mint = "#93f6cb",
        paper = "#f4f3e7",
        ink = "#102522";
      rect(0, 0, 1440, 960, 0, "#071c1d");
      const number = (v: unknown, d: number, max = 100) =>
        typeof v === "number" ? Math.max(0, Math.min(max, v)) : d;
      const crop = cropRect(
        cover.width,
        cover.height,
        1440 / 460,
        number(art.zoom, 100, 400) / 100,
        number(art.x, 50),
        number(art.y, 50),
      );
      c.globalAlpha = 1 - number(art.dark, custom ? 25 : 0, 85) / 100;
      c.drawImage(
        cover,
        crop.x,
        crop.y,
        crop.width,
        crop.height,
        0,
        0,
        1440,
        460,
      );
      c.globalAlpha = 1;
      const shade = c.createLinearGradient(0, 0, 0, 460);
      shade.addColorStop(0, "#02161570");
      shade.addColorStop(0.45, "#02161500");
      shade.addColorStop(1, "#021615cf");
      c.fillStyle = shade;
      c.fillRect(0, 0, 1440, 460);
      rect(0, 460, 1440, 500, 0, "#092421");
      rect(0, 460, 1440, 9, 0, mint);
      print("SAVEFILE", 58, 89, 48, paper, 520, 900);
      print("PASSPORT    /    03", 1020, 83, 27, mint, 366, 700, true);
      rect(60, 321, 270, 332, 32, paper);
      c.save();
      c.beginPath();
      c.roundRect(70, 331, 250, 312, 24);
      c.clip();
      const av = cropRect(avatar.width, avatar.height, 250 / 312);
      c.drawImage(avatar, av.x, av.y, av.width, av.height, 70, 331, 250, 312);
      c.restore();
      rect(370, 371, 260, 60, 30, "#ffbf76");
      print(
        uid === founder ? "♛  FOUNDER" : "✦  MEMBER",
        402,
        412,
        29,
        ink,
        201,
        800,
        true,
      );
      print(name, 370, 562, 80, paper, 960, 850);
      print(handle ? "@" + handle : "PLAYER", 374, 625, 37, mint, 925, 600);
      const totals = [games.count, films.count, days, xp];
      ["GAMES", "SCREENFILE", "ACTIVE DAYS", "TOTAL XP"].forEach((label, i) => {
        const x = 60 + 340 * i;
        rect(x, 704, 298, 2, 0, "#5d867b");
        print(label, x, 752, 24, mint, 290, 700, true);
        print(String(totals[i] ?? "—"), x, 830, 65, paper, 290, 800);
      });
      rect(0, 875, 1440, 85, 0, mint);
      print(
        "SF   /   " +
          uid.slice(0, 8).toUpperCase() +
          (island.data?.served
            ? "   •   TROPICAL / " +
              (island.data.served >= 10
                ? "SUNSET CLUB"
                : island.data.served >= 3
                  ? "ISLAND REGULAR"
                  : "FIRST POUR")
            : "      •      MEMBER EDITION"),
        60,
        928,
        25,
        ink,
        880,
        700,
        true,
      );
      for (let x = 1030, i = 0; x < 1370; i++) {
        const w = [4, 8, 2, 6, 2, 11, 3][i % 7];
        rect(x, 898, w, 39, 0, ink);
        x += w + 5;
      }
      describe(
        name +
          " · " +
          games.count +
          " games · " +
          films.count +
          " ScreenFile titles · " +
          days +
          " active days · " +
          xp +
          " XP",
      );
      msg(note);
      set(true);
    }
    draw().catch(() => {
      if (live) msg("Passport unavailable. Try refreshing.");
    });
    return () => {
      live = false;
    };
  }, [uid, name, handle, photo, days, effect, refresh]);
  return (
    <main className="terminal folio">
      <div className="folioTop">
        <a href="#dashboard">
          <ArrowLeft size={17} />
          Dashboard
        </a>
        {uid === founder && (
          <button onClick={() => enter(true)}>
            <LockKeyhole size={16} />
            Private room
          </button>
        )}
      </div>
      <div className="folioGrid">
        <div className="folioCard">
          <canvas
            width="1440"
            height="960"
            ref={card}
            aria-label={summary || "SaveFile Passport"}
          />
          {!ready && (
            <span>{error ? "Card unavailable" : "Preparing passport…"}</span>
          )}
        </div>
        <div className="folioInfo">
          <small>SAVEFILE　 /　 DIGITAL ID</small>
          <h1>Player passport</h1>
          <p>
            Your dashboard artwork, collection and activity on one shareable
            card.
          </p>
          <div className="folioActions">
            <button
              className="primary"
              disabled={!ready}
              onClick={() => {
                const a = document.createElement("a");
                a.href = card.current!.toDataURL();
                a.download = "SaveFile-Passport.png";
                a.click();
              }}
            >
              <Download size={17} />
              Download PNG
            </button>
            <a href="#dashboard">Edit on dashboard ↗</a>
          </div>
          {error && (
            <p role="status">
              {error}{" "}
              <button onClick={() => retry((x) => x + 1)}>Refresh</button>
            </p>
          )}
        </div>
      </div>
      <section className="portraitShelf">
        <h2>Motion portraits</h2>
        <p>
          Choose your portrait for the dashboard and passport. Your original
          photo stays saved.
        </p>
        <div className="motionGrid">
          {["Original", "Ace", "Nova", "Echo", "Hex", "Captain", "Orbit"].map(
            (title, i) => (
              <button
                key={i}
                disabled={busy || (!!i && days < 1 + (i - 1) * 4)}
                aria-pressed={effect === i}
                onClick={async () => {
                  lock(true);
                  const r = await supabase!.rpc("motion_avatar", { choice: i });
                  lock(false);
                  if (r.error) msg(r.error.message);
                  else equip(i);
                }}
              >
                <span className={i ? "floatFace motion" + i : ""}>
                  <img
                    src={i ? face(i) : photo || "/savefile-512.png"}
                    alt=""
                  />
                </span>
                {i && days < 1 + (i - 1) * 4
                  ? "Day " + (1 + (i - 1) * 4)
                  : title}
              </button>
            ),
          )}
        </div>
      </section>
      {uid === founder && room && (
        <PrivateRoom
          leave={() => {
            enter(false);
            if (location.hash === "#passport/room")
              location.replace("#passport");
          }}
        />
      )}
    </main>
  );
}
