import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/rawg.mjs";
test("Authenticated discovery filters RAWG, hides key and returns store links", async (t) => {
  Object.assign(process.env, {
    VITE_SUPABASE_URL: "https://fixture.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "fixture",
    RAWG_API_KEY: "secret-fixture",
  });
  let last;
  t.mock.method(globalThis, "fetch", async (input) => {
    const url = new URL(input.url || input);
    if(url.pathname.endsWith("/rpc/sf_access"))return Response.json(true);
    if (url.hostname === "fixture.supabase.co")
      return Response.json({ id: "test" });
    last = url;
    return Response.json({
      next: "secret-fixture",
      results: [
        {
          id: 4,
          name: "Pick",
          released: "2020-02-10",
          background_image: "img",
          url: "https://store.steampowered.com/app/4/",
        },
        { id: 5, tba: true },
      ],
    });
  });
  async function call(query, auth = true) {
    const res = {
      setHeader() {},
      status(code) {
        this.code = code;
        return this;
      },
      json(body) {
        return [this.code, body];
      },
    };
    return handler(
      {
        method: "GET",
        url: "/api/rawg?" + query,
        headers: auth ? { authorization: "Bearer fixture" } : {},
      },
      res,
    );
  }
  assert.equal((await call("discover=1", false))[0], 401);
  assert.equal((await call("discover=1&genre=unknown"))[0], 400);
  assert.deepEqual(await call("discover=1&platform=2&genre=4"), [
    200,
    { results: [{ id: 4, name: "Pick" }] },
  ]);
  assert.equal(last.searchParams.get("parent_platforms"), "2");
  assert.equal(last.searchParams.get("genres"), "4");
  assert.ok(Number(last.searchParams.get("page")) >= 1);
  await call("id=4&stores=1");
  assert.equal(last.pathname, "/api/games/4/stores");
  await call("id=4");
  assert.equal(last.pathname, "/api/games/4");
});
