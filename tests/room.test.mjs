import { test } from "node:test";
import assert from "node:assert/strict";
import { unlockRoom, seal, unseal } from "../src/roomCrypto.mjs";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
test("Room media round trips and requires the matching code and file ID", async () => {
  const pass = crypto.randomUUID();
  const { key, envelope } = await unlockRoom(pass);
  const next = await unlockRoom(pass, envelope);
  await assert.rejects(unlockRoom("incorrect", envelope));
  for (const type of ["image/png", "video/mp4"]) {
    const blob = await seal(key, "a", new Blob(["sample"], { type }));
    assert.equal(blob.type, "application/octet-stream");
    const result = await unseal(next.key, "a", blob);
    assert.equal(result.type, type);
    assert.equal(await result.text(), "sample");
    await assert.rejects(unseal(key, "b", blob));
  }
  await assert.rejects(
    seal(key, "a", new Blob(["sample"], { type: "text/html" })),
  );
});
test("Only the founder can create or access room records and files", async () => {
  const db = new PGlite(),
    founder = "8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1",
    other = "11111111-1111-4111-8111-111111111111";
  try {
    await db.exec(`create schema auth;create schema private;create schema storage;create role anon;create role authenticated;
create table auth.users(id uuid primary key);insert into auth.users values ('${founder}'),('${other}');
create function auth.uid() returns uuid language sql stable as $$ select current_setting('request.jwt.claim.sub')::uuid $$;
grant usage on schema auth,private,storage to authenticated;
create function private.sf_active() returns boolean language sql stable as $$select true$$;
create table storage.buckets(id text,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text);alter table storage.objects enable row level security;
grant all on storage.objects to authenticated;`);
    await db.exec(
      await readFile(
        "supabase/migrations/20261224103000_founder_room.sql",
        "utf8",
      ),
    );
    const login = (id) =>
      db.exec(
        `reset role;set role authenticated;select set_config('request.jwt.claim.sub','${id}',false)`,
      );
    const add =
        "insert into public.sf_room_key(envelope) values(repeat('x',104))",
      upload = `insert into storage.objects values ('sf-private-room','${crypto.randomUUID()}')`;
    await login(other);
    await assert.rejects(db.exec(add));
    await assert.rejects(db.exec(upload));
    await login(founder);
    await db.exec(add);
    await db.exec(upload);
    for (const id of [other, founder]) {
      await login(id);
      for (const table of ["sf_room_key", "storage.objects"])
        assert.equal(
          (await db.query("select * from " + table)).rows.length,
          id === founder ? 1 : 0,
        );
      assert.equal(
        (await db.query("delete from storage.objects returning name")).rows
          .length,
        id === founder ? 1 : 0,
      );
    }
  } finally {
    await db.close();
  }
});
