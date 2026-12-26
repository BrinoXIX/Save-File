import { createClient } from "@supabase/supabase-js";
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const token = (req.headers.authorization || "").replace(/^Bearer /, "");
  if (!token)
    return res.status(401).json({ error: "Sign in to use the planner." });
  try {
    const client = createClient(
      process.env.VITE_SUPABASE_URL,
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const {
      data: { user },
      error,
    } = await client.auth.getUser(token);
    if (error || !user)
      return res
        .status(401)
        .json({ error: "Your session expired. Please sign in again." });
    const p = new URL(req.url, "https://savefile.local").searchParams,
      kind = p.get("kind"),
      action = p.get("action"),
      id = p.get("id"),
      season = p.get("season");
    const invalid = () =>
      res.status(400).json({ error: "Check your planner filters." });
    const numeric = (x) => /^\d{1,10}$/.test(x || "") && Number(x) > 0;
    async function get(url, headers = {}) {
      const r = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(10000),
      });
      if (!r.ok) throw Error();
      return r.json();
    }
    if (action === "steam") {
      const term = p.get("q")?.trim();
      if (!term || term.length > 150) return invalid();
      const d = await get(
        "https://store.steampowered.com/api/storesearch/?" +
          new URLSearchParams({ term, cc: "in", l: "english" }),
      );
      return res
        .status(200)
        .json(
          d.items
            .filter(
              (x) =>
                x.type === "app" &&
                numeric(x.id) &&
                x.price?.currency === "INR" &&
                Number.isInteger(x.price.final),
            )
            .map((x) => ({
              id: x.id,
              title: x.name,
              poster: x.tiny_image,
              price: x.price.final,
              base: x.price.initial,
            })),
        );
    }
    if (!["tv", "movie", "game"].includes(kind)) return invalid();
    const api = async (path, params = {}) => {
      const access = process.env.TMDB_READ_ACCESS_TOKEN;
      if (!access && !process.env.TMDB_API_KEY) throw Error();
      if (!access) params.api_key = process.env.TMDB_API_KEY;
      return get(
        "https://api.themoviedb.org/3/" +
          path +
          "?" +
          new URLSearchParams(params),
        access ? { Authorization: "Bearer " + access } : {},
      );
    };
    if (action === "providers" && kind !== "game" && numeric(id)) {
      const d = await api(kind + "/" + id + "/watch/providers");
      return res.status(200).json(d.results || {});
    }
    if (
      action === "episodes" &&
      kind === "tv" &&
      numeric(id) &&
      numeric(season) &&
      +season <= 1000
    ) {
      const [show, s] = await Promise.all([
        api("tv/" + id),
        api("tv/" + id + "/season/" + season),
      ]);
      return res
        .status(200)
        .json({
          status: show.status,
          seasons: show.seasons
            .filter((x) => x.season_number > 0)
            .map((x) => x.season_number),
          episodes: s.episodes.map((x) => ({
            n: x.episode_number,
            title: x.name,
            date: x.air_date,
            minutes: x.runtime,
          })),
        });
    }
    const radar = action === "radar",
      mood = p.get("mood") || "Any",
      company = p.get("company") || "Solo",
      minutes = p.get("minutes") || "0";
    const genres = new Map([
      ["Any", [0, 0, 0]],
      ["Exciting", [4, 28, 10759]],
      ["Chill", [40, 35, 35]],
      ["Immersive", [5, 878, 10765]],
      ["Suspense", [3, 9648, 9648]],
      ["Family", [19, 10751, 10751]],
    ]);
    if (
      (!radar && action !== "pick") ||
      !genres.has(mood) ||
      !["Solo", "Friends", "Family"].includes(company) ||
      !["0", "30", "60", "90", "120", "180"].includes(minutes)
    )
      return invalid();
    const days = [7, 30, 90].includes(+p.get("days")) ? +p.get("days") : 90;
    const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10),
      end = new Date(Date.parse(today) + days * 86400000)
        .toISOString()
        .slice(0, 10);
    const genre = genres.get(company === "Family" ? "Family" : mood)[
      ["game", "movie", "tv"].indexOf(kind)
    ];
    let list;
    if (kind === "game") {
      if (!process.env.RAWG_API_KEY) throw Error();
      const params = {
        key: process.env.RAWG_API_KEY,
        dates: radar ? today + "," + end : "1990-01-01," + today,
        ordering: "-added",
        page_size: "40",
      };
      if (!radar) {
        if (genre) params.genres = String(genre);
        if (company === "Friends") params.tags = "co-op";
        if (+minutes && +minutes <= 60 && !genre) params.genres = "7,11,15,40";
      }
      const d = await get(
        "https://api.rawg.io/api/games?" + new URLSearchParams(params),
      );
      list = d.results
        .filter((x) => !x.tba && x.released)
        .map((x) => ({
          kind,
          id: x.id,
          title: x.name,
          poster: x.background_image,
          date: x.released,
          genres: x.genres?.map((g) => g.name) || [],
          summary: x.platforms
            ?.map((a) => a.platform.name)
            .slice(0, 5)
            .join(" · "),
        }));
    } else {
      const field = kind === "tv" ? "first_air_date" : "primary_release_date";
      const params = {
        include_adult: "false",
        sort_by: "popularity.desc",
        [field + ".lte"]: radar ? end : today,
      };
      if (radar) params[field + ".gte"] = today;
      else {
        params["vote_count.gte"] = "20";
        if (genre) params.with_genres = String(genre);
        if (+minutes) {
          params["with_runtime.lte"] = minutes;
          params["with_runtime.gte"] = "1";
        }
      }
      const d = await api("discover/" + kind, params);
      const names = {
        28: "Action",
        12: "Adventure",
        16: "Animation",
        18: "Drama",
        35: "Comedy",
        80: "Crime",
        99: "Documentary",
        14: "Fantasy",
        27: "Horror",
        9648: "Mystery",
        10749: "Romance",
        878: "Science Fiction",
        53: "Thriller",
        10751: "Family",
        10759: "Action & Adventure",
        10765: "Sci-Fi & Fantasy",
      };
      list = d.results
        .filter((x) => !x.adult && x[field])
        .map((x) => ({
          kind,
          id: x.id,
          title: x.name || x.title,
          date: x[field],
          poster: x.poster_path
            ? "https://image.tmdb.org/t/p/w500" + x.poster_path
            : "",
          summary: x.overview,
          genres: x.genre_ids?.map((g) => names[g]).filter(Boolean) || [],
        }));
    }
    return res
      .status(200)
      .json(
        list.filter(
          (x) =>
            x.title &&
            (radar ? x.date >= today && x.date <= end : x.date <= today),
        ),
      );
  } catch {
    return res
      .status(502)
      .json({ error: "The catalogue is unavailable. Please try again." });
  }
}
