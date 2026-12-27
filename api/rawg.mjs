import { createClient } from "@supabase/supabase-js";
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const projectUrl = process.env.VITE_SUPABASE_URL,
    publicKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!projectUrl || !publicKey)
    return res
      .status(503)
      .json({ error: "Configure Supabase environment variables in Vercel." });
  const token = (req.headers.authorization || "").replace(/^Bearer /, "");
  if (!token)
    return res.status(401).json({ error: "Sign in to search games." });
  try {
    const client = createClient(projectUrl, publicKey, {
      global:{headers:{Authorization:"Bearer "+token}},auth: { persistSession: false, autoRefreshToken: false },
    });
    const {
      data: { user },
      error,
    } = await client.auth.getUser(token);
    if (error || !user)
      return res
        .status(401)
        .json({ error: "Your session expired. Sign in again." });
    if((await client.rpc("sf_access")).data!==true)return res.status(403).json({error:"Invitation required."})
    const key = process.env.RAWG_API_KEY;
    if (!key)
      return res
        .status(503)
        .json({
          error:
            "Add RAWG_API_KEY to your Vercel environment variables and redeploy.",
        });
    const params = new URL(req.url, "https://savefile.local").searchParams,
      id = params.get("id"),
      search = (params.get("search") || "").trim();
    if (id && !/^\d+$/.test(id))
      return res.status(400).json({ error: "Invalid game ID" });
    const discover = !id && params.get("discover") === "1";
    const trending = !id && params.get("trending") === "1";
    if (!id && !discover && !trending && (!search || search.length > 200))
      return res
        .status(400)
        .json({ error: "Enter a search between 1 and 200 characters." });
    const url = new URL(
      "https://api.rawg.io/api/games" +
        (id
          ? "/" +
            id +
            (params.get("screenshots") === "1"
              ? "/screenshots"
              : params.get("stores") === "1"
                ? "/stores"
                : params.get("relation")==="dlc" ? "/additions" : params.get("relation")==="series" ? "/game-series" : "")
          : ""),
    );
    url.searchParams.set("key", key);
    if (discover) {
      const platform = params.get("platform"),
        genre = params.get("genre");
      if (platform && !["1", "2", "3", "4", "7", "8"].includes(platform))
        return res.status(400).json({ error: "Unknown platform" });
      if (
        genre &&
        !["4", "3", "5", "10", "2", "7", "1", "15", "51"].includes(genre)
      )
        return res.status(400).json({ error: "Unknown genre" });
      if (platform) url.searchParams.set("parent_platforms", platform);
      if (genre) url.searchParams.set("genres", genre);
      url.searchParams.set(
        "dates",
        "1970-01-01," + new Date().toISOString().slice(0, 10),
      );
      url.searchParams.set("ordering", "-added");
      url.searchParams.set("page_size", "30");
      const pages = platform && genre ? 5 : platform || genre ? 30 : 200;
      url.searchParams.set(
        "page",
        String(params.has("first") ? 1 : 1 + Math.floor(Math.random() * pages)),
      );
    } else if (trending) {
      const today = new Date();
      url.searchParams.set(
        "dates",
        new Date(+today - 90 * 86400000).toISOString().slice(0, 10) +
          "," +
          today.toISOString().slice(0, 10),
      );
      url.searchParams.set("ordering", "-added");
      url.searchParams.set("page_size", "10");
    } else if (!id) {
      url.searchParams.set("search", search);
      url.searchParams.set("page_size", "12");
    }
    const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (discover && response.status === 404)
      return res.status(200).json({ results: [] });
    if (!response.ok)
      return res
        .status(502)
        .json({
          error:
            response.status === 401 || response.status === 403
              ? "RAWG rejected your key. Update RAWG_API_KEY in Vercel and redeploy."
              : response.status === 429
                ? "RAWG rate limit reached. Try again later."
                : "RAWG is temporarily unavailable.",
        });
    const body = await response.json();
    if (discover)
      return res
        .status(200)
        .json({
          results: (body.results || [])
            .filter((g) => g.background_image && g.released && !g.tba)
            .map(({ id, name }) => ({ id, name })),
        });
    if (params.get("stores") === "1" && id)
      return res
        .status(200)
        .json({ results: (body.results || []).map(({ url }) => ({ url })) });
    return res.status(200).json(body);
  } catch {
    return res
      .status(502)
      .json({ error: "Could not reach the game service. Please try again." });
  }
}
