import { test } from "node:test";
import assert from "node:assert/strict";
import { get } from "./helpers.mjs";

const GUIDE = "watch-multiple-youtube-videos-at-once";

test("/ includes the English home copy", async () => {
  const { html } = await get("/");
  assert.match(html, /Watch multiple videos in sync/);
  assert.match(html, /Synced to the same moment/);
  assert.match(html, /Is it free\?/);
  assert.match(html, /Paste YouTube \/ Twitch URLs, one per line/);
  assert.match(html, /Watch-along/);
});

test("/guides includes the English index copy", async () => {
  const { html } = await get("/guides");
  assert.match(html, /Short how-tos for watching and comparing videos in sync\./);
  assert.match(html, /4 min read/);
});

test(`/guides/${GUIDE} includes the English guide copy`, async () => {
  const { html } = await get(`/guides/${GUIDE}`);
  assert.match(html, /How to watch multiple YouTube videos at the same time/);
  assert.match(html, /Updated November 28, 2026/);
  assert.match(html, /Start watching/);
});

test('/ja guide links use href="/ja/guides/..."', async () => {
  const { html } = await get("/ja");
  assert.match(html, /href="\/ja\/guides\/watch-multiple-youtube-videos-at-once"/);
});

test('/ja/guides links use href="/ja/guides/..."', async () => {
  const { html } = await get("/ja/guides");
  assert.match(html, /href="\/ja\/guides\//);
});
