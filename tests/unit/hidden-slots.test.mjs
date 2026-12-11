import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      return nextResolve(new URL(`../../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
    }
    return nextResolve(specifier, context);
  },
});
const { getMasterDuration, useSessionStore } = await import("../../src/store/session.ts");
const { currentShareState } = await import("../../src/lib/share-sync.ts");
const { visibleLayout } = await import("../../src/lib/layouts.ts");
const { registerPlayer, unregisterPlayer } = await import("../../src/lib/player-registry.ts");
const {
  clearPauseHold, playAll, setSlotHidden, startDriftLoop, startOffsetCaptureLoop,
  stopDriftLoop, stopOffsetCaptureLoop,
} = await import("../../src/lib/sync-engine.ts");
hooks.deregister();

const state = useSessionStore.getState;
let nextSource;

test.beforeEach(() => {
  state().resetSession();
  nextSource = 0;
});

function source(number) {
  const mediaId = String(number);
  return { provider: "youtube", kind: "vod", mediaId, offset: 0, sourceKey: `youtube:vod:${mediaId}` };
}

function add(count) {
  state().addVideos(Array.from({ length: count }, () => source(nextSource++)));
}

function sharedInput(numbers) {
  return {
    sources: numbers.map((number) => ({ ...source(number), label: "" })),
    masterTime: 0,
    playbackRate: 1,
    layout: null,
  };
}

test("hiding marks one slot and keeps the timeline length", () => {
  add(2);
  const [first, second] = state().slots;
  state().setSlotStatus(first.id, "ready", { duration: 100 });
  state().setSlotStatus(second.id, "ready", { duration: 60 });
  state().setHidden(first.id, true);
  assert.deepEqual(state().slots.map((slot) => Boolean(slot.isHidden)), [true, false]);
  assert.equal(getMasterDuration(state().slots), 100);
});

test("reloading the same videos from the URL keeps them hidden by source", () => {
  add(2);
  state().setHidden(state().slots[1].id, true);
  state().loadShared(sharedInput([0, 1]));
  assert.deepEqual(state().slots.map((slot) => Boolean(slot.isHidden)), [false, true]);
  state().loadShared(sharedInput([1, 0]));
  assert.deepEqual(state().slots.map((slot) => Boolean(slot.isHidden)), [true, false]);
});

test("a link with different videos starts with everything shown", () => {
  add(2);
  state().setHidden(state().slots[1].id, true);
  state().loadShared(sharedInput([1, 2]));
  assert.equal(state().slots.some((slot) => slot.isHidden), false);
});

test("hidden state survives storage while highlights are transient", () => {
  add(2);
  const [first, second] = state().slots;
  state().setHidden(second.id, true);
  state().setHighlighted(first.id);
  const { partialize, merge } = useSessionStore.persist.getOptions();
  const persisted = partialize(state());
  assert.equal("highlightedId" in persisted, false);
  state().resetSession();
  const hydrated = merge(JSON.parse(JSON.stringify(persisted)), state());
  assert.deepEqual(hydrated.slots.map((slot) => slot.isHidden), [false, true]);
  assert.equal(hydrated.highlightedId, null);
});

test("share links include hidden videos without their hidden state", () => {
  add(2);
  const before = currentShareState();
  state().setHidden(state().slots[0].id, true);
  const after = currentShareState();
  assert.deepEqual(after, before);
  assert.equal(after.sources.some((source) => "isHidden" in source), false);
});

let clock = Date.now();

function mockTimers(t) {
  clock += 10_000;
  t.mock.timers.enable({ apis: ["Date", "setInterval", "setTimeout"], now: clock });
  t.mock.method(performance, "now", () => Date.now());
  globalThis.window = { setInterval, clearInterval, setTimeout, clearTimeout };
  t.after(() => {
    stopDriftLoop();
    stopOffsetCaptureLoop();
    clearPauseHold();
    delete globalThis.window;
  });
}

function mockPlayer(t, slot, { currentTime = 30, isPaused = false } = {}) {
  const player = {
    provider: slot.provider,
    canSeek: slot.kind === "vod",
    play: t.mock.fn(),
    pause: t.mock.fn(),
    seekTo: t.mock.fn(),
    setPlaybackRate: t.mock.fn(),
    getCurrentTime: t.mock.fn(() => currentTime),
    getDuration: () => slot.duration,
    isPaused: () => isPaused,
    mute: t.mock.fn(),
    unMute: t.mock.fn(),
    destroy: t.mock.fn(),
  };
  registerPlayer(slot.id, player);
  t.after(() => unregisterPlayer(slot.id));
  return player;
}

test("hiding pauses that player only", (t) => {
  mockTimers(t);
  add(2);
  const [first, second] = state().slots;
  const firstPlayer = mockPlayer(t, first);
  const secondPlayer = mockPlayer(t, second);
  state().setPlaying(true);
  setSlotHidden(first.id, true);
  assert.equal(firstPlayer.pause.mock.callCount(), 1);
  assert.equal(secondPlayer.pause.mock.callCount(), 0);
  assert.equal(state().isPlaying, true);
});

test("hiding the last visible video stops the master", (t) => {
  mockTimers(t);
  add(1);
  const [slot] = state().slots;
  mockPlayer(t, slot);
  state().setPlaying(true);
  startDriftLoop();
  setSlotHidden(slot.id, true);
  const stoppedAt = state().masterTime;
  assert.equal(state().isPlaying, false);
  t.mock.timers.tick(3000);
  assert.equal(state().masterTime, stoppedAt);
});

test("playAll does nothing when every video is hidden", async (t) => {
  mockTimers(t);
  add(1);
  const [slot] = state().slots;
  const player = mockPlayer(t, slot);
  state().setHidden(slot.id, true);
  const playing = playAll();
  t.mock.timers.tick(3000);
  await playing;
  assert.equal(player.play.mock.callCount(), 0);
  assert.equal(player.seekTo.mock.callCount(), 0);
  assert.equal(state().isPlaying, false);
});

test("hiding the last video during a seek prevents pending playback", async (t) => {
  mockTimers(t);
  add(1);
  const [slot] = state().slots;
  const player = mockPlayer(t, slot, { currentTime: 10 });
  state().setMasterTime(30);
  const playing = playAll();
  setSlotHidden(slot.id, true);
  t.mock.timers.tick(3000);
  await playing;
  assert.equal(player.play.mock.callCount(), 0);
  assert.equal(state().isPlaying, false);
});

test("showing the last video again does not resume a cancelled play request", async (t) => {
  mockTimers(t);
  add(1);
  const [slot] = state().slots;
  const player = mockPlayer(t, slot, { currentTime: 10 });
  state().setMasterTime(30);
  const playing = playAll();
  setSlotHidden(slot.id, true);
  setSlotHidden(slot.id, false);
  t.mock.timers.tick(3000);
  await playing;
  assert.equal(player.play.mock.callCount(), 0);
  assert.equal(state().isPlaying, false);
});

test("showing seeks to the master time before playing", (t) => {
  mockTimers(t);
  add(1);
  const [slot] = state().slots;
  const player = mockPlayer(t, slot);
  state().setHidden(slot.id, true);
  state().setPlaying(true);
  state().setMasterTime(30);
  state().setOffset(slot.id, 2);
  player.play.mock.mockImplementation(() => {
    assert.equal(state().slots[0].isHidden, false);
    assert.deepEqual(player.seekTo.mock.calls.map((call) => call.arguments), [[32]]);
  });
  setSlotHidden(slot.id, false);
  assert.equal(player.play.mock.callCount(), 1);
  assert.ifError(player.play.mock.calls[0].error);
});

test("showing a live stream resumes it when the master is playing", (t) => {
  mockTimers(t);
  state().addVideos([{ provider: "twitch", kind: "live", mediaId: "channel", offset: 0, sourceKey: "twitch:live:channel" }]);
  const [slot] = state().slots;
  const player = mockPlayer(t, slot);
  state().setHidden(slot.id, true);
  state().setPlaying(true);
  setSlotHidden(slot.id, false);
  assert.equal(player.play.mock.callCount(), 1);
  assert.equal(player.seekTo.mock.callCount(), 0);
});

test("showing does not capture a stale position as a new offset", (t) => {
  mockTimers(t);
  add(1);
  const [slot] = state().slots;
  const player = mockPlayer(t, slot, { currentTime: 10 });
  state().setSlotStatus(slot.id, "ready");
  state().setHidden(slot.id, true);
  state().setPlaying(true);
  state().setMasterTime(30);
  state().setOffset(slot.id, 2);
  startOffsetCaptureLoop();
  setSlotHidden(slot.id, false);
  for (let elapsed = 0; elapsed < 3000; elapsed += 200) t.mock.timers.tick(200);
  assert.equal(state().slots[0].offset, 2);
  player.getCurrentTime.mock.mockImplementation(() => 32);
  t.mock.timers.tick(200);
  player.getCurrentTime.mock.mockImplementation(() => 35);
  t.mock.timers.tick(200);
  assert.equal(state().slots[0].offset, 5);
});

test("showing a video past its end keeps its offset", (t) => {
  mockTimers(t);
  add(1);
  const [slot] = state().slots;
  mockPlayer(t, slot, { currentTime: 25 });
  state().setSlotStatus(slot.id, "ready", { duration: 25 });
  state().setHidden(slot.id, true);
  state().setMasterTime(30);
  state().setOffset(slot.id, 2);
  startOffsetCaptureLoop();
  setSlotHidden(slot.id, false);
  for (let elapsed = 0; elapsed < 3000; elapsed += 200) t.mock.timers.tick(200);
  assert.equal(state().slots[0].offset, 2);
});

test("visibleLayout drops hidden ids and keeps the rest in place", () => {
  const layout = {
    preset: "free",
    rects: {
      a: { x: 0, y: 0, w: 4000, h: 4000 },
      b: { x: 5000, y: 0, w: 4000, h: 4000 },
    },
    order: ["a", "b"],
  };
  const original = structuredClone(layout);
  assert.deepEqual(visibleLayout(layout, new Set(["a"])), {
    preset: "free",
    rects: { b: original.rects.b },
    order: ["b"],
  });
  assert.deepEqual(layout, original);
});
