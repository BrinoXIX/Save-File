import { sprite, spriteName } from "./Sprites";
import { useEffect, useRef, useState } from "react";
import { supabase } from "./supabase";
import { founder } from "./Circle";
import "./solstice.css";
import "./passport.css";
import { cropRect } from "./cropMath.mjs";
import {
  LockKeyhole,
  Download,
  ArrowLeft,
  Rotate3D,
  Medal,
} from "lucide-react";
import PrivateRoom from "./PrivateRoom";
async function image(src: string) {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.referrerPolicy = "no-referrer";
  img.src = src;
  await img.decode();
  return img;
}
export function face(n: number) {
  return sprite(35 + n);
}
export function Passport({
  uid,
  name,
  handle,
  photo,
  days,
  xp,
  effect,
  equip,
}: {
  uid: string;
  name: string;
  handle: string;
  photo: string;
  days: number;
  xp: number;
  effect: number;
  equip: (n: number) => void;
}) {
  const [back, flip] = useState(false);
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

      const gold = "#ffce46",
        paper = "#fff8e6",
        ink = "#201e21";
      rect(0, 0, 1440, 960, 0, ink);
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
      shade.addColorStop(0, "#140f13aa");
      shade.addColorStop(0.52, "#140f1300");
      shade.addColorStop(1, "#140f1390");
      c.fillStyle = shade;
      c.fillRect(0, 0, 1440, 460);
      print("SaveFile", 58, 95, 60, paper, 540, 950);
      print(
        "SF  /  " + uid.slice(0, 8).toUpperCase(),
        860,
        87,
        31,
        paper,
        350,
        800,
        true,
      );
      rect(0, 460, 1440, 500, 0, paper);
      rect(1230, 0, 210, 960, 0, gold);
      for (let i = 0; i < 14; i++) rect(1390, 25 + i * 67, 28, 40, 6, ink);
      c.save();
      c.translate(1282, 206);
      c.rotate(Math.PI / 2);
      print("PASSPORT", 0, 0, 94, ink, 680, 950);
      c.restore();
      c.strokeStyle = ink;
      c.lineWidth = 6;
      for (const rx of [49, 20]) {
        c.beginPath();
        c.ellipse(1308, 105, rx, 49, 0, 0, Math.PI * 2);
        c.stroke();
      }
      rect(1261, 102, 94, 6, 0, ink);
      rect(53, 344, 296, 296, 148, paper);
      c.save();
      c.beginPath();
      c.arc(201, 492, 136, 0, Math.PI * 2);
      c.clip();
      const av = cropRect(avatar.width, avatar.height, 1);
      c.drawImage(avatar, av.x, av.y, av.width, av.height, 65, 356, 272, 272);
      c.restore();
      rect(375, 370, 260, 64, 32, gold);
      print(
        uid === founder ? "♛  FOUNDER" : "✦  MEMBER",
        405,
        414,
        32,
        ink,
        207,
        850,
        true,
      );
      print(name, 375, 555, 81, ink, 790, 900);
      print(
        handle ? "@" + handle : "PLAYER",
        380,
        618,
        36,
        "#65594d",
        780,
        650,
      );
      const totals = [games.count, films.count, days, xp];
      rect(56, 668, 1110, 3, 0, "#cabfab");
      ["GAMES", "SCREENFILE", "ACTIVE DAYS", "TOTAL XP"].forEach((label, i) => {
        const x = 60 + i * 284;
        print(label, x, 727, 27, "#6a5649", 270, 750, true);
        print(String(totals[i] ?? "—"), x, 812, 67, ink, 260, 850);
      });
      print(
        "LEVEL " + (1 + Math.floor(xp / 250)),
        58,
        912,
        36,
        ink,
        205,
        850,
        true,
      );
      rect(291, 887, 867, 21, 10, "#dccfbb");
      if (xp % 250) rect(291, 887, (867 * (xp % 250)) / 250, 21, 10, "#d84a24");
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
  }, [uid, name, handle, photo, days, xp, effect, refresh]);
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
        <button
          className="flipStage"
          type="button"
          aria-pressed={back}
          aria-label={
            back
              ? "Level " +
                (1 + Math.floor(xp / 250)) +
                ", " +
                (250 - (xp % 250)) +
                " XP to next level, " +
                (20 - (days % 20)) +
                " active days to next frame. Show front"
              : (summary || "Passport") + " · Flip to see rewards"
          }
          onClick={() => flip(!back)}
          onPointerMove={(e) => {
            if (e.pointerType !== "mouse") return;
            const el = e.currentTarget,
              b = el.getBoundingClientRect();
            el.style.setProperty(
              "--ry",
              ((e.clientX - b.left) / b.width - 0.5) * 15 + "deg",
            );
            el.style.setProperty(
              "--rx",
              (0.5 - (e.clientY - b.top) / b.height) * 12 + "deg",
            );
          }}
          onPointerLeave={(e) => {
            e.currentTarget.style.removeProperty("--rx");
            e.currentTarget.style.removeProperty("--ry");
          }}
        >
          <span className="folioRotor">
            <span className="folioCard" aria-hidden={back}>
              <canvas
                width="1440"
                height="960"
                ref={card}
                aria-label={summary || "SaveFile Passport"}
              />
              {!ready && (
                <span>
                  {error ? "Card unavailable" : "Preparing passport…"}
                </span>
              )}
            </span>
            <span className="passReverse" aria-hidden={!back}>
              <span>
                <Medal /> REWARD RECORD
              </span>
              <strong>Level {1 + Math.floor(xp / 250)}</strong>
              <span>
                {250 - (xp % 250)} XP to level {2 + Math.floor(xp / 250)}
              </span>
              <span className="stampRow">
                {Array.from({ length: 5 }, (_, i) => (
                  <b key={i} data-earned={days % 20 >= 4 * (i + 1)}>
                    {20 * Math.floor(days / 20) + (i + 1) * 4}
                  </b>
                ))}
              </span>
              <span>{20 - (days % 20)} more active days for a new frame</span>
            </span>
          </span>
        </button>
        <div className="folioInfo">
          <small>SAVEFILE　 /　 MEMBER ID</small>
          <h1>Your passport</h1>
          <p>
            Flip the card to check your next reward. Download the front to share
            your collection stats.
          </p>
          <div className="folioActions">
            <button className="flipAction" onClick={() => flip(!back)}>
              <Rotate3D size={20} />
              {back ? "Show front" : "Flip card"}
            </button>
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
            <a href="#dashboard">Edit profile &amp; banner ↗</a>
            <a href="#screenfile/passport">ScreenFile Passport ↗</a>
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
          {[
            "Original",
            ...Array.from({ length: 6 }, (_, i) => spriteName(36 + i)),
          ].map((title, i) => (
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
                <img src={i ? face(i) : photo || "/savefile-512.png"} alt="" />
              </span>
              {i && days < 1 + (i - 1) * 4 ? "Day " + (1 + (i - 1) * 4) : title}
            </button>
          ))}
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
