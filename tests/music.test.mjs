import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/music.mjs";
test("Retired music service no longer contacts the provider",()=>{
 handler({}, {status(code){assert.equal(code,410);return this},json(data){assert.ok(data.error)}})
})
