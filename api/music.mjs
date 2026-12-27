import { createClient } from "@supabase/supabase-js";
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET")
    return res.status(405).json({ error: "GET required" });
  const token = req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return res.status(401).json({ error: "Sign in first." });
  try {
    const client = createClient(
      process.env.VITE_SUPABASE_URL,
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      {
        global: { headers: { Authorization: "Bearer " + token } },
        auth: { persistSession: false, autoRefreshToken: false },
      },
    );
    if ((await client.rpc("sf_access")).data !== true)
      return res.status(403).json({ error: "Invitation required." });
    const params = new URL(req.url, "https://savefile.local").searchParams,
      term = params.get("q")?.trim(),
      country = params.get("country") || "IN";
    if (!term || term.length > 150 || !/^[A-Z]{2}$/.test(country))
      return res.status(400).json({ error: "Enter a song or artist." });
    const r = await fetch(
      "https://itunes.apple.com/search?" +
        new URLSearchParams({
          term,
          country,
          media: "music",
          entity: "song",
          limit: "24",
        }),
      { signal: AbortSignal.timeout(9000) },
    );
    if (!r.ok) throw Error();
    const { results } = await r.json();
    const songs = results
      .filter(
        (x) =>
          x.trackId &&
          x.trackName &&
          x.artistName &&
          /^https:\/\/(music|itunes)\.apple\.com\//.test(x.trackViewUrl),
      )
      .map((x) => ({
        track: String(x.trackId),
        title: x.trackName,
        artist: x.artistName,
        album: x.collectionName || "",
        link: x.trackViewUrl,
        art: /^https:\/\/[a-z0-9-]+\.mzstatic\.com\//.test(x.artworkUrl100)
          ? x.artworkUrl100.replace("100x100bb", "400x400bb")
          : "",
      }));
    return res.json({ songs });
  } catch {
    return res
      .status(502)
      .json({
        error:
          "Music search is unavailable. Try again or add the song manually.",
      });
  }
}
