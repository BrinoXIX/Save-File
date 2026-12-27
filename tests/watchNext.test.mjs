import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/tmdb.mjs";
test("ScreenFile discovery authenticates, separates movie and TV filters and preserves search and detail routes", async (t) => {
  Object.assign(process.env, {
    VITE_SUPABASE_URL: "https://fixture.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "fixture",
    TMDB_READ_ACCESS_TOKEN: "fixture",
  });
  let last;
  t.mock.method(globalThis, "fetch", async (input) => {
    const url = new URL(input.url || input);
    if(url.pathname.endsWith("/rpc/sf_access"))return Response.json(true);
    if (url.hostname === "fixture.supabase.co")
      return Response.json({ id: "test" });
    last = url;
    const row = {
      id: 1,
      name: "Title",
      first_air_date: "2021-10-20",
      poster_path: "/poster",
      overview: "Description",
    };
    return Response.json({
      results: [row, { ...row, adult: true }, { ...row, poster_path: null }],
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
        url: "/api/tmdb?" + query,
        headers: auth ? { authorization: "Bearer fixture" } : {},
      },
      res,
    );
  }
  assert.equal((await call("discover=1&type=tv", false))[0], 401);
  assert.equal((await call("discover=1&type=person"))[0], 400);
  assert.equal((await call("discover=1&type=tv&genre=bad"))[0], 400);
  assert.deepEqual(await call("discover=1&type=tv&genre=35"), [
    200,
    { results: [{ id: 1, title: "Title", release: "2021-10-20" }] },
  ]);
  assert.equal(last.pathname, "/3/discover/tv");
  assert.ok(last.searchParams.has("first_air_date.lte"));
  assert.equal(last.searchParams.get("with_genres"), "35");
  assert.equal(last.searchParams.get("include_adult"), "false");
  await call("discover=1&type=movie&first=1");
  assert.equal(last.pathname, "/3/discover/movie");
  assert.equal(last.searchParams.get("page"), "1");
  assert.ok(last.searchParams.has("primary_release_date.lte"));
  await call("search=title");
  assert.equal(last.pathname, "/3/search/multi");
  await call("id=5&type=movie&stills=1");
  assert.equal(last.pathname, "/3/movie/5");
  assert.equal(last.searchParams.get("append_to_response"), "credits,images");
});
