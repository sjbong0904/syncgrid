import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { planAdd } from "@/lib/extension-protocol";
import type { MediaKind, MediaProvider, ParsedMediaInput } from "@/lib/media";
import {
  EMPTY_LAYOUT,
  bringToFront,
  freezeRects,
  isPresetId,
  layoutOrder,
  legacyGridToFree,
  needsRearrange,
  reconcileLayout,
  visualOrder,
  type FreeStageHint,
  type Layout,
  type PresetId,
  type Rect,
} from "@/lib/layouts";

export const MAX_SLOTS = 12;
// Keep the legacy name so saved sessions from YT MultiViewer are restored.
export const SESSION_STORAGE_KEY = "yt-multiviewer-session";

export type SlotStatus = "loading" | "ready" | "error";

export type Slot = {
  id: string;
  provider: MediaProvider;
  kind: MediaKind;
  mediaId: string;
  sourceKey: string;
  label: string;
  offset: number;
  duration: number;
  status: SlotStatus;
  errorMessage?: string;
  isHidden?: boolean;
  /** Twitch ignored play() for this tile; it needs a click on its own player. */
  isTwitchPlayRefused?: boolean;
  /** Bumped to force the player to be re-created. */
  nonce: number;
};

export type PersistedSlot = Pick<
  Slot,
  "id" | "provider" | "kind" | "mediaId" | "sourceKey" | "label" | "offset" | "isHidden"
>;

export type SharedSessionInput = {
  sources: Array<ParsedMediaInput & { label: string }>;
  masterTime: number;
  playbackRate: number;
  /** Preset id, or rects index-aligned with `sources` (custom grids come from older links). */
  layout:
    | { preset: PresetId }
    | { preset: "custom"; cols: number; rows: number; rects: Array<Rect | null> }
    /** Free rects carry `z`, their stacking position (higher is in front). */
    | { preset: "free"; rects: Array<(Rect & { z?: number }) | null> }
    | null;
};

type SessionState = {
  slots: Slot[];
  masterTime: number;
  isPlaying: boolean;
  isSyncing: boolean;
  playbackRate: number;
  layout: Layout;
  isEditing: boolean;
  editBaseline: Layout | null;
  freeStageHint: FreeStageHint | undefined;
  showTileInfo: boolean;
  highlightedId: string | null;
  lastRemoved: { slot: Slot; index: number; rect: Rect | null } | null;
  restoreRemoved: () => void;
  clearRemoved: () => void;
  addVideos: (items: ParsedMediaInput[], options?: { canRearrange?: boolean }) => number;
  removeSlot: (id: string) => void;
  retrySlot: (id: string) => void;
  setSlotStatus: (
    id: string,
    status: SlotStatus,
    extras?: { duration?: number; errorMessage?: string },
  ) => void;
  setYouTubeLive: (id: string) => void;
  setTwitchPlayRefused: (id: string, isRefused: boolean) => void;
  setHidden: (id: string, isHidden: boolean) => void;
  setHighlighted: (id: string | null) => void;
  setLabel: (id: string, label: string) => void;
  nudgeOffset: (id: string, delta: number) => void;
  setOffset: (id: string, offset: number) => void;
  setMasterTime: (time: number) => void;
  setPlaying: (playing: boolean) => void;
  setSyncing: (syncing: boolean) => void;
  setPlaybackRate: (rate: number) => void;
  applyPreset: (preset: PresetId) => void;
  setEditing: (isEditing: boolean) => void;
  undoEdit: () => void;
  /** Turns the template on screen (its rects as drawn) into a free layout. */
  freezeLayout: (rects: Record<string, Rect>) => void;
  setFreeStageHint: (hint: FreeStageHint) => void;
  setFreeRect: (id: string, rect: Rect) => void;
  raiseTile: (id: string) => void;
  setShowTileInfo: (show: boolean) => void;
  loadShared: (input: SharedSessionInput) => void;
  resetSession: () => void;
};

function defaultLabel(item: ParsedMediaInput, index: number): string {
  if (item.provider === "twitch" && item.kind === "live") {
    return item.mediaId;
  }
  if (item.provider === "twitch") {
    return `Twitch ${index + 1}`;
  }
  return `Video ${index + 1}`;
}

function createSlot(
  item: ParsedMediaInput,
  index: number,
  label?: string,
): Slot {
  return {
    id: crypto.randomUUID(),
    provider: item.provider,
    kind: item.kind,
    mediaId: item.mediaId,
    sourceKey: item.sourceKey,
    label: label?.trim() || defaultLabel(item, index),
    offset: item.kind === "live" ? 0 : item.offset,
    duration: 0,
    status: "loading",
    nonce: 0,
  };
}

function hydrateSlots(persisted: PersistedSlot[] | undefined): Slot[] {
  if (!Array.isArray(persisted)) return [];
  return persisted
    .filter((slot) => slot && slot.id && slot.mediaId)
    .map((slot) => {
      const provider = slot.provider ?? "youtube";
      const kind = slot.kind ?? "vod";
      return {
        id: slot.id,
        provider,
        kind,
        mediaId: slot.mediaId,
        sourceKey: slot.sourceKey ?? `${provider}:${provider === "youtube" ? "vod" : kind}:${slot.mediaId}`,
        label: slot.label ?? "",
        offset: kind === "live" ? 0 : Number(slot.offset) || 0,
        isHidden: Boolean(slot.isHidden),
        duration: 0,
        status: "loading" as const,
        nonce: 0,
      };
    })
    .slice(0, MAX_SLOTS);
}

/** Maps layout ids saved by older versions onto the current presets. */
function legacyPreset(value: string | undefined): PresetId {
  if (!value) return "auto";
  if (isPresetId(value)) return value;
  if (value === "cols-1") return "stack";
  if (value === "stack-2") return "cols-2";
  if (value === "cols-5" || value === "cols-6") return "cols-4";
  return "auto";
}

function stringList(value: unknown): string[] | null {
  return Array.isArray(value) ? value.filter((item) => typeof item === "string") : null;
}

/** Reads a saved layout, including the grid layouts older versions saved. */
function hydrateLayout(saved: unknown, slots: Slot[]): Layout {
  const ids = slots.map((slot) => slot.id);
  if (saved && typeof saved === "object" && "preset" in saved) {
    const candidate = saved as {
      preset?: unknown;
      rects?: unknown;
      order?: unknown;
      cols?: unknown;
      rows?: unknown;
    };
    const rects =
      candidate.rects && typeof candidate.rects === "object"
        ? (candidate.rects as Record<string, Rect>)
        : {};
    const order = stringList(candidate.order);
    if (candidate.preset === "free") {
      return reconcileLayout({ preset: "free", rects, order: order ?? [] }, ids);
    }
    if (candidate.preset === "custom") {
      return legacyGridToFree(
        { cols: Number(candidate.cols) || 1, rows: Number(candidate.rows) || 1, rects },
        ids,
      );
    }
    if (typeof candidate.preset === "string" && isPresetId(candidate.preset)) {
      return reconcileLayout(
        { preset: candidate.preset, rects: {}, order: order ?? visualOrder(ids, rects) },
        ids,
      );
    }
  }
  const preset = legacyPreset(typeof saved === "string" ? saved : undefined);
  return reconcileLayout({ preset, rects: {}, order: ids }, ids);
}

function layoutAfterSlotChange(layout: Layout, count: number, wasEditing: boolean) {
  const isEditing = wasEditing && count > 0;
  return { layout, isEditing, editBaseline: isEditing ? layout : null };
}

const persistStorage = createJSONStorage(() => {
  if (typeof window === "undefined") {
    return {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    };
  }
  return localStorage;
});

export function getMasterDuration(slots: Slot[]): number {
  const values = slots
    .filter((slot) => slot.kind === "vod" && slot.duration > 0)
    .map((slot) => Math.max(0, slot.duration - slot.offset));
  return values.length ? Math.max(...values) : 0;
}

export function slotCanSeek(slot: Slot): boolean {
  return slot.kind === "vod";
}

/** Slots in on-screen order (useful for numbering / presets). */
export function slotsInVisualOrder(slots: Slot[], layout: Layout): Slot[] {
  const byId = new Map(slots.map((slot) => [slot.id, slot]));
  return layoutOrder(
    layout,
    slots.map((slot) => slot.id),
  ).map((id) => byId.get(id)!);
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set, get) => ({
      slots: [],
      masterTime: 0,
      isPlaying: false,
      isSyncing: false,
      playbackRate: 1,
      layout: EMPTY_LAYOUT,
      isEditing: false,
      editBaseline: null,
      freeStageHint: undefined,
      showTileInfo: true,
      highlightedId: null,
      lastRemoved: null,

      addVideos: (items, { canRearrange = false } = {}) => {
        const { slots, layout, freeStageHint, isEditing } = get();
        const { accepted } = planAdd(items, slots.map((slot) => slot.sourceKey), MAX_SLOTS - slots.length);

        if (accepted.length === 0) return 0;

        const nextLayout: Layout = canRearrange && needsRearrange(layout, accepted.length, freeStageHint)
          ? { preset: "auto", rects: {}, order: layoutOrder(layout, slots.map((slot) => slot.id)) }
          : layout;
        const nextSlots = [...slots, ...accepted.map((item, index) => createSlot(item, slots.length + index))];
        const reconciled = reconcileLayout(nextLayout, nextSlots.map((slot) => slot.id), freeStageHint);
        set({
          slots: nextSlots,
          ...layoutAfterSlotChange(reconciled, nextSlots.length, isEditing),
        });
        return accepted.length;
      },

      removeSlot: (id) => {
        const { slots, layout, isEditing, highlightedId } = get();
        const index = slots.findIndex((slot) => slot.id === id);
        if (index === -1) return;
        const removed = slots[index];
        const nextSlots = slots.filter((slot) => slot.id !== id);
        const rect = layout.rects[id] ?? null;
        const rects = { ...layout.rects };
        delete rects[id];
        const nextLayout = reconcileLayout({ ...layout, rects }, nextSlots.map((slot) => slot.id));
        set({
          slots: nextSlots,
          ...layoutAfterSlotChange(nextLayout, nextSlots.length, isEditing),
          highlightedId: highlightedId === id ? null : highlightedId,
          lastRemoved: { slot: removed, index, rect },
        });
      },

      restoreRemoved: () => {
        const { lastRemoved, slots, layout, freeStageHint, isEditing } = get();
        if (lastRemoved === null) return;

        const { slot, index, rect } = lastRemoved;
        if (
          slots.length >= MAX_SLOTS ||
          slots.some((item) => item.sourceKey === slot.sourceKey)
        ) {
          set({ lastRemoved: null });
          return;
        }

        const restored: Slot = {
          ...slot,
          status: "loading",
          errorMessage: undefined,
          isTwitchPlayRefused: undefined,
          nonce: slot.nonce + 1,
        };
        const insertAt = Math.min(index, slots.length);
        const nextSlots = [
          ...slots.slice(0, insertAt),
          restored,
          ...slots.slice(insertAt),
        ];
        const rects = { ...layout.rects };
        if (layout.preset === "free" && rect !== null) {
          rects[restored.id] = rect;
        }
        const nextLayout = reconcileLayout({ ...layout, rects }, nextSlots.map((item) => item.id), freeStageHint);
        set({
          slots: nextSlots,
          ...layoutAfterSlotChange(nextLayout, nextSlots.length, isEditing),
          lastRemoved: null,
        });
      },

      clearRemoved: () => {
        set({ lastRemoved: null });
      },

      retrySlot: (id) => {
        set({
          slots: get().slots.map((slot) =>
            slot.id === id
              ? {
                  ...slot,
                  status: "loading",
                  errorMessage: undefined,
                  isTwitchPlayRefused: undefined,
                  nonce: slot.nonce + 1,
                }
              : slot,
          ),
        });
      },

      setSlotStatus: (id, status, extras) => {
        const slots = get().slots;
        const target = slots.find((slot) => slot.id === id);
        if (!target) return;
        const duration = extras?.duration ?? target.duration;
        const errorMessage = status === "error" ? extras?.errorMessage : undefined;
        if (
          target.status === status &&
          target.duration === duration &&
          target.errorMessage === errorMessage
        ) {
          return;
        }
        set({
          slots: slots.map((slot) =>
            slot.id === id
              ? {
                  ...slot,
                  status,
                  duration,
                  errorMessage,
                  isTwitchPlayRefused: status === "error" ? undefined : slot.isTwitchPlayRefused,
                }
              : slot,
          ),
        });
      },

      setYouTubeLive: (id) => {
        const { slots } = get();
        const target = slots.find((slot) => slot.id === id);
        if (target?.provider !== "youtube" || target.kind === "live") return;
        // Keep the same source key as YouTube input URLs for duplicate detection.
        set({
          slots: slots.map((slot) =>
            slot === target ? { ...slot, kind: "live", offset: 0, duration: 0, status: "ready" } : slot,
          ),
        });
      },

      setTwitchPlayRefused: (id, isRefused) => {
        const { slots, isPlaying } = get();
        const target = slots.find((slot) => slot.id === id);
        if (target?.provider !== "twitch") return;
        if (isRefused && (!isPlaying || target.isHidden || target.status === "error")) return;
        if (Boolean(target.isTwitchPlayRefused) === isRefused) return;
        set({
          slots: slots.map((slot) =>
            slot.id === id
              ? { ...slot, isTwitchPlayRefused: isRefused || undefined }
              : slot,
          ),
        });
      },

      setHidden: (id, isHidden) => {
        const { slots } = get();
        const target = slots.find((slot) => slot.id === id);
        if (!target || Boolean(target.isHidden) === isHidden) return;
        set({
          slots: slots.map((slot) =>
            slot === target
              ? { ...slot, isHidden, isTwitchPlayRefused: isHidden ? undefined : slot.isTwitchPlayRefused }
              : slot,
          ),
        });
      },

      setHighlighted: (highlightedId) => {
        if (get().highlightedId !== highlightedId) set({ highlightedId });
      },

      setLabel: (id, label) => {
        set({
          slots: get().slots.map((slot) =>
            slot.id === id ? { ...slot, label: label.slice(0, 40) } : slot,
          ),
        });
      },

      nudgeOffset: (id, delta) => {
        set({
          slots: get().slots.map((slot) => {
            if (slot.id !== id || slot.kind === "live") return slot;
            return {
              ...slot,
              offset: Math.round((slot.offset + delta) * 10) / 10,
            };
          }),
        });
      },

      setOffset: (id, offset) => {
        const rounded = Math.round(offset * 10) / 10;
        const slots = get().slots;
        const target = slots.find((slot) => slot.id === id);
        if (!target || target.kind === "live" || target.offset === rounded) {
          return;
        }
        set({
          slots: slots.map((slot) =>
            slot.id === id ? { ...slot, offset: rounded } : slot,
          ),
        });
      },

      setMasterTime: (time) => {
        set({ masterTime: Math.max(0, Number.isFinite(time) ? time : 0) });
      },

      setPlaying: (playing) => {
        const { slots } = get();
        if (playing || !slots.some((slot) => slot.isTwitchPlayRefused)) {
          set({ isPlaying: playing });
          return;
        }
        set({
          isPlaying: false,
          slots: slots.map((slot) =>
            slot.isTwitchPlayRefused ? { ...slot, isTwitchPlayRefused: undefined } : slot,
          ),
        });
      },
      setSyncing: (syncing) => set({ isSyncing: syncing }),
      setPlaybackRate: (rate) => set({ playbackRate: rate }),

      applyPreset: (preset) => {
        const { slots, layout } = get();
        const ids = slots.map((slot) => slot.id);
        set({ layout: { preset, rects: {}, order: layoutOrder(layout, ids) } });
      },

      setEditing: (isEditing) => {
        const state = get();
        if (state.isEditing === isEditing || (isEditing && state.slots.length === 0)) return;
        set({ isEditing, editBaseline: isEditing ? state.layout : null });
      },

      undoEdit: () => {
        const { editBaseline } = get();
        if (editBaseline !== null) set({ layout: editBaseline });
      },

      freezeLayout: (rects) => {
        const { slots, layout } = get();
        set({
          layout: reconcileLayout(
            { preset: "free", rects: freezeRects(rects), order: layout.order },
            slots.map((slot) => slot.id),
          ),
        });
      },

      setFreeStageHint: (hint) => {
        const current = get().freeStageHint;
        if (
          current &&
          current.aspect === hint.aspect &&
          current.chrome === hint.chrome &&
          current.insetTop === hint.insetTop &&
          current.insetBottom === hint.insetBottom
        ) return;
        set({ freeStageHint: hint });
      },

      setFreeRect: (id, rect) => {
        const { slots, layout } = get();
        if (layout.preset !== "free") return;
        set({
          layout: reconcileLayout(
            { ...layout, rects: { ...layout.rects, [id]: rect } },
            slots.map((slot) => slot.id),
          ),
        });
      },

      raiseTile: (id) => {
        const { layout } = get();
        const next = bringToFront(layout, id);
        if (next !== layout) set({ layout: next });
      },

      setShowTileInfo: (showTileInfo) => set({ showTileInfo }),

      loadShared: (input) => {
        const { slots: currentSlots, isEditing } = get();
        const slots: Slot[] = [];
        const seen = new Set<string>();
        const customRects: Record<string, Rect> = {};
        const stackOrder: Array<{ id: string; z: number }> = [];
        input.sources.forEach((source, index) => {
          if (seen.has(source.sourceKey) || slots.length >= MAX_SLOTS) return;
          seen.add(source.sourceKey);
          const slot = createSlot(source, slots.length, source.label);
          slots.push(slot);
          if (input.layout?.preset === "custom") {
            const rect = input.layout.rects[index];
            if (rect) customRects[slot.id] = rect;
          }
          if (input.layout?.preset === "free") {
            const rect = input.layout.rects[index];
            if (rect) {
              const { z = index, ...box } = rect;
              customRects[slot.id] = box;
              stackOrder.push({ id: slot.id, z });
            }
          }
        });

        const currentBySource = new Map(currentSlots.map((slot) => [slot.sourceKey, slot]));
        if (currentBySource.size === seen.size && slots.every((slot) => currentBySource.has(slot.sourceKey))) {
          for (const slot of slots) slot.isHidden = currentBySource.get(slot.sourceKey)?.isHidden;
        }

        const ids = slots.map((slot) => slot.id);
        let layout: Layout;
        if (input.layout?.preset === "custom") {
          layout = legacyGridToFree(
            { cols: input.layout.cols, rows: input.layout.rows, rects: customRects },
            ids,
          );
        } else if (input.layout?.preset === "free") {
          layout = reconcileLayout(
            {
              preset: "free",
              rects: customRects,
              order: stackOrder.sort((x, y) => x.z - y.z).map((item) => item.id),
            },
            ids,
          );
        } else {
          layout = { preset: input.layout?.preset ?? "auto", rects: {}, order: ids };
        }

        set({
          slots,
          ...layoutAfterSlotChange(layout, slots.length, isEditing),
          masterTime: Math.max(0, input.masterTime),
          playbackRate: input.playbackRate,
          isPlaying: false,
          isSyncing: false,
          highlightedId: null,
        });
      },

      resetSession: () => {
        set({
          slots: [],
          masterTime: 0,
          isPlaying: false,
          isSyncing: false,
          playbackRate: 1,
          layout: EMPTY_LAYOUT,
          isEditing: false,
          editBaseline: null,
          highlightedId: null,
          lastRemoved: null,
        });
      },
    }),
    {
      name: SESSION_STORAGE_KEY,
      version: 5,
      storage: persistStorage,
      migrate: (persisted) => persisted as never,
      partialize: (state) => ({
        slots: state.slots.map((slot) => ({
          id: slot.id,
          provider: slot.provider,
          kind: slot.kind,
          mediaId: slot.mediaId,
          sourceKey: slot.sourceKey,
          label: slot.label,
          offset: slot.offset,
          isHidden: slot.isHidden,
        })),
        masterTime: state.masterTime,
        playbackRate: state.playbackRate,
        layout: state.layout,
        showTileInfo: state.showTileInfo,
      }),
      merge: (persisted, current) => {
        const saved = persisted as
          | {
              slots?: Array<PersistedSlot & { videoId?: string }>;
              masterTime?: number;
              playbackRate?: number;
              layout?: unknown;
              gridLayout?: string;
              showTileInfo?: boolean;
            }
          | undefined;
        const slots = hydrateSlots(
          saved?.slots?.map((slot) => ({
            ...slot,
            mediaId: slot.mediaId ?? slot.videoId ?? "",
          })),
        );
        return {
          ...current,
          slots,
          layout: hydrateLayout(saved?.layout ?? saved?.gridLayout, slots),
          masterTime: Number(saved?.masterTime) || 0,
          playbackRate: Number(saved?.playbackRate) || 1,
          showTileInfo: saved?.showTileInfo ?? true,
          isEditing: false,
          editBaseline: null,
          isPlaying: false,
          isSyncing: false,
        };
      },
    },
  ),
);
