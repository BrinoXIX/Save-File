import { test } from "node:test";
import assert from "node:assert/strict";
import { destination } from "../src/lisaCommands.mjs";
test("Lisa understands section names and natural commands", () => {
  for (const [phrase, route] of Object.entries({
    "Hey Lisa, open my games!": "games",
    "Lisa, could you please open Screen File?": "screenfile",
    "Take me to the Marvel section please": "marvel",
    "Show my notifications": "inbox",
    "Go home": "dashboard",
    "open blogs": "blogs",
    "my passport": "passport",
    Friends: "friends",
    "Open community": "community",
    "go to updates": "updates",
    feedback: "suggestions",
  }))
    assert.equal(destination(phrase), route, phrase);
});
test("Only known destinations, with the same admin gate as navigation", () => {
  for (const phrase of [
    "open admin",
    "open admin dashboard",
    "delete all games",
    "do not open games",
    "open games and friends",
    "https://example.org",
    "Lisa",
    "",
  ])
    assert.equal(destination(phrase), "");
  assert.equal(destination("Lisa, open the admin panel", true), "admin");
});
import { answer, summarize } from "../src/lisaCommands.mjs";
test("Lisa handles text requests and follow-ups", () => {
  assert.equal(answer("Pick a game").pick, "games");
  assert.equal(answer("What should I watch?").pick, "screenfile");
  assert.equal(answer("another").pick, "again");
  assert.equal(answer("Find Batman").query, "batman");
  assert.equal(answer("Open admin", false).route, undefined);
  assert.equal(answer("My stats").stats, true);
  assert.match(
    summarize([
      { kind: "games", status: "completed" },
      { kind: "screenfile", status: "watching" },
    ]),
    /1 completed.*\n\nScreenFile · 1 saved\n1 watching/,
  );
});
