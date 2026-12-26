import { PGlite } from "@electric-sql/pglite";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { intents } from "../src/guide.mjs";
test("Guide routing understands paraphrases and keeps navigation in-app", () => {
  for (const [phrase, route] of Object.entries({
    "open games": "games",
    "where can I stream this?": "watch",
    "what should I play next": "discover",
    "what should I watch next": "screenfile/discover",
    "my movies": "screenfile",
    "track episodes": "episodes",
    "release dates": "radar",
    "send a request": "friends",
    "show my profile": "profile",
    "my avatar": "passport",
    "movie passport": "screenfile/passport",
    "steam sales": "prices",
    "take me to the dashboard": "dashboard",
  }))
    assert.equal(intents(phrase)[0]?.key, route, phrase);
  assert.ok(!intents("admin dashboard").some((x) => x.key === "admin"));
  assert.equal(intents("admin dashboard", true)[0]?.key, "admin");
  assert.deepEqual(intents("https://example.net"), []);
});
test("Feed hides individual actions, rejects private material and maintains totals", async () => {
  const db = new PGlite();
  const [a, b, p] = [1, 2, 3].map(
    (i) => "00000000-0000-4000-8000-00000000000" + i,
  );
  try {
    await db.exec(`create schema auth;create schema private;create role anon;create role authenticated;
 grant usage on schema private to authenticated;
 create table auth.users(id uuid primary key);insert into auth.users values ('${a}'),('${b}');
 create function auth.uid()returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;
 create function private.sf_active() returns boolean language sql as $$ select true $$;
 create table sf_entries(id uuid primary key);create table savefile_posts(id uuid primary key,published boolean);create table savefile_updates(id uuid primary key,published boolean);
 grant select on sf_entries,savefile_posts,savefile_updates to authenticated;
 insert into savefile_posts values('${p}',true),('${b}',false)`);
    await db.exec(
      await readFile("supabase/migrations/20261227090000_feed.sql", "utf8"),
    );
    const user = (id) =>
      db.exec("set role authenticated;set test.uid='" + id + "'");
    const add = (id, action) =>
      db.query(
        "insert into sf_feed_actions(source,item,action)values('post',$1,$2) returning item",
        [id, action],
      );
    const score = async () =>
      Number(
        (await db.query("select score from sf_feed_scores()")).rows[0]?.score,
      );
    await user(a);
    await add(p, "up");
    await add(p, "save");
    assert.equal(await score(), 1);
    await assert.rejects(add(p, "down"));
    await assert.rejects(add(b, "up"));
    await user(b);
    assert.equal(
      (await db.query("select * from sf_feed_actions")).rows.length,
      0,
    );
    await add(p, "down");
    assert.equal(await score(), 0);
    await db.exec("update sf_feed_actions set action='up'");
    assert.equal(await score(), 2);
    await db.exec("delete from sf_feed_actions");
    assert.equal(await score(), 1);
    await db.exec(
      "reset role;update savefile_posts set published=false;set role authenticated",
    );
    assert.equal(
      (await db.query("select * from sf_feed_scores()")).rows.length,
      0,
    );
    await db.exec("set role anon");
    await assert.rejects(db.query("select * from sf_feed_scores()"));
  } finally {
    await db.close();
  }
});
