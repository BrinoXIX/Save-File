import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Download, Rotate3D, Ticket } from "lucide-react";
import { useRows } from "./Archive";
import { founder } from "./Circle";
import { cropRect } from "./cropMath.mjs";
import "./cinema-pass.css";

type Member = {
  uid: string;
  name: string;
  handle: string;
  photo: string;
  days: number;
  xp: number;
};
async function loadImage(url: string) {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.referrerPolicy = "no-referrer";
  image.src = url;
  try {
    await image.decode();
    return image;
  } catch {
    return null;
  }
}
function printTicket(
  canvas: HTMLCanvasElement,
  member: Member,
  counts: number[],
  scene: HTMLImageElement | null,
  avatar: HTMLImageElement | null,
) {
  const c = canvas.getContext("2d")!;
  const ink = "#24151a",
    paper = "#fff1d5",
    coral = "#ff805c";
  const serial = member.uid.slice(0, 8).toUpperCase();
  const text = (
    label: string,
    x: number,
    y: number,
    size: number,
    max: number,
    color = ink,
    mono = false,
  ) => {
    c.fillStyle = color;
    const font = () => {
      c.font =
        "800 " + size + "px " + (mono ? "monospace" : "system-ui,sans-serif");
    };
    font();
    while (size > 38 && c.measureText(label).width > max) {
      size -= 2;
      font();
    }
    if (c.measureText(label).width > max) {
      const chars = Array.from(label);
      while (chars.length && c.measureText(chars.join("") + "…").width > max)
        chars.pop();
      label = chars.join("") + "…";
    }
    c.fillText(label, x, y, max);
  };
  function paint(
    img: HTMLImageElement,
    x: number,
    y: number,
    w: number,
    h: number,
  ) {
    const src = cropRect(img.naturalWidth, img.naturalHeight, w / h);
    c.drawImage(img, src.x, src.y, src.width, src.height, x, y, w, h);
  }
  c.clearRect(0, 0, 1440, 828);
  c.save();
  c.beginPath();
  c.roundRect(0, 0, 1440, 828, 38);
  c.clip();
  c.fillStyle = paper;
  c.fillRect(0, 0, 1440, 828);
  c.fillStyle = ink;
  c.fillRect(0, 0, 1140, 328);
  if (scene) paint(scene, 0, 0, 1140, 328);
  const shade = c.createLinearGradient(0, 0, 1100, 310);
  shade.addColorStop(0, "#170912fa");
  shade.addColorStop(1, "#23091850");
  c.fillStyle = shade;
  c.fillRect(0, 0, 1140, 328);
  text("SCREENFILE   /   CINEMA", 58, 93, 40, 960, coral, true);
  text("Passport", 49, 232, 136, 750, paper);
  c.fillStyle = paper;
  c.beginPath();
  c.arc(936, 306, 138, 0, Math.PI * 2);
  c.fill();
  c.save();
  c.beginPath();
  c.arc(936, 306, 127, 0, Math.PI * 2);
  c.clip();
  if (avatar) paint(avatar, 809, 179, 254, 254);
  else {
    c.fillStyle = coral;
    c.fillRect(809, 179, 254, 254);
    text("SF", 874, 340, 86, 142);
  }
  c.restore();
  text(member.name || "Member", 52, 454, 84, 740);
  text(
    member.handle ? "@" + member.handle : "ScreenFile member",
    58,
    526,
    39,
    1000,
    ink,
    true,
  );
  c.fillStyle = "#cab69d";
  c.fillRect(58, 588, 1018, 3);
  ["MOVIES", "SERIES", "FINISHED"].forEach((label, i) => {
    const x = 58 + 341 * i;
    text(label, x, 660, 34, 310, ink, true);
    text(String(counts[i]), x, 765, 84, 312);
  });
  c.fillStyle = coral;
  c.fillRect(1140, 0, 300, 828);
  c.save();
  c.translate(1440, 0);
  c.rotate(Math.PI / 2);
  text("ADMIT ONE", 58, 105, 69, 446);
  text(serial, 551, 99, 38, 238, ink, true);
  let x = 62;
  for (const n of serial.repeat(4)) {
    const v = parseInt(n, 16) || 0;
    c.fillStyle = ink;
    c.fillRect(x, 139, 3 + (v % 5), 76);
    c.fillRect(x + 10, 139, 2 + (v % 7), 76);
    x += 22;
  }
  text(
    member.uid === founder ? "FOUNDER" : "MEMBER",
    60,
    268,
    34,
    300,
    ink,
    true,
  );
  text("SCREEN 01", 552, 268, 34, 245, ink, true);
  c.restore();
  c.strokeStyle = ink;
  c.lineWidth = 3;
  c.setLineDash([12, 14]);
  c.beginPath();
  c.moveTo(1140, 0);
  c.lineTo(1140, 828);
  c.stroke();
  c.globalCompositeOperation = "destination-out";
  for (const y of [0, 828]) {
    c.beginPath();
    c.arc(1140, y, 36, 0, 2 * Math.PI);
    c.fill();
  }
  c.restore();
}

export default function CinemaPassport(member: Member) {
  const { uid, name, handle, photo, days, xp } = member;
  const { rows, loading, error, refresh } = useRows(
    "screenfile_titles",
    "updated_at",
    "id,kind,status,rating",
    uid,
  );
  const movies = rows.filter((r) => r.kind === "movie").length,
    series = rows.length - movies,
    finished = rows.filter((r) => r.status === "completed").length;
  const scores = rows.filter((r) => typeof r.rating === "number");
  const average = scores.length
    ? (scores.reduce((n, r) => n + r.rating, 0) / scores.length).toFixed(1) +
      "/10"
    : "Unrated";
  const canvas = useRef<HTMLCanvasElement>(null);
  const [back, flip] = useState(false),
    [ready, setReady] = useState(false),
    [failed, fail] = useState(false),
    [version, retry] = useState(0);
  useEffect(() => {
    let active = true;
    setReady(false);
    fail(false);
    if (loading || error) return;
    Promise.all([
      loadImage("/cinema.webp"),
      loadImage(photo || "/screenfile-512.png"),
    ])
      .then(([scene, avatar]) => {
        if (!active || !canvas.current) return;
        printTicket(
          canvas.current,
          member,
          [movies, series, finished],
          scene,
          avatar,
        );
        setReady(true);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [
    uid,
    name,
    handle,
    photo,
    movies,
    series,
    finished,
    loading,
    error,
    version,
  ]);
  function download() {
    if (!ready || !canvas.current) return;
    canvas.current.toBlob((blob) => {
      if (!blob) {
        fail(true);
        return;
      }
      const link = document.createElement("a");
      link.download = "ScreenFile-Passport.png";
      link.href = URL.createObjectURL(blob);
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    });
  }
  return (
    <main className="cinemaPassportPage">
      <nav aria-label="Passport navigation">
        <a href="#screenfile">
          <ArrowLeft size={17} />
          My cinema
        </a>
        <a href="#passport">SaveFile Passport ↗</a>
      </nav>
      <div className="boxOffice">
        <div className="ticketHolder">
          <div className="cinemaFlip" data-back={back}>
            <canvas
              aria-hidden={back}
              role="img"
              aria-label={
                name +
                "’s ScreenFile passport, " +
                movies +
                " movies, " +
                series +
                " series and " +
                finished +
                " completed titles"
              }
              width={1440}
              height={828}
              ref={canvas}
            />
            <div className="ticketReverse" aria-hidden={!back}>
              <strong>Behind the scenes</strong>
              <dl>
                {[
                  [
                    "Watchlist",
                    rows.filter((r) => r.status === "watchlist").length,
                  ],
                  [
                    "Watching",
                    rows.filter((r) => r.status === "watching").length,
                  ],
                  ["On hold", rows.filter((r) => r.status === "hold").length],
                  ["Avg. rating", average],
                  ["Active days", days],
                  ["Account XP", xp],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
          {!ready && !failed && !error && (
            <span role="status">Printing your ticket…</span>
          )}
        </div>
        <section>
          <small>
            <Ticket size={20} /> ScreenFile
          </small>
          <h1>Cinema passport</h1>
          {error || failed ? (
            <p role="alert">
              Couldn’t prepare your ticket.{" "}
              <button onClick={() => (error ? refresh() : retry((n) => n + 1))}>
                Try again
              </button>
            </p>
          ) : (
            <>
              <p>
                Flip your ticket for viewing stats and XP. Download the front as
                a PNG to share your collection totals.
              </p>
              <div className="stubControls">
                <button disabled={!ready} onClick={() => flip(!back)}>
                  <Rotate3D size={18} />
                  {back ? "Show front" : "Flip ticket"}
                </button>
                <button disabled={!ready} onClick={download}>
                  <Download size={18} />
                  Download PNG
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
