import { flushSync } from "react-dom";
import { getPlayer } from "@/lib/player-registry";
import type { MediaPlayer } from "@/lib/media";
import { driftAction, offsetsAtResume, type PlayerSnapshot } from "@/lib/sync-rules";
import {
  getMasterDuration,
  slotCanSeek,
  useSessionStore,
  type Slot,
} from "@/store/session";

const DRIFT_THRESHOLD = 0.4;
const SEEK_TIMEOUT_MS = 2500;
const DRIFT_INTERVAL_MS = 750;

let driftTimer: number | null = null;
let masterStartedAt = 0;
let masterTimeAtStart = 0;
let pauseHoldUntil = 0;
let ignoreCaptureUntil = 0;
let playSeekVersion = 0;
const pauseRetryTimers: number[] = [];
const awaitingShowSeek = new WeakSet<MediaPlayer>();
// Slots seen playing since the master last started; see driftAction.
const playedThisRun = new Set<string>();
// The slot whose pause stopped the master; playing it again resumes the master.
let heldSlotId: string | null = null;

function usableSlots(): Array<{ slot: Slot; player: MediaPlayer }> {
  const { slots } = useSessionStore.getState();
  const ready: Array<{ slot: Slot; player: MediaPlayer }> = [];
  for (const slot of slots) {
    if (slot.isHidden || slot.status === "error") continue;
    const player = getPlayer(slot.id);
    if (!player) continue;
    ready.push({ slot, player });
  }
  return ready;
}

function seekableSlots(): Array<{ slot: Slot; player: MediaPlayer }> {
  return usableSlots().filter(
    ({ slot, player }) => slotCanSeek(slot) && player.canSeek,
  );
}

function applyRate(player: MediaPlayer, rate: number): void {
  player.setPlaybackRate(rate);
}

function clearPauseRetries(): void {
  for (const timer of pauseRetryTimers) {
    window.clearTimeout(timer);
  }
  pauseRetryTimers.length = 0;
}

export function ignoreOffsetCapture(ms = 1500): void {
  ignoreCaptureUntil = Math.max(ignoreCaptureUntil, Date.now() + ms);
}

export function holdPlayersPaused(ms = 2500): void {
  pauseHoldUntil = Math.max(pauseHoldUntil, Date.now() + ms);
  ignoreOffsetCapture(ms);
}

export function clearPauseHold(): void {
  pauseHoldUntil = 0;
  clearPauseRetries();
}

export function shouldForcePause(): boolean {
  const { isPlaying } = useSessionStore.getState();
  return !isPlaying && Date.now() < pauseHoldUntil;
}

function pausePlayer(player: MediaPlayer): void {
  try {
    player.pause();
  } catch {
    // Ignore players that are not ready for commands yet.
  }
}

function pauseAllPlayers(): void {
  holdPlayersPaused(2500);
  const pauseOnce = () => {
    if (useSessionStore.getState().isPlaying) return;
    for (const { player } of usableSlots()) {
      pausePlayer(player);
    }
  };

  pauseOnce();
  clearPauseRetries();
  for (const delay of [50, 150, 350, 800, 1400]) {
    pauseRetryTimers.push(window.setTimeout(pauseOnce, delay));
  }
}

function waitForSeek(
  player: MediaPlayer,
  target: number,
  stayPaused: boolean,
): Promise<void> {
  if (!player.canSeek) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    const started = Date.now();
    const tick = () => {
      let current = target;
      try {
        current = player.getCurrentTime();
      } catch {
        resolve();
        return;
      }

      if (stayPaused && !player.isPaused()) {
        pausePlayer(player);
      }

      const closeEnough = Math.abs(current - target) < 1.25;
      if (closeEnough || Date.now() - started > SEEK_TIMEOUT_MS) {
        if (stayPaused) pausePlayer(player);
        resolve();
        return;
      }
      window.setTimeout(tick, 80);
    };

    try {
      player.seekTo(Math.max(0, target));
      if (stayPaused) pausePlayer(player);
    } catch {
      resolve();
      return;
    }
    window.setTimeout(tick, 80);
  });
}

function sampleMasterTime(): number {
  const { masterTime } = useSessionStore.getState();
  const preferred = seekableSlots()[0];
  if (!preferred) return masterTime;
  try {
    return Math.max(
      0,
      preferred.player.getCurrentTime() - preferred.slot.offset,
    );
  } catch {
    return masterTime;
  }
}

export function stopDriftLoop(): void {
  if (driftTimer !== null) {
    window.clearInterval(driftTimer);
    driftTimer = null;
  }
}

function snapshot(slotId: string, player: MediaPlayer): PlayerSnapshot {
  const isPaused = player.isPaused();
  if (!isPaused) playedThisRun.add(slotId);
  return {
    hasPlayedThisRun: playedThisRun.has(slotId),
    isPaused,
    currentTime: player.getCurrentTime(),
    duration: player.getDuration(),
  };
}

/**
 * Stops the master where the given slot was paused and leaves the other
 * players running on their own, as when they are played one by one.
 */
function stopMasterAt(slot: Slot, currentTime: number): void {
  stopDriftLoop();
  const { setPlaying, setMasterTime } = useSessionStore.getState();
  setPlaying(false);
  setMasterTime(Math.max(0, currentTime - slot.offset));
  heldSlotId = slot.id;
}

function commitPlaying(masterTime: number): void {
  const { setMasterTime, setPlaying } = useSessionStore.getState();
  // Commit the tile chrome before the embeds receive play commands.
  flushSync(() => {
    setMasterTime(masterTime);
    setPlaying(true);
  });
}

/** Resumes the master from the held slot once the viewer plays it again. */
function resumeFromHeld(slot: Slot, currentTime: number): void {
  heldSlotId = null;
  const masterTime = Math.max(0, currentTime - slot.offset);
  const running = seekableSlots()
    .filter((item) => item.slot.id !== slot.id)
    .map(({ slot: other, player }) => ({
      id: other.id,
      currentTime: player.getCurrentTime(),
      isPaused: player.isPaused(),
    }));
  const { setOffset } = useSessionStore.getState();
  for (const [id, offset] of Object.entries(offsetsAtResume(masterTime, running))) {
    setOffset(id, offset);
  }
  ignoreOffsetCapture(1000);
  commitPlaying(masterTime);
  startDriftLoop();
}

export function startDriftLoop(): void {
  stopDriftLoop();
  playedThisRun.clear();
  masterStartedAt = performance.now();
  masterTimeAtStart = useSessionStore.getState().masterTime;

  driftTimer = window.setInterval(() => {
    const { isPlaying, playbackRate, setMasterTime } = useSessionStore.getState();
    if (!isPlaying) {
      stopDriftLoop();
      return;
    }

    const elapsed =
      ((performance.now() - masterStartedAt) / 1000) * playbackRate;
    const expectedMaster = Math.max(0, masterTimeAtStart + elapsed);
    const duration = getMasterDuration(useSessionStore.getState().slots);
    const clamped =
      duration > 0 ? Math.min(expectedMaster, duration) : expectedMaster;
    setMasterTime(clamped);

    for (const { slot, player } of seekableSlots()) {
      let state: PlayerSnapshot;
      try {
        state = snapshot(slot.id, player);
      } catch {
        continue;
      }
      const action = driftAction(state);
      if (action === "stop-master") {
        stopMasterAt(slot, state.currentTime);
        return;
      }
      if (action === "leave") continue;
      // Leave a refused Twitch VOD at its own play button.
      if (action === "start" && slot.isTwitchPlayRefused) continue;
      const actual = state.currentTime;
      const expected = clamped + slot.offset;
      try {
        if (Math.abs(actual - expected) > DRIFT_THRESHOLD) {
          player.seekTo(Math.max(0, expected));
        }
        if (action === "start") player.play();
      } catch {
        // Keep going; next tick can retry.
      }
    }
  }, DRIFT_INTERVAL_MS);
}

export async function seekAllToMaster(thenPlay: boolean): Promise<void> {
  const { masterTime, playbackRate, setSyncing } = useSessionStore.getState();
  const seekVersion = playSeekVersion;
  heldSlotId = null;
  // Stop the running drift loop first; otherwise it keeps advancing the old
  // timeline while we wait for seeks and the new position gets overwritten.
  stopDriftLoop();
  setSyncing(true);
  ignoreOffsetCapture(thenPlay ? 2000 : 1500);

  if (thenPlay) {
    clearPauseHold();
  } else {
    holdPlayersPaused(2500);
    pauseAllPlayers();
  }

  await Promise.all(
    seekableSlots().map(({ slot, player }) =>
      waitForSeek(player, masterTime + slot.offset, !thenPlay),
    ),
  );

  if (thenPlay) {
    const { slots } = useSessionStore.getState();
    if (seekVersion !== playSeekVersion || slots.every((slot) => slot.isHidden)) {
      setSyncing(false);
      return;
    }
    commitPlaying(masterTime);
    for (const { player } of usableSlots()) {
      applyRate(player, playbackRate);
      try {
        player.play();
      } catch {
        // Autoplay with sound may be blocked; retry muted once.
        // Leave mute as the player set it — user can unmute in the embed.
        try {
          player.mute();
          player.play();
        } catch {
          // Ignore.
        }
      }
    }
    startDriftLoop();
  } else {
    useSessionStore.getState().setPlaying(false);
    stopDriftLoop();
    pauseAllPlayers();
  }

  setSyncing(false);
}

export async function playAll(): Promise<void> {
  if (!useSessionStore.getState().slots.some((slot) => !slot.isHidden)) return;
  await seekAllToMaster(true);
}

export function pauseAll(): void {
  heldSlotId = null;
  stopDriftLoop();
  useSessionStore.getState().setPlaying(false);
  pauseAllPlayers();
  const sampled = sampleMasterTime();
  useSessionStore.getState().setMasterTime(sampled);
}

export async function playOrPauseAll(): Promise<void> {
  const { isPlaying, isSyncing, slots } = useSessionStore.getState();
  if (isSyncing || slots.length === 0) return;
  if (isPlaying) pauseAll();
  else await playAll();
}

export function setSlotHidden(id: string, isHidden: boolean): void {
  const { slots, isPlaying, setHidden } = useSessionStore.getState();
  const slot = slots.find((item) => item.id === id);
  if (!slot || Boolean(slot.isHidden) === isHidden) return;

  const player = getPlayer(id);
  if (isHidden) {
    if (!slots.some((item) => item.id !== id && !item.isHidden)) {
      // Cancel an in-flight play request even if this slot is shown again before it settles.
      playSeekVersion += 1;
      if (isPlaying) pauseAll();
    }
    setHidden(id, true);
    if (player) pausePlayer(player);
    if (heldSlotId === id) heldSlotId = null;
    playedThisRun.delete(id);
    return;
  }

  // Twitch needs the embed to be visible when it receives the play command.
  flushSync(() => setHidden(id, false));
  ignoreOffsetCapture(SEEK_TIMEOUT_MS);
  if (player?.canSeek && slotCanSeek(slot)) awaitingShowSeek.add(player);
  seekSlotToMaster(id);
}

export function seekSlotToMaster(slotId: string): void {
  const { masterTime, slots, isPlaying, playbackRate } = useSessionStore.getState();
  const slot = slots.find((item) => item.id === slotId);
  const player = getPlayer(slotId);
  if (!slot || slot.isHidden || !player) return;
  ignoreOffsetCapture(1200);
  try {
    if (slotCanSeek(slot) && player.canSeek) {
      player.seekTo(Math.max(0, masterTime + slot.offset));
    }
    applyRate(player, playbackRate);
    if (isPlaying) {
      player.play();
    } else {
      holdPlayersPaused(1200);
      pausePlayer(player);
    }
  } catch {
    // Slot may still be loading.
  }
}

export function applyPlaybackRateToAll(rate: number): void {
  for (const { player } of usableSlots()) {
    applyRate(player, rate);
  }
}

const CAPTURE_INTERVAL_MS = 200;
let captureTimer: number | null = null;

function captureUserSeeks(): void {
  const { isPlaying, isSyncing, masterTime, setOffset } =
    useSessionStore.getState();
  if (isSyncing || Date.now() < ignoreCaptureUntil || shouldForcePause()) {
    return;
  }

  if (!isPlaying && heldSlotId !== null) {
    const slot = useSessionStore.getState().slots.find((item) => item.id === heldSlotId);
    const player = slot ? getPlayer(slot.id) : undefined;
    if (!slot || slot.isHidden || !player || !slotCanSeek(slot)) {
      heldSlotId = null;
    } else {
      try {
        if (!player.isPaused()) {
          resumeFromHeld(slot, player.getCurrentTime());
          return;
        }
      } catch {
        // Not readable right now; check again on the next tick.
      }
    }
  }

  const threshold = isPlaying ? 1.25 : 0.3;

  for (const { slot, player } of seekableSlots()) {
    if (slot.status !== "ready") continue;
    let current = 0;
    try {
      // A paused player is the drift loop's to handle while the master plays.
      if (isPlaying && snapshot(slot.id, player).isPaused) continue;
      current = player.getCurrentTime();
    } catch {
      continue;
    }

    const expected = Math.max(0, Math.min(slot.duration || Infinity, masterTime + slot.offset));
    const isAligned = Math.abs(current - expected) < threshold;
    if (awaitingShowSeek.has(player)) {
      // A slow embed can report its old position even after the capture hold expires.
      if (isAligned) awaitingShowSeek.delete(player);
      continue;
    }
    if (isAligned) continue;
    // Players report 0 until they have actually started (and clamp negative
    // targets to 0), so a reading near 0 is never treated as a user seek.
    if (current < 0.5) continue;
    setOffset(slot.id, current - masterTime);
  }
}

export function startOffsetCaptureLoop(): void {
  if (captureTimer !== null) return;
  captureTimer = window.setInterval(captureUserSeeks, CAPTURE_INTERVAL_MS);
}

export function stopOffsetCaptureLoop(): void {
  if (captureTimer === null) return;
  window.clearInterval(captureTimer);
  captureTimer = null;
}
