import { FREE_SCALE, isPresetId } from "@/lib/layouts";
import {
  buildShareSearch,
  decodeShareParams,
  type SharedState,
} from "@/lib/share-url";
import { slotsInVisualOrder, useSessionStore } from "@/store/session";

const URL_WRITE_DELAY_MS = 800;

function sourceKey(provider: string, kind: string, mediaId: string) {
  return `${provider}:${provider === "youtube" ? "vod" : kind}:${mediaId}`;
}

/** Store → share params. Slots are listed in on-screen order. */
export function currentShareState(): SharedState {
  const { slots, layout, masterTime, playbackRate } = useSessionStore.getState();
  const ordered = slotsInVisualOrder(slots, layout);
  return {
    sources: ordered.map((slot, index) => ({
      provider: slot.provider,
      kind: slot.kind,
      mediaId: slot.mediaId,
      offset: slot.offset,
      // Default names are regenerated on load, so keep them out of the URL.
      label:
        slot.label === `Video ${index + 1}` || slot.label === slot.mediaId
          ? ""
          : slot.label,
    })),
    masterTime,
    playbackRate,
    layout:
      layout.preset === "free"
        ? {
            preset: "free",
            cols: FREE_SCALE,
            rows: FREE_SCALE,
            rects: ordered.map((slot) => {
              const rect = layout.rects[slot.id];
              const z = Math.max(0, layout.order.indexOf(slot.id));
              return rect ? { ...rect, z } : null;
            }),
          }
        : { preset: layout.preset, cols: 0, rows: 0, rects: [] },
  };
}

/**
 * If the page was opened with share params, replace the session with them.
 * Returns true when a shared session was loaded.
 */
export function importSessionFromUrl(): boolean {
  if (typeof window === "undefined") return false;
  const shared = decodeShareParams(new URLSearchParams(window.location.search));
  if (!shared) return false;

  const layout = shared.layout;
  useSessionStore.getState().loadShared({
    sources: shared.sources.map((source) => ({
      provider: source.provider,
      kind: source.kind,
      mediaId: source.mediaId,
      offset: source.offset,
      label: source.label,
      sourceKey: sourceKey(source.provider, source.kind, source.mediaId),
    })),
    masterTime: shared.masterTime,
    playbackRate: shared.playbackRate,
    layout: !layout
      ? null
      : layout.preset === "custom"
        ? { preset: "custom", cols: layout.cols, rows: layout.rows, rects: layout.rects }
        : layout.preset === "free"
          ? { preset: "free", rects: layout.rects }
          : isPresetId(layout.preset)
          ? { preset: layout.preset }
          : null,
  });
  return true;
}

function writeUrl() {
  const search = buildShareSearch(currentShareState());
  const { pathname, hash, search: current } = window.location;
  if (search === current) return;
  try {
    window.history.replaceState(window.history.state, "", `${pathname}${search}${hash}`);
  } catch {
    // Some browsers throttle replaceState; the next change will retry.
  }
}

/** Keeps the address bar in sync with the session so it can be copied. */
export function startUrlSync(): () => void {
  let timer: number | null = null;
  const schedule = () => {
    if (timer !== null) return;
    timer = window.setTimeout(() => {
      timer = null;
      writeUrl();
    }, URL_WRITE_DELAY_MS);
  };

  writeUrl();
  const unsubscribe = useSessionStore.subscribe((state, prev) => {
    if (
      state.slots !== prev.slots ||
      state.layout !== prev.layout ||
      state.playbackRate !== prev.playbackRate ||
      Math.floor(state.masterTime) !== Math.floor(prev.masterTime)
    ) {
      schedule();
    }
  });

  return () => {
    unsubscribe();
    if (timer !== null) window.clearTimeout(timer);
  };
}
