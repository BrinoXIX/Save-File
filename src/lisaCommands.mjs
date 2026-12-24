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
