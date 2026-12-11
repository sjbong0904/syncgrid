import { test } from "node:test";
import assert from "node:assert/strict";
import { buildShareSearch, decodeShareParams } from "../../src/lib/share-url.ts";

const YOUTUBE_LIVE = {
  provider: "youtube",
  kind: "live",
  mediaId: "dQw4w9WgXcQ",
  label: "Broadcast",
  offset: 0,
};

test("a shared live YouTube tile retains its kind, name and layout", () => {
  const state = {
    sources: [
      { ...YOUTUBE_LIVE, offset: 12 },
      { provider: "twitch", kind: "vod", mediaId: "12345", label: "", offset: -3 },
    ],
    masterTime: 90,
    playbackRate: 1,
    layout: {
      preset: "free",
      cols: 10000,
      rows: 10000,
      rects: [{ x: 10, y: 20, w: 100, h: 200, z: 1 }, null],
    },
  };
  assert.deepEqual(decodeShareParams(new URLSearchParams(buildShareSearch(state))), {
    ...state,
    sources: [YOUTUBE_LIVE, state.sources[1]],
  });
});

test("a live-only share omits master time", () => {
  const params = new URLSearchParams(buildShareSearch({
    sources: [YOUTUBE_LIVE], masterTime: 90, playbackRate: 1, layout: null,
  }));
  assert.equal(params.has("t"), false);
  assert.deepEqual(decodeShareParams(params)?.sources, [YOUTUBE_LIVE]);
});

test("YouTube live and VOD tokens share a media identity and VOD links still decode", () => {
  const params = new URLSearchParams("v=yt~dQw4w9WgXcQ~12.5&v=yl~dQw4w9WgXcQ");
  assert.deepEqual(decodeShareParams(params)?.sources, [
    { ...YOUTUBE_LIVE, kind: "vod", offset: 12.5, label: "" },
  ]);
});
