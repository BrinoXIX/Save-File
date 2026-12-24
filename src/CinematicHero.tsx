import { useEffect, useState } from "react";
import { Plus, Info, Gamepad2, ChevronLeft, ChevronRight } from "lucide-react";
import { supabase } from "./supabase";
import { Backdrop, Studio, Picture } from "./BannerArt";
type Game = {
  id: string;
  title: string;
  poster: string;
  developer: string;
  release: string;
  status: string;
  synopsis?: string;
  genre?: string;
  rating?: number | null;
};
type Config = { gameId: string; logo: string };
const defaults: Config = { gameId: "", logo: "" };
function validUrl(value: string) {
  if (!value) return true;
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password;
  } catch {
    return false;
  }
}
function configFrom(value: any): Config {
  return value && typeof value === "object"
    ? {
        gameId: typeof value.gameId === "string" ? value.gameId : "",
        logo:
          typeof value.logo === "string" && validUrl(value.logo)
            ? value.logo
            : "",
      }
    : defaults;
}
export default function CinematicHero<T extends Game>({
  games,
  uid,
  banner,
  pending,
  isDemo,
  onAdd,
  onDetails,
}: {
  games: T[];
  uid?: string;
  banner?: unknown;
  pending?: boolean;
  isDemo: boolean;
  onAdd: () => void;
  onDetails: (game: T) => void;
}) {
  const [config, setConfig] = useState<Config>(() => configFrom(banner)),
    [ready, setReady] = useState(false),
    [notice, setNotice] = useState("");
  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (!supabase) {
        if (alive) setReady(true);
        return;
      }
      const { data, error } = await supabase.auth.getSession();
      if (alive) {
        if (!error) {
          setConfig(
            configFrom(data.session?.user.user_metadata?.savefile_banner),
          );
          setReady(true);
        } else
          setNotice("Banner settings could not sync. Refresh to try again.");
      }
    };
    void load();
    window.addEventListener("focus", load);
    return () => {
      alive = false;
      window.removeEventListener("focus", load);
    };
  }, []);
  const [selection, pick] = useState("");
  const pin =
    games.find((g) => g.id === config.gameId) ||
    games.find((g) => g.status === "playing") ||
    games[0];
  const game = games.find((g) => g.id === selection) || pin;
  const queue = [
    ...(pin ? [pin] : []),
    ...games.filter((g) => g.id !== pin?.id),
  ].slice(0, 5);
  const matches =
    game?.id === pin?.id && (!config.gameId || game?.id === config.gameId);
  const statuses: Record<string, string> = {
    playing: "Playing",
    completed: "Completed",
    backlog: "Backlog",
    hold: "On hold",
    wishlist: "Wishlist",
  };
  const logo = matches ? config.logo : "";
  const poster = game?.poster?.replace(
    "library_600x900_2x.jpg",
    "library_hero.jpg",
  );
  const index = games.findIndex((g) => g.id === game?.id);
  async function pinGame(id: string, logo: string) {
    if (!supabase) return;
    const saved = { gameId: id, logo: logo.startsWith("https://") ? logo : "" };
    const { error } = await supabase.auth.updateUser({
      data: { savefile_banner: saved },
    });
    if (error)
      throw Error("Could not update your featured game. Please retry.");
    setConfig(saved);
    setNotice("");
  }
  return (
    <>
      <div className="launchGrid galleryLaunch">
        {pending ? (
          <section className="gameBill coldGame" role="status">
            Opening collection…
          </section>
        ) : (
          <Studio
            uid={uid}
            key={game?.id || "empty"}
            slot={"game:" + game?.id}
            legacy={logo}
            disabled={!ready || !game || isDemo}
            onSave={(a) => pinGame(game.id, a.logo)}
          >
            {(a, edit, preview) => (
              <section
                className="gameBill"
                aria-label="Featured game"
                style={
                  {
                    "--coverSize": a.cover / 100,
                    "--markSize": a.mark / 100,
                  } as React.CSSProperties
                }
              >
                <Backdrop
                  art={a}
                  url={poster || "/lodge.webp"}
                  fallback={game?.poster}
                />
                {edit}
                {(a.poster || game?.poster) && (
                  <Picture
                    key={a.poster}
                    url={a.poster || game.poster}
                    fallback={game.poster}
                    className="gamePrint"
                  />
                )}
                <div className="gameStory">
                  <small>
                    <Gamepad2 size={19} />
                    {isDemo
                      ? "Preview"
                      : game
                        ? statuses[game.status]
                        : "Get started"}
                  </small>
                  <h2>
                    <Picture
                      key={a.logo}
                      url={a.logo}
                      alt={game?.title}
                      className="gameWord"
                      missing={game?.title || "Your first game awaits"}
                    />
                  </h2>
                  <p>
                    {game
                      ? [
                          game.developer,
                          game.release.slice(0, 4),
                          game.genre?.split(",")[0],
                          game.rating != null ? "★ " + game.rating + "/10" : "",
                        ]
                          .filter(Boolean)
                          .join("　·　")
                      : "Search by title to start your collection."}
                  </p>
                  {game?.synopsis && (
                    <p className="gameSummary">{game.synopsis}</p>
                  )}
                  {!preview && (
                    <div>
                      {game && (
                        <button type="button" onClick={() => onDetails(game)}>
                          <Info size={18} />
                          View game
                        </button>
                      )}
                      <button type="button" onClick={onAdd}>
                        <Plus size={18} />
                        Add a game
                      </button>
                    </div>
                  )}
                </div>
                {!preview && games.length > 1 && (
                  <div className="gamePager">
                    <button
                      aria-label="Previous game"
                      onClick={() =>
                        pick(
                          games[(index + games.length - 1) % games.length].id,
                        )
                      }
                    >
                      <ChevronLeft />
                    </button>
                    {index + 1} / {games.length}
                    <button
                      aria-label="Next game"
                      onClick={() => pick(games[(index + 1) % games.length].id)}
                    >
                      <ChevronRight />
                    </button>
                  </div>
                )}
              </section>
            )}
          </Studio>
        )}
        <aside className="picks">
          <h2>Quick picks</h2>
          {!isDemo && games.length > 0 && (
            <select
              aria-label="Featured game"
              value={selection || config.gameId}
              onChange={(e) => {
                const id = e.target.value;
                pick(id);
                if (!id)
                  void pinGame("", "").catch((e) => setNotice(e.message));
              }}
            >
              <option value="">Automatic · currently playing</option>
              {games.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          )}
          {queue.map((g, i) => (
            <button
              key={g.id}
              aria-pressed={game?.id === g.id}
              onClick={() => pick(g.id)}
            >
              {g.poster ? <img src={g.poster} alt="" /> : <b>0{i + 1}</b>}
              <span>
                <strong>{g.title}</strong>
                <small>{statuses[g.status]}</small>
              </span>
              <span aria-hidden="true">›</span>
            </button>
          ))}
          <button className="moreGames" onClick={onAdd}>
            <Plus size={18} />
            Add a game
          </button>
        </aside>
      </div>
      {notice && <p role="status">{notice}</p>}
    </>
  );
}
