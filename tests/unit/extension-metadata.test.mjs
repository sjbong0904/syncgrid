import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseTwitchChannelTitle,
  parseTwitchVideoTitle,
  placeholderTitle,
  readOpenGraph,
  titleFromTab,
} from "../../extension/metadata.js";

test("Open Graph tags are read in either attribute order and quote style", () => {
  const html = `<meta content="A &amp; B - Chan - Twitch" property="og:title"/>
    <meta property='og:image' content='https://x/thumb.jpg'>`;
  assert.equal(readOpenGraph(html, "title"), "A & B - Chan - Twitch");
  assert.equal(readOpenGraph(html, "image"), "https://x/thumb.jpg");
  assert.equal(readOpenGraph(html, "description"), null);
});

test("Twitch video titles split into title and channel", () => {
  const expected = { title: "Highlight: Stairs - Part 2", channel: "KinetikGhost" };
  assert.deepEqual(parseTwitchVideoTitle("Highlight: Stairs - Part 2 - KinetikGhost - Twitch"), expected);
  assert.deepEqual(parseTwitchVideoTitle("Highlight: Stairs - Part 2 - KinetikGhost on Twitch"), expected);
});

test("missing or locked Twitch videos give no title", () => {
  assert.equal(parseTwitchVideoTitle("Twitch"), null);
  assert.equal(parseTwitchVideoTitle(null), null);
  assert.equal(parseTwitchVideoTitle("KinetikGhost - Twitch"), null);
});

test("Twitch channel titles give the display name", () => {
  assert.equal(parseTwitchChannelTitle("KinetikGhost - Twitch"), "KinetikGhost");
  assert.equal(parseTwitchChannelTitle("Twitch"), null);
});

test("tab titles lose the site suffix and unread count", () => {
  assert.deepEqual(titleFromTab("(3) Me at the zoo - YouTube"), { title: "Me at the zoo", channel: "" });
  assert.deepEqual(titleFromTab("Stairs - KinetikGhost - Twitch"), { title: "Stairs", channel: "KinetikGhost" });
  assert.equal(titleFromTab("YouTube"), null);
  assert.equal(titleFromTab(""), null);
});

test("placeholders name the source", () => {
  assert.equal(placeholderTitle({ provider: "twitch", kind: "vod", mediaId: "123" }), "Twitch VOD 123");
  assert.equal(placeholderTitle({ provider: "twitch", kind: "live", mediaId: "chan" }), "chan");
  assert.equal(placeholderTitle({ provider: "youtube", kind: "vod", mediaId: "x" }), "YouTube video");
});
