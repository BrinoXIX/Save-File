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
    label = cinema ? "ScreenFile" : "SaveFile",
    reels = location.hash === "#passport/reels";
  const inRoom =
    uid === founder && !cinema && (reels || location.hash === "#passport/room");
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
          : count("sf_tracks"),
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
        [cinema ? "FINISHED" : "TRACKS", c.count || 0],
      ];
      set(totals);
      const cfg = art.data?.settings || {};
      const [cover, face] = await Promise.all([
        picture(cfg.background || "/webcity.webp").catch(() =>
          picture("/webcity.webp"),
        ),
        picture(photo || "/" + label.toLowerCase() + "-512.png").catch(
          () => null,
        ),
      ]);
      if (!live) return;
      const g = canvas.current!.getContext("2d")!,
        ink = cinema ? "#210d20" : "#06102c",
        accent = cinema ? "#ffb74a" : "#80beff";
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
      const r = cropRect(
        cover.width,
        cover.height,
        1200 / 410,
        (cfg.zoom || 100) / 100,
        cfg.x ?? 50,
        cfg.y ?? 50,
      );
      g.drawImage(cover, r.x, r.y, r.width, r.height, 0, 0, 1200, 410);
      const fade = g.createLinearGradient(0, 0, 0, 410);
      fade.addColorStop(0, "#0009");
      fade.addColorStop(0.42, "#0001");
      fade.addColorStop(1, ink);
      g.fillStyle = fade;
      g.fillRect(0, 0, 1200, 410);
      block(cinema ? "#fd3744" : "#3360ff", 0, 0, 1200, 14);
      if (cinema)
        for (let x = 20; x < 1180; x += 55) block("#fff6d0", x, 33, 33, 17);
      text(label.toUpperCase(), 58, 117, 48);
      text(cinema ? "CINEMA CLUB" : "PLAYER ID", 880, 112, 28, accent);
      if (face) {
        g.save();
        g.beginPath();
        g.arc(152, 375, 98, 0, 2 * Math.PI);
        g.clip();
        g.drawImage(face, 54, 277, 196, 196);
        g.restore();
      }
      text(uid === founder ? "✦ FOUNDER" : "MEMBER", 290, 325, 25, accent);
      text(name, 285, 403, 71, "#fff", 840);
      text("@" + (handle || "member"), 290, 455, 31);
      totals.forEach(([title, n], i) => {
        text(title, 60 + 380 * i, 556, 24, accent);
        text(String(n), 60 + 380 * i, 628, 57);
      });
      block("#ffffff55", 55, 662, 1090, 2);
      text(
        "PRIVATE EDITION    /    " +
          label.toUpperCase() +
          "    •    " +
          (cinema ? "02" : "01"),
        55,
        709,
        21,
        accent,
      );
      for (let i = 0; i < 56; i++)
        block("#fff", 855 + i * 5, 685, 1 + ((i * 7) % 4), 30);
      ok(true);
    }
    void render().catch(() => {
      if (live) notice("Could not prepare this passport.");
    });
    return () => {
      live = false;
    };
  }, [uid, cinema, name, handle, photo, tick, inRoom]);
  if (inRoom)
    return (
      <PrivateRoom
        key={String(reels)}
        reels={reels}
        leave={() => {
          if (["#passport/reels", "#passport/room"].includes(location.hash))
            location.replace("#passport");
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
            aria-label={name + " " + label + " passport"}
            ref={canvas}
          />
          <div className="idBack">
            <b>
              {label} / {handle || name}
            </b>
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
        <h1>{label} passport</h1>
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
              a.download = label + "-passport.png";
              a.click();
            }}
          >
            <Download size={18} />
            Save PNG
          </button>
        </div>
        <a href={cinema ? "#passport" : "#screenfile/passport"}>
          {cinema ? "SaveFile" : "ScreenFile"} passport ↗
        </a>
        <a href="#dashboard">Edit banner &amp; profile ↗</a>
        {uid === founder && !cinema && (
          <div className="padTools">
            <a href="#passport/room">
              <LockKeyhole size={16} />
              Private room
            </a>
            <a href="#passport/reels">My reels</a>
          </div>
        )}
      </section>
    </main>
  );
}
