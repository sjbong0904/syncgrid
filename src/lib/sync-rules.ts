/** How close to the end a stopped player counts as finished, in seconds. */
const END_MARGIN = 0.5;

export type PlayerSnapshot = {
  /** Seen playing since the master last started. */
  hasPlayedThisRun: boolean;
  isPaused: boolean;
  currentTime: number;
  duration: number;
};

/**
 * What the drift loop does with a player while the master plays.
 *
 * - "follow": keep it in step with the master.
 * - "start": it has not played since the master started. Players are held
 *   paused while they load, so a Play all pressed during that step can be
 *   undone; asking again gets it going.
 * - "stop-master": the viewer paused this one through its own controls. The
 *   master stops at the moment this one stopped, and the others play on by
 *   themselves, so their offsets grow until they are paused too: the same
 *   offset setting as playing videos one by one. Playing the stopped one
 *   again resumes the master from it (see offsetsAtResume).
 * - "leave": it reached its end; seeking it would only step the last frame.
 */
export function driftAction(player: PlayerSnapshot): "follow" | "start" | "stop-master" | "leave" {
  if (!player.isPaused) return "follow";
  const hasEnded = player.duration > 0 && player.currentTime >= player.duration - END_MARGIN;
  if (hasEnded) return "leave";
  return player.hasPlayedThisRun ? "stop-master" : "start";
}

export type RunningPlayer = { id: string; currentTime: number; isPaused: boolean };

/**
 * Offsets when a held player plays again and the master resumes from it. The
 * players that kept running are fixed where they are now; paused ones keep
 * their offset and are started from it by the drift loop.
 */
export function offsetsAtResume(
  masterTime: number,
  players: RunningPlayer[],
): Record<string, number> {
  const offsets: Record<string, number> = {};
  for (const player of players) {
    if (!player.isPaused) offsets[player.id] = player.currentTime - masterTime;
  }
  return offsets;
}
