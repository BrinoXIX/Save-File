import { PGlite } from "@electric-sql/pglite";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
test("Private follows, Steam worker, target transitions and vote reveal", async () => {
  const db = new PGlite();
  const [a, b, p] = [1, 2, 3].map(
    (i) => "00000000-0000-4000-8000-00000000000" + i,
  );
  try {
    await db.exec(`create schema auth;create schema private;create role anon;create role authenticated;
 create table auth.users(id uuid primary key);insert into auth.users values ('${a}'),('${b}');
 create function auth.uid()returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;
 create function private.sf_active() returns boolean language sql as $$ select true $$;
 create table sf_pairs(id uuid primary key,sender uuid,recipient uuid,accepted boolean);
 grant select on sf_pairs to authenticated;insert into sf_pairs values ('${p}','${a}','${b}',true);
 create schema net;create table net._http_response(id bigint, status_code int,content text);
 create function net.http_get(url text,timeout_milliseconds int) returns bigint language sql as $$ select 1::bigint $$;`);
    for (const f of ["20261226143000_tonight", "20261226180000_planner"])
      await db.exec(
        (await readFile("supabase/migrations/" + f + ".sql", "utf8")).split(
          "select cron.schedule",
        )[0],
      );
    const user = (id) =>
      db.exec("set role authenticated;set test.uid='" + id + "'");
    const rows = async (table) =>
      (await db.query("select * from " + table)).rows;
    await user(a);
    await db.exec(`insert into sf_prices(id,title,target)values(620,'test',21000);insert into sf_radar(id,kind,title,release_date)values(620,'game','test',current_date);
 insert into sf_nights(pair,title,kind)values('${p}','test','game');insert into sf_ballots(nomination,vote)select id,true from sf_nights`);
    await assert.rejects(db.exec("update sf_prices set current_price=0"));
    await user(b);
    for (const table of ["sf_prices", "sf_radar", "sf_ballots"])
      assert.equal((await rows(table)).length, 0);
    await db.exec(
      "insert into sf_ballots(nomination,vote) select id,true from sf_nights",
    );
    assert.equal((await rows("sf_ballots")).length, 2);
    await db.exec(
      `reset role;select private.sf_steam_tick();insert into net._http_response values(1,200,'{"620":{"data":{"price_overview":{"currency":"INR","final":20000}}}}');select private.sf_steam_tick()`,
    );
    await user(a);
    const [hit] = await rows("sf_prices");
    assert.ok(hit.alert_at);
    assert.equal(hit.lowest, 20000);
    await db.exec("update sf_prices set target=15000");
    assert.equal((await rows("sf_prices"))[0].alert_at, null);
  } finally {
    await db.close();
  }
});
