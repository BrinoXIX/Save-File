import { appFetch } from "./data";
import type { Game } from "./Library";
import { warmArt, clearArt } from "./BannerArt";
let owner = "",
  snapshot: Game[] | undefined,
  request: Promise<Game[]> | undefined;
export function clearGames(uid: string) {
  if (uid === owner) {
    owner = "";
    snapshot = undefined;
    request = undefined;
    clearArt();
  }
}
export function fetchGames(uid: string) {
  if (owner !== uid) {
    clearGames(owner);
    owner = uid;
  }
  if (request) return request;
  const job = appFetch("/api/games")
    .then(async (r) => {
      const rows = await r.json();
      if (!r.ok) throw Error(rows.error);
      if (request === job) snapshot = rows;
      return rows as Game[];
    })
    .finally(() => {
      if (job === request) request = undefined;
    });
  request = job;
  return job;
}
export function primeGames(
  uid: string,
  banner?: { gameId?: string; logo?: string },
) {
  const pin = banner?.gameId;
  if (pin) void warmArt(uid, "game:" + pin, banner?.logo || "").catch(() => {});
  void fetchGames(uid)
    .then((rows) => {
      if (owner !== uid) return;
      const g =
        rows.find((x) => x.id === pin) ||
        rows.find((x) => x.status === "playing") ||
        rows[0];
      if (!g) return;
      if (g.id !== pin)
        void warmArt(uid, "game:" + g.id, pin ? "" : banner?.logo || "").catch(
          () => {},
        );
      if (g.poster) {
        new Image().src = g.poster.replace(
          "library_600x900_2x.jpg",
          "library_hero.jpg",
        );
        new Image().src = g.poster;
      }
    })
    .catch(() => {});
}
export function cachedGames(uid: string) {
  return uid === owner ? snapshot : undefined;
}
export function remember(uid: string, rows: Game[]) {
  if (owner === uid) {
    request = undefined;
    snapshot = rows;
  }
  return rows;
}
