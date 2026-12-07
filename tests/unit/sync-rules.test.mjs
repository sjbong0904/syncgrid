import { test } from "node:test";
import assert from "node:assert/strict";
import { driftAction, offsetsAtResume } from "../../src/lib/sync-rules.ts";

const PLAYING = { hasPlayedThisRun: true, isPaused: false, currentTime: 30, duration: 200 };

test("a playing player follows the master", () => {
  assert.equal(driftAction(PLAYING), "follow");
});

test("pausing one player after it played stops the master", () => {
  assert.equal(driftAction({ ...PLAYING, isPaused: true }), "stop-master");
});

test("a paused player that has not played yet is started", () => {
  assert.equal(driftAction({ ...PLAYING, hasPlayedThisRun: false, isPaused: true }), "start");
});

test("a player that reached its end is left alone", () => {
  assert.equal(driftAction({ ...PLAYING, isPaused: true, currentTime: 199.8 }), "leave");
  assert.equal(
    driftAction({ ...PLAYING, hasPlayedThisRun: false, isPaused: true, currentTime: 199.8 }),
    "leave",
  );
});

test("an unknown duration never counts as ended", () => {
  assert.equal(driftAction({ ...PLAYING, isPaused: true, duration: 0 }), "stop-master");
});

test("resuming fixes the offsets of players that kept running", () => {
  const offsets = offsetsAtResume(10, [
    { id: "ahead", currentTime: 14.5, isPaused: false },
    { id: "paused", currentTime: 30, isPaused: true },
  ]);
  assert.deepEqual(offsets, { ahead: 4.5 });
});
