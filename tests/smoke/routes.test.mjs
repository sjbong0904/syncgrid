import { test } from "node:test";
import assert from "node:assert/strict";
import { get, htmlLang } from "./helpers.mjs";

const GUIDE = "watch-multiple-youtube-videos-at-once";

const PAGES = {
  en: ["/", "/guides", `/guides/${GUIDE}`, "/privacy", "/watch"],
  ko: ["/ko", "/ko/guides", `/ko/guides/${GUIDE}`],
  ja: ["/ja", "/ja/guides", `/ja/guides/${GUIDE}`],
};

for (const [lang, paths] of Object.entries(PAGES)) {
  for (const path of paths) {
    test(`${path} → 200, lang="${lang}"`, async () => {
      const { status, html } = await get(path);
      assert.equal(status, 200);
      assert.equal(htmlLang(html), lang);
    });
  }
}

for (const path of ["/en", "/fr", "/ja/privacy", "/ja/watch", "/ja/guides/no-such-guide", "/ko/anything"]) {
  test(`${path} → 404`, async () => {
    const { status } = await get(path);
    assert.equal(status, 404);
  });
}

for (const path of ["/sitemap.xml", "/robots.txt", "/favicon.ico"]) {
  test(`${path} → 200`, async () => {
    const { status } = await get(path);
    assert.equal(status, 200);
  });
}

test("/ads.txt follows NEXT_PUBLIC_ADSENSE_CLIENT", async () => {
  const { status } = await get("/ads.txt");
  assert.equal(status, process.env.NEXT_PUBLIC_ADSENSE_CLIENT ? 200 : 404);
});

test("/og without params → 400", async () => {
  const { status, html } = await get("/og");
  assert.equal(status, 400);
  assert.match(html, /Invalid share parameters/);
});

test("/?v=… still redirects to /watch", async () => {
  const { status, headers } = await get("/?v=abc");
  assert.equal(status, 308);
  assert.match(headers.get("location") ?? "", /\/watch/);
});
