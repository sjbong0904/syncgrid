import { test } from "node:test";
import assert from "node:assert/strict";
import { get } from "./helpers.mjs";

const GUIDE = "watch-multiple-youtube-videos-at-once";

function anchors(html) {
  const out = [];
  const re = /<a\b([^>]*)>/gi;
  let m;
  while ((m = re.exec(html))) {
    const attrs = m[1];
    const attr = (name) => {
      const found = new RegExp(`\\b${name}="([^"]*)"`, "i").exec(attrs);
      return found ? found[1] : null;
    };
    out.push({
      href: attr("href"),
      hreflang: attr("hreflang"),
      ariaCurrent: attr("aria-current"),
    });
  }
  return out;
}

test("/ja header guide link, language switcher, open viewer, privacy", async () => {
  const { status, html } = await get("/ja");
  assert.equal(status, 200);
  const links = anchors(html);

  assert.ok(
    links.some((a) => a.href === "/ja/guides"),
    'header guide link href="/ja/guides"',
  );

  const en = links.find((a) => a.hreflang === "en");
  const ko = links.find((a) => a.hreflang === "ko");
  const ja = links.find((a) => a.hreflang === "ja");
  assert.equal(en?.href, "/");
  assert.equal(ko?.href, "/ko");
  assert.equal(ja?.href, "/ja");
  assert.equal(ja?.ariaCurrent, "true");

  assert.ok(links.some((a) => a.href === "/watch"), 'open viewer href="/watch"');
  assert.ok(links.some((a) => a.href === "/privacy"), 'footer privacy href="/privacy"');
});

test("/ja/guides/<slug> language switcher keeps the guide path", async () => {
  const { status, html } = await get(`/ja/guides/${GUIDE}`);
  assert.equal(status, 200);
  const links = anchors(html);
  assert.ok(links.some((a) => a.href === `/guides/${GUIDE}`));
  assert.ok(links.some((a) => a.href === `/ko/guides/${GUIDE}`));
});

test("/privacy language switcher points at each language home", async () => {
  const { status, html } = await get("/privacy");
  assert.equal(status, 200);
  const links = anchors(html);
  assert.ok(links.some((a) => a.href === "/" && a.hreflang === "en"));
  assert.ok(links.some((a) => a.href === "/ko" && a.hreflang === "ko"));
  assert.ok(links.some((a) => a.href === "/ja" && a.hreflang === "ja"));
});

test("header links the SiNiz Lab mark to sinizlab.com on every language", async () => {
  for (const path of ["/", "/ko", "/ja"]) {
    const { status, html } = await get(path);
    assert.equal(status, 200);
    assert.ok(
      anchors(html).some((a) => a.href === "https://sinizlab.com"),
      `${path} header links to https://sinizlab.com`,
    );
  }
});

test("/ja HTML has no English header or footer phrases", async () => {
  const { status, html } = await get("/ja");
  assert.equal(status, 200);
  assert.equal(html.includes("Open viewer"), false);
  assert.equal(html.includes("Not affiliated with YouTube or Twitch"), false);
});

test("/ HTML keeps the English header and footer phrases", async () => {
  const { status, html } = await get("/");
  assert.equal(status, 200);
  assert.equal(html.includes("Open viewer"), true);
  assert.equal(html.includes("Not affiliated with YouTube or Twitch"), true);
});
