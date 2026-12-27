import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import test from "node:test";
import assert from "node:assert/strict";
test("Founder curation, private reviews, retired libraries", async () => {
  const db = new PGlite(),
    founder = "8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1",
    a = "00000000-0000-4000-8000-000000000001",
    b = "00000000-0000-4000-8000-000000000002";
  try {
    await db.exec(`create schema auth;create schema private;create role anon;create role authenticated;grant usage on schema auth,private to authenticated;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,banned_until timestamptz,deleted_at timestamptz);
insert into auth.users values('${founder}','owner@example.net',now()),('${b}','old@example.net',now());
create function auth.uid()returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;
create function private.sf_active()returns boolean language sql as $$select true$$;
create table sf_profiles(id uuid,username text,display_name text,avatar text);
grant select on sf_profiles to authenticated;
create table sf_devices(member uuid,last_sent timestamptz);
create table sf_pairs(sender uuid,recipient uuid,accepted boolean);
insert into auth.users values('00000000-0000-4000-8000-000000000003','friend@example.net',now());
insert into sf_pairs values('00000000-0000-4000-8000-000000000003','${founder}',true),('${founder}','${b}',false);
create table sf_people(id uuid);
insert into sf_people values ('${founder}');
alter table sf_people enable row level security;
create policy visible on sf_people for select using(true);
grant select on sf_people to anon,authenticated;`);
    const sql = await readFile(
      "supabase/migrations/20261227120000_private.sql",
      "utf8",
    );
    await db.exec(
      sql
        .replace(/^revoke execute on function public.savefile_shared.*$/m, "")
        .replace(/^revoke all on public.sf_prices.*$/m, ""),
    );
    const q = async (s) => (await db.query(s)).rows,
      role = async (uid) =>
        db.exec(`reset role;set test.uid='${uid}'; set role authenticated;`);
    await db.exec(
      "create table savefile_posts(id uuid);create table sf_comments(id uuid);grant select on savefile_posts,sf_comments to authenticated",
    );
    await db.exec(
      await readFile(
        "supabase/migrations/20261227130000_catalogue.sql",
        "utf8",
      ),
    );
    const friend = "00000000-0000-4000-8000-000000000003";
    await role(founder);
    await q("insert into sf_titles(source,label) values ('game:123','Game')");
    await q(
      `update sf_titles set links='[{"section":"dlc","title":"Expansion"}]'`,
    );
    await role(friend);
    assert.equal(
      (await q("select links from sf_titles"))[0].links[0].title,
      "Expansion",
    );
    await assert.rejects(
      q("insert into sf_titles(source,label) values ('tv:2','TV')"),
    );
    assert.equal((await q("delete from sf_titles returning source")).length, 0);
    assert.equal(
      (await q("update sf_titles set label='Oops' returning source")).length,
      0,
    );
    for (const name of [
      "sf_wall",
      "sf_threads",
      "sf_marks",
      "sf_tracks",
      "sf_comments",
      "savefile_posts",
    ])
      await assert.rejects(q("select * from " + name));
    await q(
      "insert into sf_title_reviews(source,rating,body) values('game:123',4,'Review')",
    );
    await assert.rejects(
      q("update sf_title_reviews set byline='Impersonation'"),
    );
    await q("update sf_title_reviews set body='Edited'");
    await role(b);
    assert.equal((await q("select * from sf_title_reviews")).length, 0);
    assert.equal((await q("select * from sf_titles")).length, 0);
    await role(founder);
    assert.equal(
      (await q("update sf_title_reviews set body='Oops' returning id")).length,
      0,
    );
    assert.equal(
      (await q("delete from sf_title_reviews returning body"))[0].body,
      "Edited",
    );
  } finally {
    await db.close();
  }
});
