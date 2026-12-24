import test from "node:test";
import assert from "node:assert/strict";
import { loopGif } from "../src/gif.mjs";
test("GIF display loops with a colour table, without changing original bytes", async () => {
  const raw = Buffer.from(
    "R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==",
    "base64",
  );
  const file = new Blob([raw], { type: "image/gif" });
  const once = Buffer.from(await (await loopGif(file)).arrayBuffer());
  assert.equal(once.indexOf("NETSCAPE2.0"), 22);
  assert.deepEqual(once.subarray(38), raw.subarray(19));
  const finite = Buffer.from(once);
  finite[35] = 5;
  assert.deepEqual(
    Buffer.from(
      await (
        await loopGif(new Blob([finite], { type: file.type }))
      ).arrayBuffer(),
    ),
    once,
  );
  assert.deepEqual(Buffer.from(await file.arrayBuffer()), raw);
});
