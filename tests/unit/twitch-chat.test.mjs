import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CHAT_COLORS,
  applyChatEvent,
  chatChannels,
  parseIrcLine,
  readableNameColor,
  outgoingLine,
  ownMessage,
  MAX_CHAT_LENGTH,
  partsWithEmotes,
  splitEmotes,
  toChatEvent,
  twitchChatEmbedUrl,
} from "../../src/lib/twitch-chat.ts";

const slot = (id, provider, kind, mediaId) => ({ id, provider, kind, mediaId });

test("only Twitch live tiles get a chat channel, numbered in tile order", () => {
  const channels = chatChannels([
    slot("a", "youtube", "vod", "dQw4w9WgXcQ"),
    slot("b", "twitch", "live", "Alpha"),
    slot("c", "twitch", "vod", "123456789"),
    slot("e", "youtube", "live", "abcdefghijk"),
    slot("d", "twitch", "live", "beta"),
  ]);
  assert.deepEqual(
    channels.map(({ login, number, color }) => ({ login, number, color })),
    [
      { login: "alpha", number: 1, color: CHAT_COLORS[0] },
      { login: "beta", number: 2, color: CHAT_COLORS[1] },
    ],
  );
});

test("the same channel added twice shares one number", () => {
  const channels = chatChannels([
    slot("a", "twitch", "live", "alpha"),
    slot("b", "twitch", "live", "ALPHA"),
    slot("c", "twitch", "live", "beta"),
  ]);
  assert.equal(channels.length, 2);
  assert.deepEqual(channels[0].slotIds, ["a", "b"]);
  assert.equal(channels[1].number, 2);
});

test("the chat embed lists every parent host", () => {
  assert.equal(
    twitchChatEmbedUrl("alpha", ["localhost", "127.0.0.1"]),
    "https://www.twitch.tv/embed/alpha/chat?darkpopout&parent=localhost&parent=127.0.0.1",
  );
});

test("a chat line is parsed with its tags, sender and text", () => {
  const line =
    "@badge-info=;color=#1E90FF;display-name=Viewer\\sOne;emotes=25:0-4;id=abc-1;tmi-sent-ts=1 " +
    ":viewer1!viewer1@viewer1.tmi.twitch.tv PRIVMSG #alpha :Kappa hello :) there";
  const parsed = parseIrcLine(line);
  assert.equal(parsed.command, "PRIVMSG");
  assert.equal(parsed.nick, "viewer1");
  assert.equal(parsed.tags["display-name"], "Viewer One");
  assert.deepEqual(parsed.params, ["#alpha", "Kappa hello :) there"]);

  const event = toChatEvent(parsed);
  assert.equal(event.type, "message");
  assert.equal(event.message.channel, "alpha");
  assert.equal(event.message.id, "abc-1");
  assert.equal(event.message.color, "#1E90FF");
  assert.deepEqual(event.message.parts, [
    { type: "emote", id: "25", name: "Kappa" },
    { type: "text", text: " hello :) there" },
  ]);
});

test("PING has its server in the trailing parameter", () => {
  assert.deepEqual(parseIrcLine("PING :tmi.twitch.tv").params, ["tmi.twitch.tv"]);
  assert.equal(parseIrcLine("   "), null);
});

test("emote positions count code points, not UTF-16 units", () => {
  // The emoji is one code point but two UTF-16 units.
  assert.deepEqual(splitEmotes("😀 Kappa", "25:2-6"), [
    { type: "text", text: "😀 " },
    { type: "emote", id: "25", name: "Kappa" },
  ]);
  assert.deepEqual(splitEmotes("hi", "25:5-9"), [{ type: "text", text: "hi" }]);
});

test("/me messages are marked as actions", () => {
  const event = toChatEvent(
    parseIrcLine(":v!v@v.tmi.twitch.tv PRIVMSG #alpha :\u0001ACTION waves\u0001"),
  );
  assert.equal(event.message.isAction, true);
  assert.deepEqual(event.message.parts, [{ type: "text", text: "waves" }]);
});

test("subscription notices show Twitch's own system message", () => {
  const event = toChatEvent(
    parseIrcLine("@id=n1;login=fan;system-msg=fan\\ssubscribed\\sat\\sTier\\s1. :tmi.twitch.tv USERNOTICE #alpha"),
  );
  assert.equal(event.message.isNotice, true);
  assert.deepEqual(event.message.parts, [{ type: "text", text: "fan subscribed at Tier 1." }]);
});

test("moderation removes messages from the feed", () => {
  const message = (id, channel, login) => ({
    id, channel, login, displayName: login, color: "", parts: [], isAction: false, isNotice: false,
  });
  const feed = [message("1", "alpha", "a"), message("2", "alpha", "b"), message("3", "beta", "a")];

  const deleted = toChatEvent(parseIrcLine("@target-msg-id=1 :tmi.twitch.tv CLEARMSG #alpha :hi"));
  assert.deepEqual(applyChatEvent(feed, deleted, 10).map((m) => m.id), ["2", "3"]);

  const timedOut = toChatEvent(parseIrcLine(":tmi.twitch.tv CLEARCHAT #alpha :a"));
  assert.deepEqual(applyChatEvent(feed, timedOut, 10).map((m) => m.id), ["2", "3"]);

  const cleared = toChatEvent(parseIrcLine(":tmi.twitch.tv CLEARCHAT #alpha"));
  assert.deepEqual(applyChatEvent(feed, cleared, 10).map((m) => m.id), ["3"]);
});

test("the feed keeps only the newest messages", () => {
  let feed = [];
  for (let i = 0; i < 5; i++) {
    feed = applyChatEvent(
      feed,
      { type: "message", message: { id: String(i), channel: "alpha", login: "a", displayName: "a", color: "", parts: [], isAction: false, isNotice: false } },
      3,
    );
  }
  assert.deepEqual(feed.map((m) => m.id), ["2", "3", "4"]);
});

test("dark name colours are lifted so they read on the dark panel", () => {
  assert.equal(readableNameColor("#FF7F50"), "#ff7f50");
  assert.notEqual(readableNameColor("#0000FF"), "#0000ff");
  assert.equal(readableNameColor(""), "#d4d4d8");
  assert.equal(readableNameColor("blue"), "#d4d4d8");
});

test("sending builds one PRIVMSG line and turns /me into an action", () => {
  assert.equal(outgoingLine("Alpha", "  hello\r\nthere "), "PRIVMSG #alpha :hello there");
  assert.equal(outgoingLine("alpha", "/me waves"), "PRIVMSG #alpha :\u0001ACTION waves\u0001");
  assert.equal(outgoingLine("alpha", "   "), null);
  assert.equal(outgoingLine("alpha", "x".repeat(600)).length, "PRIVMSG #alpha :".length + MAX_CHAT_LENGTH);
});

test("a sent message is added to the feed as the signed-in user", () => {
  const message = ownMessage("Alpha", "/me waves", { login: "me", displayName: "Me", color: "#123456" }, 5);
  assert.equal(message.channel, "alpha");
  assert.equal(message.displayName, "Me");
  assert.equal(message.isAction, true);
  assert.deepEqual(message.parts, [{ type: "text", text: "waves" }]);
});

test("Twitch's refusals for a channel show up in that channel's feed", () => {
  const event = toChatEvent(
    parseIrcLine("@msg-id=msg_followersonly :tmi.twitch.tv NOTICE #alpha :This room is in followers-only mode."),
  );
  assert.equal(event.message.channel, "alpha");
  assert.equal(event.message.isNotice, true);
  assert.equal(toChatEvent(parseIrcLine(":tmi.twitch.tv NOTICE * :Login authentication failed")), null);
});

test("own messages show emotes by name, keeping the spaces around them", () => {
  const emotes = new Map([["Kappa", "25"], ["LUL", "425618"]]);
  assert.deepEqual(partsWithEmotes("hi Kappa  LUL kappa", emotes), [
    { type: "text", text: "hi " },
    { type: "emote", id: "25", name: "Kappa" },
    { type: "text", text: "  " },
    { type: "emote", id: "425618", name: "LUL" },
    { type: "text", text: " kappa" },
  ]);
  const message = ownMessage("alpha", "/me Kappa", { login: "me", displayName: "", color: "" }, 1, emotes);
  assert.deepEqual(message.parts, [{ type: "emote", id: "25", name: "Kappa" }]);
  assert.equal(message.displayName, "me");
});
