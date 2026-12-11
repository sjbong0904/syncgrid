import { test } from "node:test";
import assert from "node:assert/strict";
import {
  hasPlayingPlayer,
  registerPlayer,
  unregisterPlayer,
} from "../../src/lib/player-registry.ts";

test("reports playback when at least one registered player is not paused", () => {
  assert.equal(hasPlayingPlayer(), false);

  registerPlayer("a", { isPaused: () => true });
  assert.equal(hasPlayingPlayer(), false);

  registerPlayer("b", { isPaused: () => false });
  assert.equal(hasPlayingPlayer(), true);

  unregisterPlayer("a");
  unregisterPlayer("b");
  assert.equal(hasPlayingPlayer(), false);
});
