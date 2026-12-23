import { useEffect, useRef, useState } from "react";
import { Image, Plus, Info, X, Save, Sparkles } from "lucide-react";
import { supabase } from "./supabase";
import { SantaSleigh, ChristmasScene } from "./Holiday";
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
  isDemo,
  onAdd,
  onDetails,
}: {
  games: T[];
  isDemo: boolean;
  onAdd: () => void;
  onDetails: (game: T) => void;
}) {
  const [config, setConfig] = useState<Config>(defaults),
    [draft, setDraft] = useState<Config>(defaults),
    [ready, setReady] = useState(false),
    [saving, setSaving] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [logoFailed, setLogoFailed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (!supabase) {
        if (alive) setReady(true);
        return;
      }
      const { data, error } = await supabase.auth.getUser();
      if (alive) {
        if (!error) {
          setConfig(configFrom(data.user?.user_metadata?.savefile_banner));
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
  useEffect(() => setLogoFailed(false), [config]);
  function settings() {
    setDraft(config);
    setError("");
    dialog.current?.showModal();
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!validUrl(draft.logo)) {
      setError("Use a direct HTTPS link for your logo.");
      return;
    }
    const saved = {
      ...draft,
      gameId: draft.gameId || (draft.logo ? game?.id || "" : ""),
    };
    setSaving(true);
    setError("");
    try {
      if (!supabase) throw Error("Sign in to save banner settings.");
      const { error } = await supabase.auth.updateUser({
        data: { savefile_banner: saved },
      });
      if (error) throw error;
      pick("");
      setConfig(saved);
      setNotice("Banner saved to your account.");
      dialog.current?.close();
    } catch (e: any) {
      setError(e.message || "Could not save. Try again.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <div className="launchGrid">
        <section className="launchStage" aria-label="Featured game">
          {game?.poster && (
            <img
              className="launchBackdrop"
              key={game.id}
              src={poster}
              alt=""
              onError={(e) => {
                if (e.currentTarget.getAttribute("src") !== game.poster)
                  e.currentTarget.src = game.poster;
                else e.currentTarget.hidden = true;
              }}
            />
          )}
          <button
            className="pinGame"
            onClick={settings}
            disabled={!ready}
            aria-label="Customize cinematic banner"
            title="Customize cinematic banner"
          >
            <Image size={19} />
          </button>
          <div className="launchCopy" key={game?.id}>
            <small>
              {isDemo
                ? "PREVIEW"
                : game
                  ? statuses[game.status]
                  : "GET STARTED"}
              {game?.rating != null ? "　 /　 ★ " + game.rating + " of 10" : ""}
            </small>
            <h2>
              {logo && !logoFailed ? (
                <img
                  src={logo}
                  alt={game?.title || "Featured game"}
                  onError={() => setLogoFailed(true)}
                />
              ) : (
                game?.title || "Your first game awaits"
              )}
            </h2>
            <p>
              {game
                ? [
                    game.developer,
                    game.release.slice(0, 4),
                    game.genre?.split(",")[0],
                  ]
                    .filter(Boolean)
                    .join("  ·  ")
                : "Search by title to start your collection."}
            </p>
            <button
              className="launchOpen"
              onClick={() => (game ? onDetails(game) : onAdd())}
            >
              {game ? <Info size={18} /> : <Plus size={18} />}
              {game ? "View game" : "Add a game"}
            </button>
            {notice && <p role="status">{notice}</p>}
          </div>
        </section>
        <aside className="picks">
          <h2>Quick picks</h2>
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
      <dialog
        ref={dialog}
        onCancel={(e) => {
          if (saving) e.preventDefault();
        }}
        onClick={(e) => {
          if (e.target === dialog.current && !saving) dialog.current?.close();
        }}
      >
        <form className="modal banner-form" onSubmit={save}>
          <div className="modal-heading">
            <div>
              <div className="eyebrow">YOUR CINEMATIC SPOTLIGHT</div>
              <h2>Banner settings</h2>
            </div>
            <button
              type="button"
              className="icon-button"
              disabled={saving}
              aria-label="Close banner settings"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          <p>
            Choose a featured game and add its transparent logo over the game
            artwork. Settings follow your account across devices.
          </p>
          <label>
            Featured game
            <select
              value={draft.gameId}
              onChange={(e) =>
                setDraft({ ...draft, gameId: e.target.value, logo: "" })
              }
            >
              <option value="">Automatic · currently playing</option>
              {games.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Game logo URL
            <input
              type="url"
              maxLength={2048}
              placeholder="https://…/game-logo.png"
              value={draft.logo}
              onChange={(e) => setDraft({ ...draft, logo: e.target.value })}
            />
          </label>
          <small>
            A transparent PNG or WebP works best. Leave blank to show a text
            title.
          </small>
          {error && (
            <p role="alert" className="notice error">
              {error}
            </p>
          )}
          <div className="banner-save">
            <button
              type="button"
              className="secondary"
              disabled={saving}
              onClick={() => setDraft(defaults)}
            >
              Reset fields
            </button>
            <button className="primary" disabled={saving}>
              <Save size={17} />
              {saving ? "Saving…" : "Save banner"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
