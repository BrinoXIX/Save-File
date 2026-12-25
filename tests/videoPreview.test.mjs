import test from "node:test";
import assert from "node:assert/strict";
import { observePreview } from "../src/videoPreview.mjs";
test("video tiles mute before autoplay and release on scroll, hide and late unlock", async () => {
  globalThis.document = new EventTarget();
  let visit,
    played = 0,
    released = 0,
    resolve,
    playing = false;
  globalThis.IntersectionObserver = class {
    constructor(cb) {
      visit = (isIntersecting) => cb([{ isIntersecting }]);
    }
    observe() {}
    disconnect() {}
  };
  const video = Object.assign(new EventTarget(), {
    muted: false,
    src: "",
    play() {
      assert.ok(this.muted);
      played++;
    },
    pause() {},
    removeAttribute() {
      this.src = "";
    },
    load() {},
  });
  const source = {
    src: "preview",
    stop() {
      released++;
    },
  };
  const tick = () => new Promise((r) => setImmediate(r));
  const dispose = observePreview(
    video,
    async () => source,
    (x) => (playing = x),
  );
  visit(true);
  await tick();
  assert.ok(playing);
  assert.equal(played, 1);
  visit(false);
  assert.equal(released, 1);
  assert.equal(video.src, "");
  visit(true);
  await tick();
  document.hidden = true;
  document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(released, 2);
  assert.equal(video.src, "");
  dispose();
  document.hidden = false;
  const cleanup = observePreview(
    video,
    () => new Promise((r) => (resolve = r)),
    () => {},
  );
  visit(true);
  cleanup();
  resolve(source);
  await tick();
  assert.equal(released, 3);
  assert.equal(played, 2);
});
