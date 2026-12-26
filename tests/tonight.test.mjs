import { PGlite } from "@electric-sql/pglite";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
test("Only accepted friends see a shortlist and each owns their vote", async () => {
  const db = new PGlite();
  try {
    const [a, b, c, p, q] = [1, 2, 3, 4, 5].map(
      (i) => "00000000-0000-4000-8000-00000000000" + i,
    );
    await db.exec(`create role anon;create role authenticated;create schema private;create schema auth;
 create table auth.users(id uuid primary key);insert into auth.users values ('${a}'),('${b}'),('${c}');
 create function auth.uid() returns uuid language sql as $$select current_setting('test.player')::uuid$$;
 create function private.sf_active() returns boolean language sql as $$select true$$;
 create table sf_pairs(id uuid primary key,sender uuid,recipient uuid,accepted boolean);
 grant select on sf_pairs to authenticated;
 insert into sf_pairs values ('${p}','${a}','${b}',true),('${q}','${a}','${c}',false);`);
    await db.exec(
      await readFile("supabase/migrations/20261226143000_tonight.sql", "utf8"),
    );
    const player = (id) => db.exec("set test.player='" + id + "'");
    const add = (pair) =>
      db.query(
        "insert into sf_nights(pair,title,kind) values ($1,'Movie','movie') returning id",
        [pair],
      );
    await db.exec("set role authenticated");
    await player(a);
    await assert.rejects(add(q));
    const id = (await add(p)).rows[0].id;
    const vote = () =>
      db.query("insert into sf_ballots(nomination,vote) values ($1,true)", [
        id,
      ]);
    await vote();
    await player(c);
    await assert.rejects(vote());
    for (const table of ["sf_nights", "sf_ballots"])
      assert.equal((await db.query("select * from " + table)).rows.length, 0);
    await player(b);
    await vote();
    assert.equal(
      (await db.query("update sf_ballots set vote=false returning voter")).rows
        .length,
      1,
    );
    assert.equal((await db.query("select * from sf_ballots")).rows.length, 2);
    assert.equal(
      (await db.query("delete from sf_nights returning id")).rows.length,
      0,
    );
    await player(a);
    await db.query("delete from sf_nights");
    assert.equal((await db.query("select * from sf_ballots")).rows.length, 0);
  } finally {
    await db.close();
  }
});
