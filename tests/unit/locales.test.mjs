import { test } from "node:test";
import assert from "node:assert/strict";
import { isLocale, localePath, stripLocale, isTranslatedPath, LOCALES, DEFAULT_LOCALE, INTL_LOCALES } from "../../src/i18n/locales.ts";

test("locale constants", () => {
  assert.deepEqual([...LOCALES], ["en", "ko", "ja"]);
  assert.equal(DEFAULT_LOCALE, "en");
  assert.deepEqual([...INTL_LOCALES], ["ko", "ja"]);
});

test("localePath", () => {
  assert.equal(localePath("en", "/"), "/");
  assert.equal(localePath("en", "/guides"), "/guides");
  assert.equal(localePath("ja", "/"), "/ja");
  assert.equal(localePath("ko", "/guides/x"), "/ko/guides/x");
});

test("stripLocale", () => {
  assert.deepEqual(stripLocale("/ja/guides/x"), { lang: "ja", path: "/guides/x" });
  assert.deepEqual(stripLocale("/ko"), { lang: "ko", path: "/" });
  assert.deepEqual(stripLocale("/guides"), { lang: "en", path: "/guides" });
  // The default locale has no prefix, so "/en/..." is not recognised as English.
  assert.deepEqual(stripLocale("/en/guides"), { lang: "en", path: "/en/guides" });
  assert.deepEqual(stripLocale("/japan"), { lang: "en", path: "/japan" });
});

test("isLocale", () => {
  assert.ok(isLocale("ja"));
  assert.ok(isLocale("en"));
  assert.ok(!isLocale("fr"));
  assert.ok(!isLocale("JA"));
});

test("isTranslatedPath", () => {
  assert.equal(isTranslatedPath("/"), true);
  assert.equal(isTranslatedPath("/guides"), true);
  assert.equal(isTranslatedPath("/guides/x"), true);
  assert.equal(isTranslatedPath("/privacy"), false);
  assert.equal(isTranslatedPath("/watch"), false);
});
