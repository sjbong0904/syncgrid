import { test } from "node:test";
import assert from "node:assert/strict";
import {
  EXTENSION_SOURCE,
  MAX_URLS_PER_MESSAGE,
  parseExtensionMessage,
  planAdd,
} from "../../src/lib/extension-protocol.ts";

test("messages from other sources are ignored", () => {
  assert.equal(parseExtensionMessage({ source: "other", type: "ping" }), null);
  assert.equal(parseExtensionMessage("ping"), null);
  assert.equal(parseExtensionMessage(null), null);
});

test("a ping is accepted", () => {
  assert.deepEqual(parseExtensionMessage({ source: EXTENSION_SOURCE, type: "ping" }), {
    source: EXTENSION_SOURCE,
    type: "ping",
  });
});

test("an add keeps only non-empty string urls", () => {
  const message = parseExtensionMessage({
    source: EXTENSION_SOURCE,
    type: "add",
    requestId: "r1",
    urls: ["https://youtu.be/abc", 3, "", "  ", "https://twitch.tv/x"],
  });
  assert.deepEqual(message?.urls, ["https://youtu.be/abc", "https://twitch.tv/x"]);
});

test("an add without a request id or url list is rejected", () => {
  assert.equal(parseExtensionMessage({ source: EXTENSION_SOURCE, type: "add", urls: [] }), null);
  assert.equal(
    parseExtensionMessage({ source: EXTENSION_SOURCE, type: "add", requestId: "r", urls: "x" }),
    null,
  );
});

test("an add is capped at the per-message limit", () => {
  const urls = Array.from({ length: MAX_URLS_PER_MESSAGE + 5 }, (_, i) => `u${i}`);
  const message = parseExtensionMessage({ source: EXTENSION_SOURCE, type: "add", requestId: "r", urls });
  assert.equal(message?.urls.length, MAX_URLS_PER_MESSAGE);
});

test("planAdd separates new, duplicate and over-capacity sources", () => {
  const items = ["a", "b", "a", "c", "d"].map((sourceKey) => ({ sourceKey }));
  const plan = planAdd(items, ["b"], 2);
  assert.deepEqual(
    plan.accepted.map((item) => item.sourceKey),
    ["a", "c"],
  );
  assert.equal(plan.duplicate, 2);
  assert.equal(plan.full, 1);
});

test("planAdd with no room accepts nothing", () => {
  const plan = planAdd([{ sourceKey: "a" }], [], 0);
  assert.equal(plan.accepted.length, 0);
  assert.equal(plan.full, 1);
});
