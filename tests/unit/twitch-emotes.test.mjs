import { test } from "node:test";
import assert from "node:assert/strict";
import { emoteLookup, fetchUserEmotes, groupEmotes } from "../../src/lib/twitch-emotes.ts";

const emote = (id, name, type, ownerId) => ({ id, name, type, ownerId });
const list = [
  emote("1", "Kappa", "globals", "0"),
  emote("2", "alphaHi", "subscriptions", "100"),
  emote("3", "betaWave", "follower", "200"),
  emote("4", "alphaFollow", "follower", "100"),
];

test("the channel being written to comes first, Twitch's own emotes last", () => {
  const groups = groupEmotes(list, "100");
  assert.deepEqual(
    groups.map((group) => [group.key, group.emotes.map((e) => e.name)]),
    [
      ["channel", ["alphaHi", "alphaFollow"]],
      ["other", ["betaWave"]],
      ["global", ["Kappa"]],
    ],
  );
});

test("search keeps matching names and drops empty groups", () => {
  assert.deepEqual(
    groupEmotes(list, undefined, " WAVE ").map((group) => [group.key, group.emotes.length]),
    [["other", 1]],
  );
  assert.equal(emoteLookup(list).get("Kappa"), "1");
});

test("emote pages are followed and sent with the user's token", async () => {
  const seen = [];
  const pages = [
    { data: [{ id: "1", name: "Kappa", emote_type: "globals", owner_id: "0" }], pagination: { cursor: "c1" } },
    { data: [{ id: "2", name: "alphaHi", emote_type: "subscriptions", owner_id: "100" }], pagination: {} },
  ];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    seen.push({ url: new URL(url), headers: init.headers });
    return new Response(JSON.stringify(pages[seen.length - 1]));
  };
  try {
    const emotes = await fetchUserEmotes({ token: "t", clientId: "c", userId: "9", broadcasterId: "100" });
    assert.deepEqual(emotes.map((e) => e.name), ["Kappa", "alphaHi"]);
  } finally {
    globalThis.fetch = realFetch;
  }
  assert.equal(seen.length, 2);
  assert.equal(seen[0].url.searchParams.get("broadcaster_id"), "100");
  assert.equal(seen[1].url.searchParams.get("after"), "c1");
  assert.deepEqual(seen[0].headers, { Authorization: "Bearer t", "Client-Id": "c" });
});
