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

export function answer(input, admin = false, name = "", memory = {}) {
  const q = input
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(
      /^(?:h+i{2,}|h+e+y+|he+l+o+|hiya|heyy+|hiii+|yo+|hai+|sup)(?= |$)/,
      "hey",
    );
  const msg = q
    .replace(/^(?:(?:hey|hi|hello) )?(?:lisa|liza) /, "")
    .replace(/^(hi|hey|hello) /, "");
  const previous = memory.topic;
  const reply = (text, topic = "chat", suggestions = []) => ({
    text,
    topic,
    suggestions,
  });
  const choose = (...options) => options[(memory.turn || 0) % options.length];
  const who = name ? " " + name.split(" ")[0] : "";
  if (/^(?:good morning|good evening|good afternoon)( lisa)?$/.test(q))
    return reply(
      q[0].toUpperCase() +
        q.slice(1).replace(/ lisa$/, "") +
        who +
        "! How’s it going?",
      "day",
    );
  if (
    /^(?:hi|hey|hello|lisa|hola|namaste|howdy|heya|yo|good (?:morning|evening|afternoon))(?: (?:there|lisa|bro|buddy|friend|bestie))?$/.test(
      q,
    ) ||
    (/^👋/u.test(input.trim()) && !q)
  )
    return reply(
      choose(
        "Hey" + who + "! 👋 How’s your day going?",
        "Hey hey! What are you up to?",
        "Hi" + who + " 😊 How are you feeling today?",
      ),
      "day",
      ["Pretty good", "I’m bored", "Long day"],
    );
  if (
    /^(?:how (?:are|r) (?:you|u)(?: doing| today)?|how have you been|hows (?:it going|your day)|whats up|wassup|sup|wbu|hbu|and you|what about you|how about you)$/.test(
      msg,
    )
  )
    return reply(
      previous === "good"
        ? "I’m doing well too! What made today a good one?"
        : "I’m good, thanks for asking 😊 What’s been happening with you?",
      "day",
    );
  if (
    /^(?:who are you|whats your name|are you (?:real|human|a bot|an ai))$/.test(
      msg,
    )
  )
    return reply(
      "I’m Lisa, SaveFile’s chatbot. I can chat a bit, find things you’ve saved and help you pick what to play or watch.",
    );
  if (/^(?:whats my name|who am i|do you know me)$/.test(msg))
    return reply(
      name
        ? "Your profile says " + name + " 😊"
        : "I don’t have a name for you yet.",
    );
  if (/^(?:thanks|thank you|ty|thx|cheers|thank u)\b/.test(msg))
    return reply(
      choose("Anytime" + who + "!", "Of course 😊", "Glad I could help!"),
    );
  if (
    /^(?:bye|goodbye|see (?:you|ya)|gn|good night|goodnight|gotta go)\b/.test(
      msg,
    )
  )
    return reply(
      /night|gn/.test(msg)
        ? "Night" + who + " 🌙 Sleep well!"
        : "Catch you later" + who + "!",
    );
  if (/^(?:haha+|lol+|lmao|😂|🤣)/u.test(msg || input))
    return reply("😂 Okay, what did I miss?");
  if (
    /^(?:tell me (?:a |another )?joke|make me laugh|another joke)$/.test(msg) ||
    (previous === "joke" && /^(another|one more)$/.test(msg))
  )
    return reply(
      choose(
        "Why did the gamer bring a ladder to the lobby? The matchmaking was on another level.",
        "I tried to organize my backlog. Apparently that’s a 90-hour side quest.",
        "What’s a console’s favorite exercise? The power cycle.",
      ),
      "joke",
      ["Another joke", "Pick a game"],
    );
  if (/\b(?:bored|boring|nothing much|not much)\b/.test(msg))
    return reply(
      "Want a distraction? I can pick something from your collection or risk a terrible joke.",
      "bored",
      ["Tell me a joke", "Pick a game", "Pick a movie"],
    );
  if (
    /\b(?:im|i am|feeling|i feel|kinda|so) (?:really |a bit |so )?(?:sad|down|lonely|anxious|upset|stressed|tired|exhausted)|^(?:sad|tired|not (?:so )?(?:good|great|okay)|bad|rough|long day|bad day|terrible|could be better)\b/.test(
      msg,
    )
  )
    return reply(
      "I’m sorry" +
        who +
        ". Do you want to talk about it, or would you rather take your mind off it?",
      "rough",
      ["Talk about it", "Distract me"],
    );
  if (previous === "rough" && /talk|^yes$/.test(msg))
    return reply("I’m listening. What happened?", "vent");
  if (msg === "distract me")
    return reply("How about a game, a movie, or a very silly joke?", "bored", [
      "Pick a game",
      "Pick a movie",
      "Tell me a joke",
    ]);
  if (
    /^(?:(?:im|i am|doing|feeling|its|pretty|really|very|all) )?(?:good|fine|great|awesome|amazing|happy|well|fantastic|chilling|alright|not bad)(?: thanks| thank you| today| wbu| how about you| how are you| and you)?$/.test(
      msg,
    )
  )
    return reply(
      /you|wbu/.test(msg)
        ? "Glad to hear it! I’m doing well too 😊 Any plans for tonight?"
        : "Glad to hear that" + who + "! What’s been the best part?",
      "good",
    );
  if (
    previous === "bored" &&
    /^(?:a )?(movie|film|game|games|movies|series)$/.test(msg)
  )
    return { pick: msg.includes("game") ? "games" : "screenfile" };
  const route = destination(input, admin);
  if (route) return { route };
  if (/^(?:find|search for|search|look up) .+/.test(msg))
    return {
      query: input
        .trim()
        .replace(/^.*?\b(?:find|search for|search|look up)\s+/i, "")
        .replace(/[?!]+$/, "")
        .toLowerCase(),
    };
  if (
    /\b(?:stats|statistics|summary|counts|progress|my collection)\b/.test(
      msg,
    ) ||
    /how (?:many|much).*\b(?:games|movies|titles|series|shows|saved|completed|played|watched)\b/.test(
      msg,
    )
  )
    return { stats: true };
  if (
    /^(?:another|one more|again|something else|another one|try again)(?: please)?$/.test(
      msg,
    )
  )
    return { pick: "again" };
  if (
    /\b(?:pick|suggest|recommend|random|choose|what should i|what can i)\b.*\b(?:game|games|movie|movies|film|series|tv|watch|screenfile|show|play|something)\b/.test(
      msg,
    ) ||
    /^(?:surprise me|pick one|pick|recommend something|another (?:game|movie))$/.test(
      msg,
    )
  )
    return {
      pick: /\b(movie|movies|film|series|tv|watch|screenfile|show)\b/.test(msg)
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
  if (/^(?:how|where|can|add|send|search).*friend/.test(msg))
    return {
      text: "Search by name or username in Friends to send a request or open a conversation.",
      link: "friends",
    };
  if (/^(?:help|what can you do|commands)$/.test(msg))
    return reply(
      "Try “Find Batman”, “Open Journal” or “Pick a movie”. We can just chat, too.",
      "help",
      ["My stats", "Open Journal", "Tell me a joke"],
    );
  if (previous === "vent" || previous === "rough")
    return reply(
      "That sounds tough. What part of it is weighing on you most?",
      "listen",
    );
  if (previous === "good" && !/^(?:ok|cool|nice|yes|no)$/.test(msg))
    return reply(
      "That sounds like a highlight 😊 What made it stand out for you?",
      "listen",
    );
  if (
    /^(?:ok|okay|cool|nice|sure|alright|yep|yes|no|nope|no worries)$/.test(msg)
  )
    return reply("Got it 😊");
  if (
    /^(?:i love|i like|i just (?:played|watched|finished)|im playing|im watching) /.test(
      msg,
    )
  )
    return reply("What’s your favourite thing about it?", "listen");
  if (previous === "day" || previous === "listen")
    return reply("Tell me more. How did that go?", "chat");
  return reply(
    choose(
      "I’m not sure I followed that. What did you mean?",
      "I might have missed something. Can you put that another way?",
    ),
    "clarify",
    ["What can you do?"],
  );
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
