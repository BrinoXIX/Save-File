import { useState, useRef, useEffect } from "react";
import { Dices, Plus, ArrowUpRight } from "lucide-react";
import { appFetch } from "./data";
import { fetchGames, remember } from "./gameCache";
import { validateGame } from "./validate.mjs";
import type { Game } from "./Library";

const systems = {
  1: "PC",
  2: "PlayStation",
  3: "Xbox",
  4: "iOS",
  7: "Nintendo",
  8: "Android",
};
const genres = {
  4: "Action",
  3: "Adventure",
  5: "RPG",
  10: "Strategy",
  2: "Shooter",
  7: "Puzzle",
  1: "Racing",
  15: "Sports",
  51: "Indie",
};
type PickGame = Game & { slug: string; art: string; steam: string };
const names = (items?: { name: string }[]) =>
  items
    ?.map((x) => x.name)
    .filter(Boolean)
    .join(", ") || "";
const normalize = (name: string) =>
  name.trim().toLowerCase().replace(/[™®]/g, "");
async function rawg(query: string, signal: AbortSignal) {
  const response = await appFetch("/api/rawg?" + query, { signal });
  const data = await response.json();
  if (!response.ok)
    throw Error(data.error || "RAWG is unavailable. Try again.");
  return data;
}
function getSteam(stores?: { url?: string }[]) {
  for (const store of stores || []) {
    const id = store.url?.match(
      /^https?:\/\/store\.steampowered\.com\/app\/(\d+)/i,
    )?.[1];
    if (id) return "https://cdn.akamai.steamstatic.com/steam/apps/" + id + "/";
  }
  return "";
}
function Artwork({ game }: { game: PickGame }) {
  const [steam, setSteam] = useState(game.steam);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (game.steam) return;
    const controller = new AbortController();
    rawg("id=" + game.rawgId + "&stores=1", controller.signal)
      .then((d) => setSteam(getSteam(d.results)))
      .catch(() => {});
    return () => controller.abort();
  }, [game.steam, game.rawgId]);
  return (
    <div className="pickPoster">
      <img
        src={steam && !failed ? steam + "library_600x900.jpg" : game.poster}
        alt={game.title + " cover"}
        onError={() => setFailed(true)}
      />
      {steam && (
        <img
          className="pickLogo"
          src={steam + "logo.png"}
          alt=""
          onError={(e) => (e.currentTarget.hidden = true)}
        />
      )}
    </div>
  );
}
export default function Discover({ uid }: { uid: string }) {
  const [platform, system] = useState(""),
    [genre, choose] = useState("");
  const [pick, show] = useState<PickGame>(),
    [busy, setBusy] = useState(""),
    [error, warn] = useState(""),
    [expanded, expand] = useState(false);
  const seen = useRef(new Set<number>()),
    request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  async function roll() {
    if (busy) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy("roll");
    warn("");
    try {
      const query = "discover=1&" + new URLSearchParams({ platform, genre });
      const [library, list] = await Promise.all([
        fetchGames(uid),
        rawg(query, controller.signal),
      ]);
      const ids = new Set(library.map((g) => g.rawgId)),
        titles = new Set(library.map((g) => normalize(g.title)));
      let candidates: { id: number; name: string }[] = list.results;
      for (let page = 0; page < 2; page++) {
        if (page)
          candidates = (await rawg(query + "&first=1", controller.signal))
            .results;
        const pool = candidates.filter(
          (g) =>
            !ids.has(g.id) &&
            !titles.has(normalize(g.name)) &&
            !seen.current.has(g.id),
        );
        for (let attempt = 0; attempt < 2 && pool.length; attempt++) {
          const [choice] = pool.splice(
            Math.floor(Math.random() * pool.length),
            1,
          );
          const d = await rawg("id=" + choice.id, controller.signal);
          const synopsis = (
            d.description_raw ||
            d.description?.replace(/<[^>]*>/g, " ") ||
            ""
          ).trim();
          const developer = names(d.developers),
            platforms = names(
              d.platforms?.map(
                (x: { platform: { name: string } }) => x.platform,
              ),
            );
          if (
            !synopsis ||
            !developer ||
            !platforms ||
            !d.background_image ||
            !d.released ||
            !d.name ||
            d.id !== choice.id ||
            titles.has(normalize(d.name))
          )
            continue;
          seen.current.add(d.id);
          expand(false);
          show({
            id: "",
            rawgId: d.id,
            title: d.name,
            poster: d.background_image,
            art: d.background_image_additional || d.background_image,
            developer,
            platform: platforms,
            release: d.released,
            genre: names(d.genres),
            synopsis,
            slug: d.slug,
            steam: getSteam(d.stores),
            status: "backlog",
            rating: null,
          });
          return;
        }
      }
      warn("No fresh matches this time. Try again or broaden your filters.");
    } catch (e) {
      warn(
        e instanceof Error ? e.message : "Could not load a pick. Try again.",
      );
    } finally {
      setBusy("");
    }
  }
  async function save(g: PickGame) {
    if (busy) return;
    setBusy("save");
    warn("");
    try {
      const rows = await fetchGames(uid);
      const existing = rows.find(
        (x) =>
          x.rawgId === g.rawgId || normalize(x.title) === normalize(g.title),
      );
      if (existing) {
        show({ ...g, id: existing.id });
        return;
      }
      const { art, steam, slug, ...game } = g;
      const record = validateGame({
        ...game,
        id: crypto.randomUUID(),
        synopsis: game.synopsis.slice(0, 10000),
        platform: game.platform?.slice(0, 500),
      });
      const response = await appFetch("/api/games", {
        method: "POST",
        body: JSON.stringify(record),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error);
      remember(uid, [result, ...rows]);
      show({ ...g, id: result.id });
    } catch (e) {
      warn(e instanceof Error ? e.message : "Could not save the game.");
    } finally {
      setBusy("");
    }
  }
  return (
    <main className="drawPage">
      <nav className="pickSwitch" aria-label="Discover"><a href="#discover" aria-current="page">Games</a><a href="#screenfile/discover">Movies &amp; series</a></nav>
      <section className="drawHead">
        <Dices className="drawMark" aria-hidden="true" />
        <small>SAVEFILE　 /　 DISCOVER</small>
        <h1>What should I play next?</h1>
        <p>Draw a random game from RAWG. We’ll skip titles in your library.</p>
        <div className="drawTools">
          <select
            aria-label="Platform"
            value={platform}
            onChange={(e) => system(e.target.value)}
            disabled={!!busy}
          >
            <option value="">Any platform</option>
            {Object.entries(systems).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <select
            aria-label="Genre"
            value={genre}
            onChange={(e) => choose(e.target.value)}
            disabled={!!busy}
          >
            <option value="">Any genre</option>
            {Object.entries(genres).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <button disabled={!!busy} onClick={roll}>
            <Dices
              aria-hidden="true"
              className={busy === "roll" ? "spin" : ""}
            />
            {busy === "roll"
              ? "Finding a game…"
              : pick
                ? "Roll again"
                : "Generate a game"}
          </button>
        </div>
      </section>
      {error && <p role="alert">{error}</p>}
      <div role="status">
        {busy === "roll"
          ? "Looking through RAWG…"
          : pick && (
              <article className="drawResult" key={pick.rawgId}>
                <img className="drawScene" src={pick.art} alt="" />
                <Artwork game={pick} />
                <div className="drawCopy">
                  <small>{pick.genre}</small>
                  <h2>{pick.title}</h2>
                  <dl>
                    {[
                      ["Developer", pick.developer],
                      [
                        "Released",
                        new Date(
                          pick.release + "T00:00:00Z",
                        ).toLocaleDateString("en-GB", {
                          timeZone: "UTC",
                          dateStyle: "long",
                        }),
                      ],
                      ["Platforms", pick.platform],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <p>
                    {expanded || pick.synopsis.length <= 420
                      ? pick.synopsis
                      : pick.synopsis.slice(0, 420) + "…"}{" "}
                    {pick.synopsis.length > 420 && (
                      <button
                        className="drawRead"
                        aria-expanded={expanded}
                        onClick={() => expand(!expanded)}
                      >
                        {expanded ? "Show less" : "Read more"}
                      </button>
                    )}
                  </p>
                  <div className="drawTools">
                    {pick.id ? (
                      <a href={"#games/" + pick.id}>View in library ↗</a>
                    ) : (
                      <button disabled={!!busy} onClick={() => save(pick)}>
                        <Plus size={18} />
                        {busy === "save" ? "Saving…" : "Add to backlog"}
                      </button>
                    )}
                    <a
                      href={
                        "https://rawg.io/games/" + encodeURIComponent(pick.slug)
                      }
                      target="_blank"
                      rel="noreferrer"
                    >
                      View on RAWG <ArrowUpRight size={16} />
                    </a>
                  </div>
                </div>
              </article>
            )}
      </div>
      <a href="https://rawg.io" target="_blank" rel="noreferrer">
        Game data by RAWG ↗
      </a>
    </main>
  );
}
