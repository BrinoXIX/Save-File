import { test } from "node:test";
import assert from "node:assert/strict";
import music from "../api/music.mjs";
test("Music requires membership and returns only metadata, cover and store link", async () => {
  Object.assign(process.env, {
    VITE_SUPABASE_URL: "https://test.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "test",
  });
  const original = global.fetch;
  let allow = false;
  global.fetch = async (input) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith("/rpc/sf_access")) return Response.json(allow);
    assert.equal(url.hostname, "itunes.apple.com");
    return Response.json({
      results: [
        {
          trackId: 19,
          trackName: "Six",
          artistName: "Nine",
          trackViewUrl: "https://music.apple.com/in/album/a",
          previewUrl: "x",
          artworkUrl100: "https://is1.mzstatic.com/image/100x100bb.jpg",
        },
      ],
    });
  };
  try {
    const res = {
      setHeader() {},
      status(code) {
        this.code = code;
        return this;
      },
      json(body) {
        this.body = body;
      },
    };
    const run = (headers) =>
      music({ url: "/api/music?q=six", method: "GET", headers }, res);
    await run({});
    assert.equal(res.code, 401);
    await run({ authorization: "Bearer test" });
    assert.equal(res.code, 403);
    allow = true;
    await run({ authorization: "Bearer test" });
    assert.match(res.body.songs[0].art, /400x400/);
    assert.equal(res.body.songs[0].previewUrl, undefined);
  } finally {
    global.fetch = original;
  }
});
