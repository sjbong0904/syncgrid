import { test } from "node:test";
import assert from "node:assert/strict";
import {
  getTimelineMode,
  timelineThumbPosition,
  timelineTimeAtPosition,
  TIMELINE_THUMB_SIZE,
} from "../../src/lib/master-timeline.ts";

const VOD = { kind: "vod", duration: 0 };
const LIVE = { kind: "live" };
const INSET = TIMELINE_THUMB_SIZE / 2;
const WIDTH = 100 + TIMELINE_THUMB_SIZE;

test("timeline mode counts live slots even while VOD durations are unknown", () => {
  assert.deepEqual(getTimelineMode([]), { mode: "empty", liveCount: 0 });
  assert.deepEqual(getTimelineMode([LIVE, LIVE]), { mode: "live-only", liveCount: 2 });
  assert.deepEqual(getTimelineMode([VOD]), { mode: "vod", liveCount: 0 });
  assert.deepEqual(getTimelineMode([LIVE, VOD, LIVE]), { mode: "mixed", liveCount: 2 });
});

test("pointer time is measured over the native thumb's travel", () => {
  assert.equal(timelineTimeAtPosition(INSET, WIDTH, 200), 0);
  assert.equal(timelineTimeAtPosition(INSET + 25, WIDTH, 200), 50);
  assert.equal(timelineTimeAtPosition(INSET + 50, WIDTH, 200), 100);
  assert.equal(timelineTimeAtPosition(WIDTH - INSET, WIDTH, 200), 200);
});

test("pointer time clamps to the bounds and rounds to the range step", () => {
  assert.equal(timelineTimeAtPosition(-20, WIDTH, 100), 0);
  assert.equal(timelineTimeAtPosition(WIDTH + 20, WIDTH, 100.09), 100);
  assert.equal(timelineTimeAtPosition(INSET + 10.16, WIDTH, 100), 10.2);
  assert.equal(timelineTimeAtPosition(INSET, TIMELINE_THUMB_SIZE, 100), 0);
  assert.equal(timelineTimeAtPosition(INSET + 25, WIDTH, 0), 0);
});

test("the scrub bubble centers on the thumb at either end and in the middle", () => {
  assert.equal(timelineThumbPosition(0, 100), `calc(0% + ${INSET}px)`);
  assert.equal(timelineThumbPosition(50, 100), "calc(50% + 0px)");
  assert.equal(timelineThumbPosition(100, 100), `calc(100% + ${-INSET}px)`);
});
