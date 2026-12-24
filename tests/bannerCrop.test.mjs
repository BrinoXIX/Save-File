import { test } from "node:test";
import assert from "node:assert/strict";
import { moveCrop, cropRect } from "../src/cropMath.mjs";
const a = { x: 50, y: 50, zoom: 100 };
test("zoom keeps cursor on the same image point at different preview sizes", () => {
  for (const [w, h] of [
    [310, 500],
    [800, 240],
    [1920, 640],
  ]) {
    const z = moveCrop(a, 2000, 1000, w, h, 0, 0, 225, 0.2, 0.8);
    const before = cropRect(2000, 1000, w / h),
      after = cropRect(2000, 1000, w / h, 2.25, z.x, z.y);
    assert.ok(
      Math.abs(before.x + 0.2 * before.width - after.x - 0.2 * after.width) <
        1e-6,
    );
    assert.ok(
      Math.abs(before.y + 0.8 * before.height - after.y - 0.8 * after.height) <
        1e-6,
    );
  }
});
test("drag moves artwork with finger and clamps at both edges", () => {
  const b = { ...a, zoom: 200 };
  assert.deepEqual(moveCrop(b, 900, 900, 300, 300, 30, -30), {
    x: 40,
    y: 60,
    zoom: 200,
  });
  assert.deepEqual(moveCrop(b, 900, 900, 300, 300, -900, 900, 650), {
    x: 100,
    y: 0,
    zoom: 400,
  });
  assert.deepEqual(moveCrop(a, 900, 900, 300, 300, 2, 0, 50), a);
});
