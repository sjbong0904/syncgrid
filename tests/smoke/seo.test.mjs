import { test } from "node:test";
import assert from "node:assert/strict";
import { get } from "./helpers.mjs";

const GUIDE = "watch-multiple-youtube-videos-at-once";

/** Read one attribute. Attribute order inside the tag does not matter. */
function attr(tag, name) {
  const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i"));
  return match ? (match[2] ?? match[3]) : null;
}

function tags(html, tagName) {
  return [...html.matchAll(new RegExp(`<${tagName}\\b[^>]*>`, "gi"))].map((match) => match[0]);
}

function pathnameOf(href) {
  return new URL(href).pathname;
}

function canonicalPath(html) {
  const tag = tags(html, "link").find((tag) => attr(tag, "rel") === "canonical");
  const href = tag ? attr(tag, "href") : null;
  return href ? pathnameOf(href) : null;
}

/** hreflang → pathname, from `<link rel="alternate" hreflang href>`. */
function hreflangPaths(html) {
  const paths = {};
  for (const tag of tags(html, "link")) {
    if (attr(tag, "rel") !== "alternate") continue;
    const lang = attr(tag, "hreflang");
    const href = attr(tag, "href");
    if (!lang || !href) continue;
    paths[lang] = pathnameOf(href);
  }
  return paths;
}

function metaContents(html, property) {
  return tags(html, "meta")
    .filter((tag) => attr(tag, "property") === property)
    .map((tag) => attr(tag, "content"))
    .filter((value) => value != null);
}

test(`/ja/guides/${GUIDE} canonical and hreflang`, async () => {
  const { html } = await get(`/ja/guides/${GUIDE}`);
  const path = `/ja/guides/${GUIDE}`;
  assert.equal(canonicalPath(html), path);

  const alternates = hreflangPaths(html);
  assert.deepEqual(Object.keys(alternates).sort(), ["en", "ja", "ko", "x-default"]);
  assert.equal(alternates.en, `/guides/${GUIDE}`);
  assert.equal(alternates["x-default"], `/guides/${GUIDE}`);
  assert.equal(alternates.ko, `/ko/guides/${GUIDE}`);
  assert.equal(alternates.ja, path);
});

test("/ canonical, hreflang ja, og:locale", async () => {
  const { html } = await get("/");
  assert.equal(canonicalPath(html), "/");
  assert.equal(hreflangPaths(html).ja, "/ja");
  assert.deepEqual(metaContents(html, "og:locale"), ["en_US"]);
});

test("/ja og:locale and og:locale:alternate", async () => {
  const { html } = await get("/ja");
  assert.deepEqual(metaContents(html, "og:locale"), ["ja_JP"]);
  assert.deepEqual(metaContents(html, "og:locale:alternate").sort(), ["en_US", "ko_KR"]);
});

test("/guides canonical does not start with /en", async () => {
  const { html } = await get("/guides");
  const path = canonicalPath(html);
  assert.ok(path);
  assert.equal(path.startsWith("/en"), false);
});

for (const path of ["/privacy", "/watch"]) {
  test(`${path} has no hreflang links`, async () => {
    const { html } = await get(path);
    assert.deepEqual(hreflangPaths(html), {});
  });
}

test("/sitemap.xml has 16 locs and x-default on the ja guide", async () => {
  const { html } = await get("/sitemap.xml");
  const locs = [...html.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((match) => pathnameOf(match[1].trim()));
  assert.equal(locs.length, 16);

  const blocks = [...html.matchAll(/<url\b[^>]*>([\s\S]*?)<\/url>/g)].map((match) => match[1]);
  const guidePath = `/ja/guides/${GUIDE}`;
  const block = blocks.find((entry) => {
    const loc = entry.match(/<loc>\s*([^<]+?)\s*<\/loc>/);
    return loc ? pathnameOf(loc[1].trim()) === guidePath : false;
  });
  assert.ok(block);
  const hreflangs = [...block.matchAll(/<xhtml:link\b[^>]*>/gi)].map((match) => attr(match[0], "hreflang"));
  assert.ok(hreflangs.includes("x-default"));
});
