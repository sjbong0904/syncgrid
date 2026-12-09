import { test } from "node:test";
import assert from "node:assert/strict";
import { isVideoPage } from "../../extension/config.js";

test("YouTube video pages can be added", () => {
  assert.equal(isVideoPage("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), true);
  assert.equal(isVideoPage("https://www.youtube.com/live/dQw4w9WgXcQ"), true);
  assert.equal(isVideoPage("https://www.youtube.com/"), false);
});

test("Twitch channels and videos can be added", () => {
  assert.equal(isVideoPage("https://www.twitch.tv/videos/123456789"), true);
  assert.equal(isVideoPage("https://www.twitch.tv/some_streamer"), true);
  assert.equal(isVideoPage("https://www.twitch.tv/some_streamer/"), true);
  assert.equal(isVideoPage("https://www.twitch.tv/some_streamer?sr=a"), true);
});

test("Twitch pages that only look like channels cannot be added", () => {
  for (const path of ["directory", "settings", "downloads", "search", "Subscriptions"]) {
    assert.equal(isVideoPage(`https://www.twitch.tv/${path}`), false, path);
  }
  assert.equal(isVideoPage("https://www.twitch.tv/directory/category/chess"), false);
  assert.equal(isVideoPage("https://www.twitch.tv/some_streamer/clips"), false);
});
