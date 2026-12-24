import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
test("Branding is publicly readable, writable only by active founder. Retired game is closed", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon;create role authenticated;create schema auth;create schema private;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;
 create function private.sf_active() returns boolean language sql stable as $$select true$$;
 create table sf_people(id uuid,handle text);create table sf_pairs(sender uuid,recipient uuid,accepted boolean);`);
    for (const path of ["20261224160000_tropical", "20261224170000_site_logos"])
      await db.exec(
        await readFile("supabase/migrations/" + path + ".sql", "utf8"),
      );
    const change =
      "insert into sf_site_logos values('savefile','data:image/png;base64,AAAAAAAAAAAA')";
    await db.exec(
      "set role authenticated;set test.uid='11111111-1111-4111-8111-111111111111'",
    );
    await assert.rejects(db.query("select tropical_play('load')"));
    await assert.rejects(db.query(change));
    await db.exec("set test.uid='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1'");
    await db.query(change);
    await db.query(change.replace("savefile", "screenfile"));
    await db.exec(
      "set test.uid='11111111-1111-4111-8111-111111111111';delete from sf_site_logos;set role anon",
    );
    assert.equal(
      (await db.query("select * from sf_site_logos")).rows.length,
      2,
    );
    await assert.rejects(db.query(change));
    await db.exec(
      "set role authenticated;set test.uid='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1';delete from sf_site_logos where product='savefile'",
    );
    assert.equal(
      (await db.query("select product from sf_site_logos")).rows[0].product,
      "screenfile",
    );
  } finally {
    await db.close();
  }
});
