import { useEffect, useRef, useState } from "react";
import { supabase } from "./supabase";
import { founder } from "./Circle";
import { cropRect } from "./cropMath.mjs";
import PrivateRoom from "./PrivateRoom";
import { Download, Rotate3D, LockKeyhole } from "lucide-react";
import "./passport.css";
const db = supabase!;
async function picture(src: string) {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = src;
  await img.decode();
  return img;
}
export function Passport({
  uid,
  name,
  handle,
  photo,
  cinema = false,
}: {
  uid: string;
  name: string;
  handle: string;
  photo: string;
  cinema?: boolean;
}) {
  const [back, flip] = useState(false),
    [error, notice] = useState(""),
    [ready, ok] = useState(false),
    [stats, set] = useState<[string, number][]>([]),
    [tick, retry] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null),
    label = cinema ? "ScreenFile" : "SaveFile";
  const inRoom =
    uid === founder && !cinema && location.hash === "#passport/room";
  useEffect(() => {
    if (inRoom) return;
    let live = true;
    ok(false);
    notice("");
    flip(false);
    async function render() {
      const count = (table: string, kind?: string) => {
        const q = db
          .from(table)
          .select("*", { count: "exact", head: true })
          .eq("user_id", uid);
        return kind ? q.eq("kind", kind) : q;
      };
      const [a, b, c, art] = await Promise.all([
        count(
          cinema ? "screenfile_titles" : "savefile_games",
          cinema ? "movie" : undefined,
        ),
        count("screenfile_titles", cinema ? "tv" : undefined),
        cinema
          ? db
              .from("screenfile_titles")
              .select("*", { count: "exact", head: true })
              .eq("user_id", uid)
              .eq("status", "completed")
          : count("savefile_games").eq("data->>status", "completed"),
        db
          .from("sf_banners")
          .select("settings")
          .eq("member", uid)
          .eq("slot", "dashboard")
          .maybeSingle(),
      ]);
      if (!live) return;
      if (a.error || b.error || c.error || art.error) throw Error();
      const totals: [string, number][] = [
        [cinema ? "MOVIES" : "GAMES", a.count || 0],
        [cinema ? "SERIES" : "SCREENFILE", b.count || 0],
        ["FINISHED", c.count || 0],
      ];
      set(totals);
      const cfg = art.data?.settings || {};
      const [cover, face] = await Promise.all([
        picture(cfg.background || (cinema?"/coast.webp":"/ridge.webp")).catch(() =>
          picture((cinema?"/coast.webp":"/ridge.webp")),
        ),
        picture(photo || "/" + label.toLowerCase() + "-512.png").catch(
          () => null,
        ),
      ]);
      if (!live) return;
      const g = canvas.current!.getContext("2d")!,
        ink = cinema ? "#1b112b" : "#211811",
        accent = cinema ? "#ebccff" : "#ffcf8c";
      const block = (
        color: string,
        x: number,
        y: number,
        w: number,
        h: number,
      ) => {
        g.fillStyle = color;
        g.fillRect(x, y, w, h);
      };
      const text = (
        v: string,
        x: number,
        y: number,
        sz: number,
        color = "#fff",
        width = 1050,
      ) => {
        g.fillStyle = color;
        g.font = "900 " + sz + "px system-ui";
        g.fillText(v, x, y, width);
      };
      block(ink, 0, 0, 1200, 738);
      const band = g.createLinearGradient(0, 0, 1150, 0);
      band.addColorStop(0, accent);
      band.addColorStop(1, cinema ? "#b097ff" : "#ff8355");
      g.fillStyle = band;
      g.fillRect(0, 0, 1200, 738);
      const code = (cinema ? "CF" : "SF") + "-" + uid.slice(0, 8).toUpperCase();
      if (cinema) {
        block(ink, 38, 112, 1124, 387);
        for (let x = 60; x < 1150; x += 50) {
          block(accent, x, 122, 25, 16);
          block(accent, x, 471, 25, 16);
        }
      } else {
        block("#d9572c", 0, 108, 1200, 390);
        for (let i = 0; i < 18; i++) {
          g.fillStyle = ink;
          g.beginPath();
          g.moveTo(360 + i * 60, 498);
          g.lineTo(540 + i * 60, 108);
          g.lineTo(552 + i * 60, 108);
          g.lineTo(372 + i * 60, 498);
          g.fill();
        }
      }
      const r = cropRect(
        cover.width,
        cover.height,
        cinema ? 1078 / 316 : 1040 / 390,
        (cfg.zoom || 100) / 100,
        cfg.x ?? 50,
        cfg.y ?? 50,
      );
      g.drawImage(
        cover,
        r.x,
        r.y,
        r.width,
        r.height,
        cinema ? 61 : 0,
        cinema ? 147 : 108,
        cinema ? 1078 : 1040,
        cinema ? 316 : 390,
      );
      const fade = g.createLinearGradient(0, 0, 1080, 0);
      fade.addColorStop(0, "#09061bd6");
      fade.addColorStop(0.63, "#09061b86");
      fade.addColorStop(1, "#09061b11");
      g.fillStyle = fade;
      g.fillRect(
        cinema ? 61 : 0,
        cinema ? 147 : 108,
        cinema ? 1078 : 1040,
        cinema ? 316 : 390,
      );
      text(label, 55, 76, 55, ink);
      text(
        cinema ? "CINEMA   /   MEMBER ID" : "PLAYER   /   ID",
        750,
        69,
        31,
        ink,
        385,
      );
      block(accent, 94, 194, 220, 220);
      if (face) g.drawImage(face, 100, 200, 208, 208);
      else text(name[0], 145, 350, 144, ink);
      text(
        uid === founder ? "✦   FOUNDER" : "◆   MEMBER",
        355,
        246,
        29,
        accent,
      );
      text(name, 350, 333, 78, "white", 650);
      text("@" + (handle || "member"), 355, 390, 34, "white", 655);
      totals.forEach(([title, n], i) => {
        text(title, 60 + 380 * i, 550, 23, ink);
        text(String(n).padStart(3, "0"), 55 + 380 * i, 620, 62, ink);
      });
      block(ink, 54, 642, 1092, 3);
      text(code, 55, 700, 29, ink);
      if (cinema) {
        for (let i = 0; i < 72; i++)
          block(
            ink,
            766 + i * 5,
            669,
            1 + (uid.charCodeAt(i % uid.length) % 4),
            35,
          );
      } else
        for (let i = 0; i < 18; i++)
          for (let j = 0; j < 2; j++)
            if ((i + j) % 2 === 0)
              block(ink, 784 + i * 20, 666 + j * 20, 20, 20);
      ok(true);
    }
    void render().catch(() => {
      if (live) notice("Could not prepare this card.");
    });
    return () => {
      live = false;
    };
  }, [uid, cinema, name, handle, photo, tick, inRoom]);
  if (inRoom)
    return (
      <PrivateRoom
        leave={() => {
          if (location.hash === "#passport/room") location.replace("#passport");
        }}
      />
    );
  return (
    <main className="terminal pageV idPage" data-film={cinema}>
      <div className="flipCase">
        <div data-back={back}>
          <canvas
            width="1200"
            height="738"
            aria-label={name + " " + label + " ID card"}
            ref={canvas}
          />
          <div className="idBack">
            <b>
              {label} / {handle || name}
            </b>
            <strong>
              {(cinema ? "CF" : "SF") + "-" + uid.slice(0, 8).toUpperCase()}
            </strong>
            {stats.map(([l, n]) => (
              <span key={l}>
                {l}　{n}
              </span>
            ))}
          </div>
        </div>
      </div>
      <section>
        <small>MEMBER IDENTIFICATION</small>
        <h1>{cinema ? "Cinema ID" : "Player ID"}</h1>
        <p>
          {ready
            ? stats.map(([l, n]) => n + " " + l.toLowerCase()).join("　·　")
            : error || "Preparing card…"}
        </p>
        {error && <button onClick={() => retry(tick + 1)}>Retry</button>}
        <div className="padTools">
          <button disabled={!ready} onClick={() => flip(!back)}>
            <Rotate3D size={17} />
            Flip
          </button>
          <button
            className="goRed"
            disabled={!ready}
            onClick={() => {
              const a = document.createElement("a");
              a.href = canvas.current!.toDataURL();
              a.download = label + "-ID.png";
              a.click();
            }}
          >
            <Download size={18} />
            Save PNG
          </button>
        </div>
        <a href={cinema ? "#passport" : "#screenfile/passport"}>
          {cinema ? "Player ID" : "Cinema ID"} ↗
        </a>
        <a href="#dashboard">Edit banner &amp; profile ↗</a>
        {uid === founder && !cinema && (
          <div className="padTools">
            <a href="#passport/room">
              <LockKeyhole size={16} />
              Private room
            </a>
          </div>
        )}
      </section>
    </main>
  );
}
