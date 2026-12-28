import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import {
  unlockRoom,
  linkRoom,
  readIndex,
  uploadParts,
  unseal,
} from "../src/roomCrypto.mjs";
test("Link once, reopen with the account and read unchanged media", async () => {
  const original = await unlockRoom("original");
  const parts = new Map();
  const id = await uploadParts(
    original.key,
    new Blob(["abc"], { type: "image/png" }),
    "",
    async (k, v) => parts.set(k, v),
    async () => {},
    () => {},
    false,
    "night drive",
  );
  await assert.rejects(linkRoom("bad code", original.envelope, "account"));
  const linked = await linkRoom("original", original.envelope, "account");
  const current = await unlockRoom("account", linked.envelope);
  await assert.rejects(unlockRoom("friend", linked.envelope));
  assert.equal(
    (await readIndex(current.key, id, parts.get(id))).posterTitle,
    "night drive",
  );
  assert.ok(!(await parts.get(id).text()).includes("night drive"));
  const path = "parts/" + id + "/0";
  assert.equal(
    await (await unseal(current.key, path, parts.get(path))).text(),
    "abc",
  );
});
test("Invited members and founder cannot access each other's files or account keys", async () => {
  const db = new PGlite(),
    founder = "8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1",
    friend = crypto.randomUUID(),
    outsider = crypto.randomUUID();
  try {
    await db.exec(`create schema auth;create schema private;create schema storage;create schema extensions;create schema vault;create role anon;create role authenticated;
 create table auth.users(id uuid primary key);insert into auth.users values ('${founder}'),('${friend}'),('${outsider}');
 create function auth.uid() returns uuid language sql stable as $$ select current_setting('request.jwt.claim.sub')::uuid $$;
 grant usage on schema auth,private,storage to authenticated;
 create function private.sf_active() returns boolean language sql stable as $$select auth.uid() in ('${founder}','${friend}')$$;
 create table storage.buckets(id text,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(bucket_id text,name text,owner_id text);alter table storage.objects enable row level security;
 grant all on storage.objects to authenticated;
 create table vault.decrypted_secrets(id uuid default gen_random_uuid(),decrypted_secret text);
 create function extensions.gen_random_bytes(int) returns bytea language sql as $$select convert_to(gen_random_uuid()::text,'utf8')$$;
 create function vault.create_secret(text) returns uuid language sql as $$insert into vault.decrypted_secrets(decrypted_secret) values($1) returning id$$;`);
    for (const name of [
      "20261224103000_founder_room",
      "20261224113000_room_parts",
      "20261228123000_club19",
    ]) {
      const sql = await readFile(
        "supabase/migrations/" + name + ".sql",
        "utf8",
      );
      await db.exec(sql.split("-- Retire")[0]);
    }
    const login = (id) =>
      db.exec(
        `reset role;set role authenticated;select set_config('request.jwt.claim.sub','${id}',false)`,
      );
    const insert = (id, prefix = "") =>
      db.exec(
        `insert into storage.objects values('sf-private-room','${prefix}${crypto.randomUUID()}','${id}')`,
      );
    const accounts = [founder, friend];
    for (const id of accounts) {
      await login(id);
      await insert(id);
      await insert(id, "posters/");
      await db.exec(
        `select public.club19_wrap(auth.uid());insert into public.club19_keys values(auth.uid(),repeat('x',104))`,
      );
    }
    for (const id of [...accounts, outsider]) {
      await login(id);
      const other = id === founder ? friend : founder;
      await assert.rejects(insert(other));
      await assert.rejects(db.exec(`select public.club19_wrap('${other}')`));
      await assert.rejects(db.exec("select * from private.club19_secrets"));
      assert.deepEqual(
        (await db.query("select owner_id from storage.objects")).rows,
        id === outsider ? [] : [{ owner_id: id }, { owner_id: id }],
      );
      assert.deepEqual(
        (await db.query("select member from public.club19_keys")).rows,
        id === outsider ? [] : [{ member: id }],
      );
      assert.equal(
        (
          await db.query(
            `delete from storage.objects where owner_id='${other}' returning *`,
          )
        ).rows.length,
        0,
      );
    }
    await assert.rejects(insert(outsider));
    await login(friend);
    assert.equal(
      (await db.query("delete from storage.objects returning *")).rows.length,
      2,
    );
  } finally {
    await db.close();
  }
});
