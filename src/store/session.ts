import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { MediaKind, MediaProvider, ParsedMediaInput } from "@/lib/media";
import {
  EMPTY_LAYOUT,
  buildPreset,
  isPresetId,
  reconcileLayout,
  resizeGrid,
  trimGrid,
  visualOrder,
  type GridLayout,
  type PresetId,
  type Rect,
} from "@/lib/layouts";

export const MAX_SLOTS = 12;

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
  /** Bumped to force the player to be re-created. */
  nonce: number;
};

export type PersistedSlot = Pick<
  Slot,
  "id" | "provider" | "kind" | "mediaId" | "sourceKey" | "label" | "offset"
>;

export type SharedSessionInput = {
  sources: Array<ParsedMediaInput & { label: string }>;
  masterTime: number;
  playbackRate: number;
  /** Preset id, or a custom grid whose rects are index-aligned with `sources`. */
  layout:
    | { preset: PresetId }
    | { preset: "custom"; cols: number; rows: number; rects: Array<Rect | null> }
    | null;
};

type SessionState = {
  slots: Slot[];
  masterTime: number;
  isPlaying: boolean;
  isSyncing: boolean;
  playbackRate: number;
  layout: GridLayout;
  editMode: boolean;
  showTileInfo: boolean;
  keepAspect: boolean;
  lastRemoved: { slot: Slot; index: number; rect: Rect | null } | null;
  restoreRemoved: () => void;
  clearRemoved: () => void;
  addVideos: (items: ParsedMediaInput[]) => number;
  removeSlot: (id: string) => void;
  retrySlot: (id: string) => void;
  setSlotStatus: (
    id: string,
    status: SlotStatus,
    extras?: { duration?: number; errorMessage?: string },
  ) => void;
  setLabel: (id: string, label: string) => void;
  nudgeOffset: (id: string, delta: number) => void;
  setOffset: (id: string, offset: number) => void;
  setMasterTime: (time: number) => void;
  setPlaying: (playing: boolean) => void;
  setSyncing: (syncing: boolean) => void;
  setPlaybackRate: (rate: number) => void;
  applyPreset: (preset: PresetId) => void;
  setTileRects: (rects: Record<string, Rect>) => void;
  setGridSize: (cols: number, rows: number) => void;
  trimLayout: () => void;
  setEditMode: (editMode: boolean) => void;
  setShowTileInfo: (show: boolean) => void;
  setKeepAspect: (keep: boolean) => void;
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
        sourceKey: slot.sourceKey ?? `${provider}:${kind}:${slot.mediaId}`,
        label: slot.label ?? "",
        offset: kind === "live" ? 0 : Number(slot.offset) || 0,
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

function hydrateLayout(saved: unknown, slots: Slot[]): GridLayout {
  const ids = slots.map((slot) => slot.id);
  if (saved && typeof saved === "object" && "preset" in saved) {
    const candidate = saved as GridLayout;
    if (candidate.preset === "custom" || isPresetId(candidate.preset)) {
      return reconcileLayout(
        {
          preset: candidate.preset,
          cols: Number(candidate.cols) || 1,
          rows: Number(candidate.rows) || 1,
          rects: candidate.rects && typeof candidate.rects === "object" ? candidate.rects : {},
        },
        ids,
      );
    }
  }
  return buildPreset(legacyPreset(typeof saved === "string" ? saved : undefined), ids);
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
export function slotsInVisualOrder(slots: Slot[], layout: GridLayout): Slot[] {
  const byId = new Map(slots.map((slot) => [slot.id, slot]));
  return visualOrder(
    slots.map((slot) => slot.id),
    layout,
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
      editMode: false,
      showTileInfo: true,
      keepAspect: true,
      lastRemoved: null,

      addVideos: (items) => {
        const { slots, layout } = get();
        const existing = new Set(slots.map((slot) => slot.sourceKey));
        const accepted: Slot[] = [];

        for (const item of items) {
          if (existing.has(item.sourceKey)) continue;
          if (slots.length + accepted.length >= MAX_SLOTS) break;
          existing.add(item.sourceKey);
          accepted.push(createSlot(item, slots.length + accepted.length));
        }

        if (accepted.length === 0) return 0;

        const nextSlots = [...slots, ...accepted];
        set({
          slots: nextSlots,
          layout: reconcileLayout(
            layout,
            nextSlots.map((slot) => slot.id),
          ),
        });
        return accepted.length;
      },

      removeSlot: (id) => {
        const { slots, layout } = get();
        const index = slots.findIndex((slot) => slot.id === id);
        const removed = index === -1 ? null : slots[index];
        const nextSlots = slots.filter((slot) => slot.id !== id);
        const rect = layout.rects[id] ?? null;
        const rects = { ...layout.rects };
        delete rects[id];
        set({
          slots: nextSlots,
          layout: reconcileLayout(
            { ...layout, rects },
            nextSlots.map((slot) => slot.id),
          ),
          editMode: nextSlots.length === 0 ? false : get().editMode,
          ...(removed ? { lastRemoved: { slot: removed, index, rect } } : {}),
        });
      },

      restoreRemoved: () => {
        const lastRemoved = get().lastRemoved;
        if (lastRemoved === null) return;

        const { slots, layout } = get();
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
          nonce: slot.nonce + 1,
        };
        const insertAt = Math.min(index, slots.length);
        const nextSlots = [
          ...slots.slice(0, insertAt),
          restored,
          ...slots.slice(insertAt),
        ];
        const rects = { ...layout.rects };
        if (layout.preset === "custom" && rect !== null) {
          rects[restored.id] = rect;
        }
        set({
          slots: nextSlots,
          layout: reconcileLayout(
            { ...layout, rects },
            nextSlots.map((item) => item.id),
          ),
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
            slot.id === id ? { ...slot, status, duration, errorMessage } : slot,
          ),
        });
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

      setPlaying: (playing) => set({ isPlaying: playing }),
      setSyncing: (syncing) => set({ isSyncing: syncing }),
      setPlaybackRate: (rate) => set({ playbackRate: rate }),

      applyPreset: (preset) => {
        const { slots, layout } = get();
        set({
          layout: buildPreset(
            preset,
            visualOrder(
              slots.map((slot) => slot.id),
              layout,
            ),
          ),
        });
      },

      setTileRects: (rects) => {
        const { slots, layout } = get();
        set({
          layout: reconcileLayout(
            {
              preset: "custom",
              cols: layout.cols,
              rows: layout.rows,
              rects: { ...layout.rects, ...rects },
            },
            slots.map((slot) => slot.id),
          ),
        });
      },

      setGridSize: (cols, rows) => {
        const { slots, layout } = get();
        set({
          layout: resizeGrid(
            layout,
            slots.map((slot) => slot.id),
            cols,
            rows,
          ),
        });
      },

      trimLayout: () => {
        const { layout } = get();
        if (layout.preset !== "custom") return;
        set({ layout: trimGrid(layout) });
      },

      setEditMode: (editMode) =>
        set({ editMode: editMode && get().slots.length > 0 }),
      setShowTileInfo: (showTileInfo) => set({ showTileInfo }),
      setKeepAspect: (keepAspect) => set({ keepAspect }),

      loadShared: (input) => {
        const slots: Slot[] = [];
        const seen = new Set<string>();
        const customRects: Record<string, Rect> = {};
        input.sources.forEach((source, index) => {
          if (seen.has(source.sourceKey) || slots.length >= MAX_SLOTS) return;
          seen.add(source.sourceKey);
          const slot = createSlot(source, slots.length, source.label);
          slots.push(slot);
          if (input.layout?.preset === "custom") {
            const rect = input.layout.rects[index];
            if (rect) customRects[slot.id] = rect;
          }
        });

        const ids = slots.map((slot) => slot.id);
        let layout: GridLayout;
        if (input.layout?.preset === "custom") {
          layout = reconcileLayout(
            {
              preset: "custom",
              cols: input.layout.cols,
              rows: input.layout.rows,
              rects: customRects,
            },
            ids,
          );
        } else {
          layout = buildPreset(input.layout?.preset ?? "auto", ids);
        }

        set({
          slots,
          layout,
          masterTime: Math.max(0, input.masterTime),
          playbackRate: input.playbackRate,
          isPlaying: false,
          isSyncing: false,
          editMode: false,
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
          editMode: false,
          lastRemoved: null,
        });
      },
    }),
    {
      // Legacy key from the old "YT MultiViewer" name; renaming it would
      // drop everyone's saved session.
      name: "yt-multiviewer-session",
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
        })),
        masterTime: state.masterTime,
        playbackRate: state.playbackRate,
        layout: state.layout,
        showTileInfo: state.showTileInfo,
        keepAspect: state.keepAspect,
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
              keepAspect?: boolean;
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
          keepAspect: saved?.keepAspect ?? true,
          isPlaying: false,
          isSyncing: false,
          editMode: false,
        };
      },
    },
  ),
);
