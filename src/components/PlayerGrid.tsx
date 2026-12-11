"use client";

import {
  Fragment,
  useEffect,
  useState,
  useSyncExternalStore,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { AddVideoForm } from "@/components/AddVideoForm";
import { PlayerSlot, TILE_CHROME_HEIGHT, type TileChrome } from "@/components/PlayerSlot";
import {
  DragSurface,
  ResizeFrame,
  useRaiseOnPlayerFocus,
  useTileDrag,
} from "@/components/TileFrame";
import { FREE_SCALE, templateRects, tilePlacement, visibleLayout, type FreeHandle } from "@/lib/layouts";
import type { ChatChannel } from "@/lib/twitch-chat";
import { useSessionStore } from "@/store/session";

type PlayerGridProps = {
  isFullscreen: boolean;
  barTop: number;
  barBottom: number;
  /** Twitch live channels, each with the colour its tiles and chat share. */
  chatChannels: ChatChannel[];
};

/** Size of an element given through the returned callback ref. */
function useElementSize() {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height },
      );
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [setElement, size] as const;
}

const HOVER_QUERY = "(hover: hover) and (pointer: fine)";

function subscribeHover(onChange: () => void) {
  const query = window.matchMedia(HOVER_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True on devices with a real hover pointer (mouse, trackpad). */
export function useCanHover() {
  return useSyncExternalStore(
    subscribeHover,
    () => window.matchMedia(HOVER_QUERY).matches,
    () => true,
  );
}

export function PlayerGrid({ isFullscreen, barTop, barBottom, chatChannels }: PlayerGridProps) {
  const slots = useSessionStore((state) => state.slots);
  const layout = useSessionStore((state) => state.layout);
  const isEditing = useSessionStore((state) => state.isEditing);
  const showTileInfo = useSessionStore((state) => state.showTileInfo);

  // The stage only exists once there are videos, so measure it through a
  // callback ref rather than on mount.
  const [stageRef, stage] = useElementSize();

  // With a mouse, each tile's label/offset bar floats over the video on hover
  // and the tiles sit flush like bezel-less monitors. Touch screens can't
  // hover, so they keep the bar under the video (hidden in fullscreen).
  const canHover = useCanHover();
  const tileChrome: TileChrome = !showTileInfo
    ? "none"
    : canHover
      ? "overlay"
      : isFullscreen
        ? "none"
        : "bar";
  const chromePx = tileChrome === "bar" ? TILE_CHROME_HEIGHT : 0;
  const flush = isFullscreen || tileChrome !== "bar";
  // Flush template tiles keep a 1px seam so each video's edge still reads
  // when letterboxed black meets black.
  const gap = flush ? 1 : 6;
  const padding = flush ? 0 : 8;
  const topOverlap = Math.max(0, barTop - padding);
  const insetTop = isFullscreen ? 0 : topOverlap;
  const bottomOverlap = Math.max(0, barBottom - padding);
  const insetBottom = isFullscreen ? 0 : bottomOverlap;
  const isFree = layout.preset === "free";

  useEffect(() => {
    if (stage.width <= 0 || stage.height <= 0) return;
    const toY = (px: number) => (px / stage.height) * FREE_SCALE;
    useSessionStore.getState().setFreeStageHint({
      aspect: stage.width / stage.height,
      chrome: toY(chromePx),
      insetTop: toY(insetTop),
      insetBottom: toY(insetBottom),
    });
  }, [stage.width, stage.height, chromePx, insetTop, insetBottom]);

  // Auto on a narrow portrait screen: stack the videos instead of squeezing
  // them into columns. Display-only, so the saved/shared layout stays "auto".
  const narrowPortrait =
    stage.width > 0 && stage.width < 640 && stage.height > stage.width;
  const hiddenIds = new Set(slots.filter((slot) => slot.isHidden).map((slot) => slot.id));
  const drawnLayout = visibleLayout(layout, hiddenIds);
  const rects =
    drawnLayout.preset === "free"
      ? drawnLayout.rects
      : templateRects(
          narrowPortrait && drawnLayout.preset === "auto" ? "stack" : drawnLayout.preset,
          drawnLayout.order,
          {
            width: stage.width,
            height: stage.height,
            chrome: chromePx,
            gap,
            insetTop,
            insetBottom,
          },
        );

  const tileDrag = useTileDrag({
    width: stage.width,
    height: stage.height,
    chromePx,
    barTop: topOverlap,
    barBottom: bottomOverlap,
    rects,
    isFree,
    isEditing,
  });
  useRaiseOnPlayerFocus();
  const { drag } = tileDrag;

  if (slots.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <div className="w-full max-w-lg rounded-xl border border-zinc-800 bg-zinc-900/80 p-6 text-sm leading-6 text-zinc-300">
          <h2 className="mb-2 text-base font-semibold text-zinc-50">
            Watch multiple videos in sync
          </h2>
          <ol className="list-decimal space-y-1 pl-5 text-zinc-400">
            <li>Paste YouTube or Twitch links below and press Enter.</li>
            <li>
              Line up each video by seeking it to the same moment. The offset is saved.
            </li>
            <li>
              Press the play button or Space to play them all together.
            </li>
          </ol>
          <div className="mt-4 flex">
            <AddVideoForm />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="player-grid flex min-h-0 flex-1 overflow-hidden"
      style={{ padding }}
    >
      <div
        ref={stageRef}
        className={`relative isolate min-h-0 min-w-0 flex-1 ${drag ? "select-none" : ""}`}
      >
        {/* Stable DOM order: never reorder players, only re-place them. */}
        {slots.map((slot) => {
          const isDragging = !slot.isHidden && drag?.id === slot.id;
          const rect = isDragging ? drag.preview : rects[slot.id];
          const placement = tilePlacement(rect, layout.order.indexOf(slot.id) + 1);
          const hasHandles = isEditing && !slot.isHidden;
          const onStart = (event: ReactPointerEvent<HTMLElement>, handle: FreeHandle) =>
            tileDrag.start(event, slot.id, handle);
          return (
            <Fragment key={slot.id}>
              <PlayerSlot
                slot={slot}
                chrome={tileChrome}
                isEditing={isEditing}
                // Free windows keep a border so overlapping videos stay apart.
                compact={flush && !isFree}
                style={placement}
                chatChannel={chatChannels.find((channel) => channel.slotIds.includes(slot.id))}
                frame={hasHandles ? <DragSurface onStart={onStart} /> : undefined}
              />
              {hasHandles ? <ResizeFrame style={placement} onStart={onStart} /> : null}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
