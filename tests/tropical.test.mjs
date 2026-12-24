import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
test("Island progress, rush window and accepted friends only", async () => {
  const db = new PGlite();
  try {
    const [a, b, c] = [1, 2, 3].map(
      (n) => "11111111-1111-4111-8111-11111111111" + n,
    );
    await db.exec(`create role anon;create role authenticated;create schema private;create schema auth;
create table auth.users(id uuid primary key);insert into auth.users values ('${a}'),('${b}'),('${c}');
create function auth.uid() returns uuid language sql stable as $$select '${a}'::uuid$$;
create function private.sf_active() returns boolean language sql stable as $$select true$$;
create table sf_people(id uuid,handle text);create table sf_pairs(sender uuid,recipient uuid,accepted boolean);
insert into sf_people values('${b}','friend'),('${c}','stranger');
insert into sf_pairs values('${a}','${b}',true),('${c}','${a}',false);`);
    await db.exec(
      await readFile("supabase/migrations/20261224160000_tropical.sql", "utf8"),
    );
    await db.exec(
      `insert into sf_tropical(member) values ('${b}'),('${c}');set role authenticated; select tropical_play('load')`,
    );
    await assert.rejects(db.query("select tropical_play('rush')"));
    await db.exec("select tropical_play('start');select tropical_play('rush')");
    assert.equal(
      (await db.query("select coins from sf_tropical")).rows[0].coins,
      15,
    );
    assert.deepEqual(
      (await db.query("select player from tropical_board()")).rows.map(
        (x) => x.player,
      ),
      ["You", "@friend"],
    );
    await assert.rejects(db.query("update sf_tropical set coins=999"));
  } finally {
    await db.close();
  }
});
