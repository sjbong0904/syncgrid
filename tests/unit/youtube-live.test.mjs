import { test } from "node:test";
import assert from "node:assert/strict";
import { isYouTubeLive } from "../../src/lib/youtube-live.ts";

test("a live flag identifies a broadcast before its duration loads", () => {
  assert.equal(isYouTubeLive(true, [0]), true);
  assert.equal(isYouTubeLive(undefined), false);
});

test("repeated duration growth identifies a live stream without a live flag", () => {
  assert.equal(isYouTubeLive(undefined, [0, 100, 102, 104]), true);
  assert.equal(isYouTubeLive(false, [100, 102, 104]), true);
});

test("metadata loading, fixed durations and one-off corrections do not indicate live", () => {
  assert.equal(isYouTubeLive(undefined, [0, 0, 100]), false);
  assert.equal(isYouTubeLive(undefined, [100, 100, 100]), false);
  assert.equal(isYouTubeLive(undefined, [100, 102, 102]), false);
  assert.equal(isYouTubeLive(undefined, [100, 100.1, 100.2]), false);
  assert.equal(isYouTubeLive(undefined, [100, 102, Infinity]), false);
  assert.equal(isYouTubeLive(undefined, [100, 102]), false);
});
