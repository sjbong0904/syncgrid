import { test } from "node:test";
import assert from "node:assert/strict";
import { get } from "./helpers.mjs";

const GUIDE_SLUGS = [
  "watch-multiple-youtube-videos-at-once",
  "sync-twitch-vods-side-by-side",
  "compare-videos-side-by-side",
];

const PATHS = ["/ja", "/ja/guides", ...GUIDE_SLUGS.map((slug) => `/ja/guides/${slug}`)];

const KANA_OR_KANJI = /[぀-ヿ一-龯]/;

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
  return match ? match[1].replace(/<[^>]+>/g, "").trim() : "";
}

for (const path of PATHS) {
  test(`${path} title and h1 are Japanese, and English copy is gone`, async () => {
    const { status, html } = await get(path);
    assert.equal(status, 200);
    assert.match(tagText(html, "title"), KANA_OR_KANJI, `<title> on ${path}`);
    assert.match(tagText(html, "h1"), KANA_OR_KANJI, `<h1> on ${path}`);
    for (const phrase of FORBIDDEN) {
      assert.equal(html.includes(phrase), false, `${path} still contains ${JSON.stringify(phrase)}`);
    }
  });
}
