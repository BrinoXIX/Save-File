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
    await db.exec(
      await readFile(
        "supabase/migrations/20261224113000_room_parts.sql",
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
    const partUpload = upload.replace(/,'([a-f0-9-]+)'/, ",'parts/$1/1'");
    await login(other);
    await assert.rejects(db.exec(partUpload));
    await assert.rejects(db.exec(add));
    await assert.rejects(db.exec(upload));
    await login(founder);
    await db.exec(add);
    await db.exec(partUpload);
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
import {
  uploadParts,
  readIndex,
  validateFile,
  pathFor,
  PART,
  LIMIT,
} from "../src/roomCrypto.mjs";
test("1 GB boundary, encrypted part order, legacy data, failure cleanup", async () => {
  const { key } = await unlockRoom("test passphrase for media");
  const type = "video/mp4";
  validateFile({ type, size: LIMIT });
  assert.throws(() => validateFile({ type, size: LIMIT + 1 }));
  const data = new Blob([new Uint8Array(PART), "last"], { type });
  const store = new Map();
  const id = await uploadParts(
    key,
    data,
    "",
    async (p, b) => {
      store.set(p, b);
    },
    async () => {},
    () => {},
  );
  assert.equal(store.size, 3);
  const m = await readIndex(key, id, store.get(id));
  assert.equal(m.size, PART + 4);
  assert.equal(m.type, type);
  const p = pathFor(id, 1);
  assert.equal(await (await unseal(key, p, store.get(p))).text(), "last");
  await assert.rejects(unseal(key, pathFor(id, 0), store.get(p)));
  assert.equal(
    (await readIndex(key, id, await seal(key, id, data))).legacy,
    true,
  );
  let clean = [];
  await assert.rejects(
    uploadParts(
      key,
      data,
      "",
      async () => {
        throw Error();
      },
      async (paths) => {
        clean = paths;
      },
      () => {},
    ),
  );
  assert.equal(clean.length, 1);
});
import vm from "node:vm";
test("Private video requests return only requested bytes and deny missing tabs", async () => {
  const env = {
    self: {
      addEventListener() {},
      clients: {
        get: async () => ({
          postMessage({ offset }, [port]) {
            port.postMessage(
              offset < 0
                ? { type: "video/mp4", size: 10 }
                : new Uint8Array(
                    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].slice(offset, offset + 3),
                  ).buffer,
            );
            port.close();
          },
        }),
      },
    },
    MessageChannel,
    ReadableStream,
    Response,
    Headers,
    Uint8Array,
    setTimeout,
    clearTimeout,
  };
  vm.runInNewContext(await readFile("public/club-worker.js", "utf8"), env);
  const request = (range) =>
    env.serveRoom(
      { clientId: "tab", request: { headers: new Headers({ range }) } },
      "token",
    );
  const r = await request("bytes=2-6");
  assert.equal(r.status, 206);
  assert.equal(r.headers.get("Content-Range"), "bytes 2-6/10");
  assert.deepEqual([...new Uint8Array(await r.arrayBuffer())], [2, 3, 4, 5, 6]);
  assert.equal((await request("bytes=12-")).status, 416);
  assert.equal((await env.serveRoom({}, "token")).status, 403);
});
test("The encrypted media index separates reels from ordinary private videos", async () => {
  const { key } = await unlockRoom(crypto.randomUUID());
  for (const reel of [true, false]) {
    const store = new Map();
    const id = await uploadParts(
      key,
      new Blob(["sample"], { type: "video/mp4" }),
      "",
      async (p, b) => store.set(p, b),
      async () => {},
      () => {},
      reel,
    );
    const blob = store.get(id);
    assert.equal((await readIndex(key, id, blob)).reel, reel);
    assert.equal((await blob.text()).includes('"reel"'), false);
  }
});
