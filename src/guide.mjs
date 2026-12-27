// Example-based intent classifier. Character n-grams tolerate typos and inflections.
// Only known in-app destinations are returned. No requests or account data leave the browser.
const routes = [
  [
    "music",
    "Music",
    "music songs artist album listen record shelf tracks song collection",
  ],
  ["posts", "Posts", "posts bookmarks saved posts share photo post comments"],
  ["passport/reels", "My reels", "reels videos shorts clips"],
  ["passport/room", "Private room", "private room gallery vault"],

  [
    "dashboard",
    "Dashboard",
    "home dashboard base homepage workspace start page",
  ],
  [
    "games",
    "Game library",
    "games gaming game library open games my collection backlog games playing add a game playstation xbox",
  ],
  [
    "screenfile",
    "ScreenFile",
    "screen file screenfile movies films series tv shows my watchlist add a film add movie my movies movie collection",
  ],
  [
    "discover",
    "Discover games",
    "discover discovery find new games random game what should i play next surprise game",
  ],
  [
    "screenfile/discover",
    "Discover movies",
    "recommend a movie what should i watch random film discover series suggest movie discover movies",
  ],
  [
    "tonight",
    "Tonight 2.0",
    "tonight vote with friends poll plan evening match together decide together",
  ],
  [
    "friends",
    "Friends & messages",
    "friends chat message messages invite friends requests send request find people dm inbox messages",
  ],
  [
    "inbox",
    "Notifications",
    "notifications inbox notifications alerts news notifications",
  ],
  ["passport", "Passport", "passport badge change avatar my stats"],
  [
    "screenfile/passport",
    "ScreenFile passport",
    "screenfile passport cinema passport movie passport film stats",
  ],
  [
    "profile",
    "My profile",
    "profile settings publish game share my game change bio profile edit bio",
  ],
  [
    "blogs",
    "Blogs",
    "journal blogs blog stories read articles posts write article discussion",
  ],
  [
    "updates",
    "Updates",
    "updates changelog features version release notes news site changes latest news",
  ],
  [
    "suggestions",
    "Suggestions",
    "suggestions feedback report a problem suggest a feature",
  ],
  [
    "admin",
    "Admin",
    "admin dashboard administration moderation manage members settings site logos login backgrounds",
  ],
];
const clean = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
function features(text) {
  const v = new Map();
  for (const word of clean(text).split(" ")) {
    if (
      !word ||
      /^(the|a|and|to|for|open|go|i|me|my|take|show|can|you|please|navigate|find|want|need|how|do|is|this|it|page|section|what|should|where|how|am|are|when|get|any|would|like)$/.test(
        word,
      )
    )
      continue;
    const pad = " " + word + " ";
    v.set(word + "!", 3);
    for (let i = 0; i < pad.length - 2; i++) v.set(pad.slice(i, i + 3), 1);
  }
  return v;
}
const corpus = routes.map(([key, title, samples]) => ({
  key,
  title,
  v: features(title + " " + samples),
}));
const idf = new Map();
for (const d of corpus)
  for (const term of d.v.keys()) idf.set(term, (idf.get(term) || 0) + 1);
function weight(t, n) {
  return n * Math.log(1 + corpus.length / (idf.get(t) || 1));
}
export function intents(text, admin = false) {
  const query = features(text),
    s = clean(text);
  if (!query.size) return [];
  let size = 0;
  query.forEach((v, t) => (size += weight(t, v) ** 2));
  return corpus
    .filter(
      (d) =>
        admin || !["admin", "passport/reels", "passport/room"].includes(d.key),
    )
    .map((d) => {
      let dot = 0,
        total = 0;
      d.v.forEach((v, t) => {
        dot += weight(t, v) * weight(t, query.get(t) || 0);
        total += weight(t, v) ** 2;
      });
      const stripped = s.replace(
        /^(please |open |take me to |show |find |my |go to |a |the |add |upload )+/,
        "",
      );
      const aliases = {
        admin: ["admin dashboard", "invitations"],
        posts: ["saved posts", "post"],
        music: ["song", "songs"],
        profile: ["profile"],
        games: ["game", "game collection", "game library"],
        screenfile: [
          "movie",
          "movies",
          "movie library",
          "film",
          "films",
          "series",
          "tv shows",
          "film library",
        ],
        "screenfile/passport": [
          "movie passport",
          "film passport",
          "cinema passport",
        ],
        friends: ["messages", "message", "chat"],
        blogs: ["journal", "blog"],
        passport: ["avatar"],
      };
      const exact = [d.key, clean(d.title), ...(aliases[d.key] || [])].includes(
        stripped,
      )
        ? 3
        : clean(d.title).length > 5 &&
            (" " + s + " ").includes(" " + clean(d.title) + " ")
          ? 1
          : 0;
      return {
        key: d.key,
        title: d.title,
        score: dot / Math.sqrt(total * size) + exact,
      };
    })
    .filter((x) => x.score > 0.078)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}
