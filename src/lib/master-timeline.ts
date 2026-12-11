import type { MediaKind } from "./media";

export const TIMELINE_STEP = 0.1;
export const TIMELINE_THUMB_SIZE = 14;
const THUMB_INSET = TIMELINE_THUMB_SIZE / 2;

type TimelineMode = "empty" | "live-only" | "vod" | "mixed";

export function getTimelineMode(
  slots: readonly { kind: MediaKind }[],
): { mode: TimelineMode; liveCount: number } {
  const liveCount = slots.filter((slot) => slot.kind === "live").length;
  if (slots.length === 0) return { mode: "empty", liveCount };
  if (liveCount === slots.length) return { mode: "live-only", liveCount };
  return { mode: liveCount > 0 ? "mixed" : "vod", liveCount };
}

export function timelineTimeAtPosition(x: number, width: number, maxTime: number): number {
  const travel = width - TIMELINE_THUMB_SIZE;
  if (travel <= 0 || maxTime <= 0) return 0;
  const progress = Math.min(1, Math.max(0, (x - THUMB_INSET) / travel));
  const stepsPerSecond = 1 / TIMELINE_STEP;
  const step = Math.round(progress * maxTime * stepsPerSecond);
  return Math.min(step, Math.floor(maxTime * stepsPerSecond)) / stepsPerSecond;
}

export function timelineThumbPosition(time: number, maxTime: number): string {
  const progress = Math.min(1, Math.max(0, time / maxTime));
  return `calc(${progress * 100}% + ${THUMB_INSET - progress * TIMELINE_THUMB_SIZE}px)`;
}
