import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
test("Banner settings stay private for each member", async () => {
  const db = new PGlite();
  const a = "11111111-1111-4111-8111-111111111111",
    b = "22222222-2222-4222-8222-222222222222";
  try {
    await db.exec(`create schema auth;create schema private;create role anon;create role authenticated;
 create table auth.users(id uuid primary key);insert into auth.users values ('${a}'),('${b}');
 create function auth.uid() returns uuid language sql stable as $$ select current_setting('request.jwt.claim.sub')::uuid $$;
 grant usage on schema auth,private to authenticated;
 create function private.sf_active() returns boolean language sql stable as $$select true$$;`);
    await db.exec(
      await readFile("supabase/migrations/20261224090000_banners.sql", "utf8"),
    );
    const login = async (id) =>
      db.exec(
        "reset role;set role authenticated;select set_config('request.jwt.claim.sub','" +
          id +
          "',false)",
      );
    await login(a);
    const { rows } = await db.query(
      "insert into sf_banners(slot,settings) values ('dashboard','{}') returning slot",
    );
    assert.equal(rows.length, 1);
    await login(b);
    assert.equal((await db.query("select * from sf_banners")).rows.length, 0);
    assert.equal(
      (await db.query("delete from sf_banners returning slot")).rows.length,
      0,
    );
    await assert.rejects(
      db.query(
        "insert into sf_banners(slot,settings,member) values ('game:a','{}',$1)",
        [a],
      ),
    );
    await login(a);
    assert.equal(
      (await db.query("update sf_banners set settings='{}' returning slot")).rows
        .length,
      1,
    );
    assert.equal(
      (await db.query("delete from sf_banners returning slot")).rows.length,
      1,
    );
  } finally {
    await db.close();
  }
});
