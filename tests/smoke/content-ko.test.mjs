import { test } from "node:test";
import assert from "node:assert/strict";
import { get } from "./helpers.mjs";
import { GUIDE_SLUGS } from "../../src/content/guides.ts";

const PATHS = ["/ko", "/ko/guides", ...GUIDE_SLUGS.map((slug) => `/ko/guides/${slug}`)];

const FORBIDDEN = [
  "Watch multiple videos in sync",
  "Synced to the same moment",
  "Is it free?",
  "Paste YouTube / Twitch URLs, one per line",
  "Short how-tos for watching",
  "min read",
  "Start watching",
  "Watch-along",
  "How to watch multiple YouTube videos at the same time",
];

function tagText(html, tag) {
  const match = html.match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
  if (!match) return "";
  return match[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

for (const path of PATHS) {
  test(`${path} title and h1 are Korean, and English source copy is absent`, async () => {
    const { html } = await get(path);
    assert.match(tagText(html, "title"), /[가-힣]/, `<title> on ${path}`);
    assert.match(tagText(html, "h1"), /[가-힣]/, `<h1> on ${path}`);
    for (const sentence of FORBIDDEN) {
      assert.equal(html.includes(sentence), false, `${path} contains ${JSON.stringify(sentence)}`);
    }
  });
}
