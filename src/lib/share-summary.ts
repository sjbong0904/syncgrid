import { decodeShareParams, type SharedState } from "@/lib/share-url";
import { formatClock } from "@/lib/time";

export const SITE_NAME = "SyncGrid";
export const SITE_DESCRIPTION =
  "Play multiple YouTube and Twitch videos side by side, synced to the same moment.";

/** Next.js `searchParams` object → URLSearchParams (keeps repeated keys). */
export function toSearchParams(
  input: Record<string, string | string[] | undefined>,
): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) {
    if (Array.isArray(value)) value.forEach((item) => params.append(key, item));
    else if (value !== undefined) params.append(key, value);
  }
  return params;
}

export function decodeFromRecord(
  input: Record<string, string | string[] | undefined>,
): SharedState | null {
  return decodeShareParams(toSearchParams(input));
}

export function sourceName(state: SharedState, index: number): string {
  const source = state.sources[index];
  if (source.label) return source.label;
  if (source.provider === "twitch" && source.kind === "live") return source.mediaId;
  return `Video ${index + 1}`;
}

/** "Cam A · Cam B · Cam C +2" */
export function shareTitle(state: SharedState, maxNames = 3): string {
  const names = state.sources.slice(0, maxNames).map((_, i) => sourceName(state, i));
  const rest = state.sources.length - names.length;
  return `${names.join(" · ")}${rest > 0 ? ` +${rest}` : ""}`;
}

/** "3 videos in sync · YouTube 2 · Twitch 1 · from 12:34" */
export function shareDescription(state: SharedState): string {
  const youtube = state.sources.filter((s) => s.provider === "youtube").length;
  const twitch = state.sources.length - youtube;
  const count = state.sources.length;
  const parts = [count === 1 ? "1 video in sync" : `${count} videos in sync`];
  if (youtube) parts.push(`YouTube ${youtube}`);
  if (twitch) parts.push(`Twitch ${twitch}`);
  if (state.masterTime >= 1 && state.sources.some((source) => source.kind === "vod")) {
    parts.push(`from ${formatClock(state.masterTime)}`);
  }
  if (state.playbackRate !== 1) parts.push(`${state.playbackRate}x speed`);
  return parts.join(" · ");
}
