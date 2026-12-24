const destinations = {
  dashboard: ["dashboard", "home", "savefile", "save file", "main menu"],
  games: [
    "games",
    "game",
    "game library",
    "library",
    "game collection",
    "gaming library",
    "video games",
  ],
  screenfile: [
    "screenfile",
    "screen file",
    "screen files",
    "screenfile library",
    "movies",
    "movies and series",
    "cinema",
    "series",
    "movie library",
  ],
  marvel: ["marvel", "marvel collection", "marvel universe"],
  community: ["community", "public profile"],
  friends: ["friends", "friend requests", "messages", "friends list"],
  blogs: ["journal", "blogs", "blog", "news"],
  updates: ["updates", "release notes", "update"],
  passport: ["passport", "savefile passport", "save file passport", "rewards"],
  inbox: ["notifications", "inbox", "alerts"],
  suggestions: ["suggestions", "feedback", "feature requests"],
  admin: ["admin", "admin dashboard", "admin panel"],
};
export function destination(input, admin = false) {
  const phrase = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/^(?:(?:hey|hi|okay|ok) )?(?:lisa|leesa|liza|lee sa) /, "")
    .replace(/^(?:(?:can|could|would) you )?(?:please )?/, "")
    .replace(
      /^(?:open up|open|visit|launch|show me|show|go to|go|switch to|take me to|bring up|navigate to|head to|pull up|return to|go back to) /,
      "",
    )
    .replace(/^(?:the |my )/, "")
    .replace(/ please$/, "")
    .replace(/ (?:page|section|tab)$/, "");
  return (
    Object.entries(destinations).find(
      ([id, names]) => (admin || id !== "admin") && names.includes(phrase),
    )?.[0] || ""
  );
}

export function answer(input, admin = false, name = "") {
  const route = destination(input, admin);
  if (route) return { route };
  const q = input
    .toLowerCase()
    .replace(/[?!.,]/g, "")
    .trim()
    .replace(/^(?:hey )?lisa /, "");
  if (
    /^(?:hi|hello|hey|lisa|good (?:morning|afternoon|evening))( lisa)?$/.test(q)
  )
    return {
      text:
        "Hey" +
        (name ? " " + name : "") +
        "! Want a game or movie pick, or a look at your stats?",
    };
  if (/^(?:thanks|thank you|cheers)/.test(q)) return { text: "Anytime!" };
  if (/^(?:find|search for|search|look up) .+/.test(q))
    return { query: q.replace(/^(?:find|search for|search|look up) /, "") };
  if (
    /\b(how many|stats|statistics|summary|counts|progress|how much|my collection)\b/.test(
      q,
    )
  )
    return { stats: true };
  if (/\b(another|one more|again)\b/.test(q)) return { pick: "again" };
  if (
    /\b(pick|suggest|recommend|random|what should i|surprise me|choose)\b/.test(
      q,
    )
  )
    return {
      pick: /\b(movie|movies|film|series|tv|watch|screenfile|show)\b/.test(q)
        ? "screenfile"
        : "games",
    };
  if (/\b(add|save)\b/.test(q) && /\b(movie|series|show|film|title)\b/.test(q))
    return {
      text: "In ScreenFile, choose Add a title, search for the movie or series and save it with a watch status.",
      link: "screenfile",
    };
  if (/\b(add|save)\b/.test(q) && q.includes("game"))
    return {
      text: "Choose Add a game in Games, search by title, select the game and save your playing status.",
      link: "games",
    };
  if (q.includes("banner"))
    return {
      text: "On the dashboard, choose Add banner or Edit banner. For game artwork, select the game in Games and choose Edit banner.",
      link: "dashboard",
    };
  if (q.includes("friend"))
    return {
      text: "Search by name or username in Friends to send a request or open a conversation.",
      link: "friends",
    };
  return {
    text: "I can open sections, search your collection and recommend titles you’ve saved. Try “Find Batman”, “My stats”, “Pick a movie” or “Open Journal”.",
  };
}

export function summarize(rows) {
  const g = rows.filter((r) => r.kind === "games"),
    s = rows.filter((r) => r.kind === "screenfile");
  const count = (list, status) =>
    list.filter((r) => r.status === status).length;
  return (
    "Games · " +
    g.length +
    " saved\n" +
    count(g, "playing") +
    " playing · " +
    count(g, "completed") +
    " completed · " +
    count(g, "backlog") +
    " in backlog\n\nScreenFile · " +
    s.length +
    " saved\n" +
    count(s, "watching") +
    " watching · " +
    count(s, "completed") +
    " completed · " +
    count(s, "watchlist") +
    " on your watchlist"
  );
}
