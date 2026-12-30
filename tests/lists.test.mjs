import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("Mixed lists are private, member-only and safe from stale saves", async () => {
  const db = new PGlite();
  const owner = crypto.randomUUID();
  const other = crypto.randomUUID();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create schema private;
      create table auth.users(id uuid primary key);
      insert into auth.users values ('${owner}'), ('${other}');
      create function auth.uid() returns uuid language sql stable as
        $$ select current_setting('request.jwt.claim.sub')::uuid $$;
      create function private.sf_active() returns boolean language sql stable as
        $$ select current_setting('app.active')::boolean $$;
      grant usage on schema auth, private to authenticated;`);
    await db.exec(
      await readFile(
        new URL(
          "../supabase/migrations/20261230155056_private_lists.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    await db.exec(
      `set role authenticated; set request.jwt.claim.sub='${owner}'; set app.active='true';`,
    );
    const saved = await db.query(`
      insert into sf_lists(name,entries) values ('Friday',array['games/a','screenfile/b'])
      returning user_id, entries`);
    assert.deepEqual(saved.rows, [
      { user_id: owner, entries: ["games/a", "screenfile/b"] },
    ]);
    await assert.rejects(
      db.exec("insert into sf_lists(name) values (' FRIDAY ')"),
      { code: "23505" },
    );
    const rename =
      "update sf_lists set name='Weekend', revision=1 where revision=0 returning name";
    assert.equal((await db.query(rename)).rows.length, 1);
    assert.equal((await db.query(rename)).rows.length, 0);

    await db.exec(`set request.jwt.claim.sub='${other}'`);
    for (const query of [
      "select name from sf_lists",
      "update sf_lists set name='Other' returning name",
      "delete from sf_lists returning name",
    ]) {
      assert.deepEqual((await db.query(query)).rows, []);
    }
    await assert.rejects(
      db.query("insert into sf_lists(name,user_id) values ('Other',$1)", [
        owner,
      ]),
      { code: "42501" },
    );
    await db.exec("insert into sf_lists(name) values ('Weekend')");
    await db.exec(
      `set request.jwt.claim.sub='${owner}'; set app.active='false';`,
    );
    assert.deepEqual((await db.query("select name from sf_lists")).rows, []);
    await assert.rejects(
      db.exec("insert into sf_lists(name) values ('Other')"),
      { code: "42501" },
    );
    await db.exec("set app.active='true'");
    assert.deepEqual(
      (await db.query("delete from sf_lists returning name")).rows,
      [{ name: "Weekend" }],
    );
    await db.exec("set role anon");
    await assert.rejects(db.query("select * from sf_lists"), { code: "42501" });
  } finally {
    await db.close();
  }
});
