import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import test from "node:test";
import assert from "node:assert/strict";
test("Invitations, private data, posts, replies and revocation", async () => {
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
    await assert.rejects(
      q(`insert into auth.users values('${a}','a@example.net',now())`),
    );
    await role("00000000-0000-4000-8000-000000000003");
    assert.equal((await q("select sf_access() ok"))[0].ok, true);
    await db.exec("reset role;update sf_pairs set accepted=true");
    await role(b);
    assert.equal((await q("select sf_access() ok"))[0].ok, false);
    assert.equal((await q("select * from sf_people")).length, 0);
    await assert.rejects(
      q("insert into sf_invites(email) values('old@example.net')"),
    );
    await role(founder);
    await q("insert into sf_invites(email) values('a@example.net')");
    await db.exec(
      `reset role;insert into auth.users values('${a}','a@example.net')`,
    );
    await role(a);
    assert.equal((await q("select sf_access() ok"))[0].ok, false);
    await db.exec(
      `reset role;update auth.users set email_confirmed_at=now() where id='${a}'`,
    );
    await role(a);
    assert.equal((await q("select sf_access() ok"))[0].ok, true);
    await assert.rejects(
      q("insert into sf_wall(body,byline) values('hello','other')"),
    );
    const id = (
      await q("insert into sf_wall(body) values('first') returning id")
    )[0].id;
    await q(
      `insert into sf_marks(post,kind) values('${id}','like'),('${id}','save')`,
    );
    await q(
      "insert into sf_tracks(track,title,artist) values('1','Title','Artist')",
    );
    await role(founder);
    assert.equal((await q("select * from sf_marks")).length, 1);
    assert.equal((await q("select * from sf_tracks")).length, 0);
    const cid = (
      await q(
        `insert into sf_threads(post,body) values('${id}','hi') returning id`,
      )
    )[0].id;
    await role(a);
    await q(
      `insert into sf_threads(post,body,parent) values('${id}','hey','${cid}')`,
    );
    await role(founder);
    await q("delete from sf_invites");
    await role(a);
    assert.equal((await q("select * from sf_wall")).length, 0);
    await assert.rejects(q("insert into sf_wall(body) values('no')"));
    await db.exec("reset role;set role anon");
    await assert.rejects(q("select * from sf_people"));
  } finally {
    await db.close();
  }
});
