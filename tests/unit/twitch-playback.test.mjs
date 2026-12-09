import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      return nextResolve(new URL(`../../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
    }
    return nextResolve(specifier, context);
  },
});
const { wrapTwitchPlayer } = await import("../../src/lib/twitch.ts");
const { startDriftLoop, stopDriftLoop } = await import("../../src/lib/sync-engine.ts");
const { registerPlayer, unregisterPlayer } = await import("../../src/lib/player-registry.ts");
const { useSessionStore } = await import("../../src/store/session.ts");
hooks.deregister();

test.after(() => {
  delete globalThis.window;
});

function mockEmbed(t) {
  t.mock.timers.enable({ apis: ["Date", "setInterval"] });
  globalThis.window = { setInterval, clearInterval };
  return {
    play: t.mock.fn(),
    pause: t.mock.fn(),
    isPaused: t.mock.fn(() => true),
    getCurrentTime: () => 0,
    getDuration: () => 120,
    seek: t.mock.fn(),
  };
}

test("the Twitch watch retries and reports once at its original deadline", (t) => {
  const embed = mockEmbed(t);
  const onPlayRefused = t.mock.fn();
  const player = wrapTwitchPlayer(embed, "live", { onPlayRefused });

  player.play();
  t.mock.timers.tick(250);
  assert.equal(embed.play.mock.callCount(), 2);
  t.mock.timers.tick(4500);
  player.play();
  assert.equal(onPlayRefused.mock.callCount(), 0);
  t.mock.timers.tick(250);
  assert.equal(onPlayRefused.mock.callCount(), 1);
  t.mock.timers.tick(5000);
  assert.equal(onPlayRefused.mock.callCount(), 1);
});

test("starting playback before the deadline avoids a refusal", (t) => {
  const embed = mockEmbed(t);
  const onPlayRefused = t.mock.fn();
  const player = wrapTwitchPlayer(embed, "live", { onPlayRefused });

  player.play();
  t.mock.timers.tick(250);
  embed.isPaused.mock.mockImplementation(() => false);
  t.mock.timers.tick(4750);
  assert.equal(embed.play.mock.callCount(), 2);
  assert.equal(onPlayRefused.mock.callCount(), 0);
});

for (const cancel of ["pause", "destroy"]) {
  test(`${cancel} cancels the Twitch watch`, (t) => {
    const embed = mockEmbed(t);
    const onPlayRefused = t.mock.fn();
    const player = wrapTwitchPlayer(embed, "live", { onPlayRefused });

    player.play();
    player[cancel]();
    t.mock.timers.tick(5000);
    assert.equal(embed.play.mock.callCount(), 1);
    assert.equal(onPlayRefused.mock.callCount(), 0);
  });
}

test("a refused Twitch VOD stays available for manual playback after dismissal", (t) => {
  const embed = mockEmbed(t);
  const { addVideos, setPlaying, setTwitchPlayRefused, dismissTwitchPlayNotice, resetSession } =
    useSessionStore.getState();
  addVideos([{ provider: "twitch", kind: "vod", mediaId: "123", offset: 0, sourceKey: "twitch:vod:123" }]);
  const [{ id }] = useSessionStore.getState().slots;
  const player = wrapTwitchPlayer(embed, "vod", {
    onPlayRefused: () => setTwitchPlayRefused(id, true),
  });
  t.after(() => {
    stopDriftLoop();
    player.destroy();
    unregisterPlayer(id);
    resetSession();
  });
  registerPlayer(id, player);
  setPlaying(true);
  player.play();
  startDriftLoop();

  for (let elapsed = 0; elapsed < 5000; elapsed += 250) {
    t.mock.timers.tick(250);
  }
  const refusal = () => useSessionStore.getState().slots[0].twitchPlayRefusal;
  assert.equal(refusal(), "shown");
  dismissTwitchPlayNotice();
  assert.equal(refusal(), "dismissed");
  const playCalls = embed.play.mock.callCount();
  t.mock.timers.tick(750);
  assert.equal(embed.play.mock.callCount(), playCalls);
  setPlaying(false);
  assert.equal(refusal(), undefined);
});
