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
      const [games, films, banner] = await Promise.all([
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
      rect(48, 44, 368, 68, 34, "#071918dc");
      print("SAVEFILE  /  PASSPORT", 80, 89, 24, mint, 302, 700, true);
      rect(0, 460, 1440, 500, 0, paper);
      rect(55, 337, 240, 240, 120, paper);
      c.save();
      c.beginPath();
      c.arc(175, 457, 110, 0, Math.PI * 2);
      c.clip();
      const av = cropRect(avatar.width, avatar.height, 1);
      c.drawImage(avatar, av.x, av.y, av.width, av.height, 65, 347, 220, 220);
      c.restore();
      print(uid === founder ? "♛  FOUNDER" : "MEMBER", 330, 427, 33, "#ffe09a");
      print(name, 330, 551, 74, ink, 1030, 850);
      print(
        handle ? "@" + handle : "PLAYER",
        332,
        610,
        34,
        "#31685b",
        995,
        600,
      );
      c.beginPath();
      c.setLineDash([12, 10]);
      c.moveTo(0, 667);
      c.lineTo(1440, 667);
      c.strokeStyle = "#678a7d88";
      c.lineWidth = 3;
      c.stroke();
      c.setLineDash([]);
      const totals = [games.count, films.count, days, xp];
      ["GAMES", "SCREENFILE", "ACTIVE DAYS", "XP"].forEach((title, i) => {
        const x = 64 + i * 346;
        print(title, x, 742, 25, "#326456", 290, 750, true);
        print(String(totals[i] ?? "—"), x, 830, 72, ink, 290, 850);
      });
      rect(0, 878, 1440, 82, 0, ink);
      print(
        "SF   /   " + uid.slice(0, 8).toUpperCase(),
        65,
        931,
        26,
        mint,
        560,
        700,
        true,
      );
      print(
        "SAVEFILE     ✦     MEMBER EDITION",
        885,
        930,
        24,
        paper,
        490,
        700,
        true,
      );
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
          <small>SAVEFILE　 /　 MEMBER ID</small>
          <h1>My passport</h1>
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
      {uid === founder && room && <PrivateRoom leave={() => {enter(false);if(location.hash==="#passport/room")location.replace("#passport")}} />}
    </main>
  );
}
