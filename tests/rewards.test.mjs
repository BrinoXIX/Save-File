import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
test("Rewards are account-scoped, permanent and idempotent on recheck", async () => {
  const db = new PGlite();
  try {
    const a = "aaaaaaaa-1111-1111-1111-111111111111",
      b = "bbbbbbbb-1111-1111-1111-111111111111";
    await db.exec(`create role anon;create role authenticated;create schema auth;create schema private;
 create table auth.users(id uuid primary key); insert into auth.users values ('${a}'),('${b}');
 create function auth.uid() returns uuid language sql as $$select current_setting('test.player')::uuid$$;
 create function private.sf_active() returns boolean language sql as $$select true$$;
 create table public.savefile_games(user_id uuid,data jsonb);
 create table public.screenfile_titles(user_id uuid,status text,rating numeric);
 insert into savefile_games select '${a}','{"status":"completed","rating":8}'::jsonb from generate_series(1,10);
 insert into screenfile_titles select '${a}','completed',null from generate_series(1,5);
 set test.player='${a}';`);
    await db.exec(
      await readFile(
        "supabase/migrations/20261226130000_archive_rewards.sql",
        "utf8",
      ),
    );
    const read = async () =>
      (await db.query("select public.archive_rewards() as r")).rows[0].r;
    await db.exec("set role anon");
    await assert.rejects(read);
    await db.exec("reset role;set role authenticated");
    const r = await read();
    assert.equal(r.bonus, 350);
    assert.deepEqual(await read(), r);
    await db.exec(
      "reset role;delete from savefile_games;update private.archive_rewards set checked=checked-1,streak=6",
    );
    assert.equal((await read()).bonus, 420);
    assert.equal((await read()).bonus, 420);
    await db.exec("update private.archive_rewards set checked=checked-3");
    assert.equal((await read()).streak, 1);
    assert.equal((await read()).bonus, 420);
    await db.exec("set test.player='" + b + "'");
    assert.equal((await read()).bonus, 0);
  } finally {
    await db.close();
  }
});
