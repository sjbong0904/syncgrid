"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { PlayerSlot, TILE_CHROME_HEIGHT, type TileChrome } from "@/components/PlayerSlot";
import { buildPreset, canPlace, gridPlacement, type Rect } from "@/lib/layouts";
import { useSessionStore } from "@/store/session";

type PlayerGridProps = {
  isFullscreen: boolean;
};

type DragState = {
  id: string;
  mode: "move" | "resize";
  startCell: { x: number; y: number };
  origin: Rect;
  preview: Rect;
  swapWith: string | null;
  valid: boolean;
};

function useElementSize(ref: React.RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height },
      );
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

const HOVER_QUERY = "(hover: hover) and (pointer: fine)";

function subscribeHover(onChange: () => void) {
  const query = window.matchMedia(HOVER_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True on devices with a real hover pointer (mouse, trackpad). */
function useCanHover() {
  return useSyncExternalStore(
    subscribeHover,
    () => window.matchMedia(HOVER_QUERY).matches,
    () => true,
  );
}

function sameRect(a: Rect, b: Rect) {
  return a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
}

export function PlayerGrid({ isFullscreen }: PlayerGridProps) {
  const slots = useSessionStore((state) => state.slots);
  const storedLayout = useSessionStore((state) => state.layout);
  const editMode = useSessionStore((state) => state.editMode);
  const showTileInfo = useSessionStore((state) => state.showTileInfo);
  const keepAspect = useSessionStore((state) => state.keepAspect);
  const setTileRects = useSessionStore((state) => state.setTileRects);

  const outerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const outer = useElementSize(outerRef);
  // Auto on a narrow portrait screen: stack the videos instead of squeezing
  // them into columns. Display-only, so the saved/shared layout stays "auto".
  const narrowPortrait =
    outer.width > 0 && outer.width < 640 && outer.height > outer.width;
  const layout =
    !editMode && narrowPortrait && storedLayout.preset === "auto"
      ? buildPreset("stack", slots.map((slot) => slot.id))
      : storedLayout;
  const [dragState, setDrag] = useState<DragState | null>(null);
  // A drag only exists while editing (Esc can end edit mode mid-drag).
  const drag = editMode ? dragState : null;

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
  const showChrome = tileChrome === "bar";
  // Keep a little spacing while editing so the grid cells stay readable.
  const flush = isFullscreen || (tileChrome !== "bar" && !editMode);
  // Flush tiles keep a 1px seam (the grid background) so each video's edge
  // still reads when letterboxed black meets black.
  const gap = flush ? 1 : 6;
  const padding = flush ? 0 : 8;
  const { cols, rows } = layout;

  // Size of the grid box. With "keep aspect" on, shrink it so every 1×1 cell
  // holds a 16:9 video (plus the tile info bar) instead of letterboxing.
  // contentRect already excludes the padding.
  const availW = outer.width;
  const availH = outer.height;
  let gridW = availW;
  let gridH = availH;
  if (keepAspect && availW > 0 && availH > 0) {
    const chrome = showChrome ? TILE_CHROME_HEIGHT : 0;
    const cellHFromH = (availH - (rows - 1) * gap) / rows;
    const widthFromH =
      cols * Math.max(0, cellHFromH - chrome) * (16 / 9) + (cols - 1) * gap;
    gridW = Math.min(availW, widthFromH);
    const cellW = (gridW - (cols - 1) * gap) / cols;
    gridH = Math.min(
      availH,
      rows * (cellW * (9 / 16) + chrome) + (rows - 1) * gap,
    );
  }

  if (slots.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <div className="max-w-lg rounded-xl border border-zinc-800 bg-zinc-900/80 p-6 text-sm leading-6 text-zinc-300">
          <h2 className="mb-2 text-base font-semibold text-zinc-50">
            Watch multiple videos in sync
          </h2>
          <ol className="list-decimal space-y-1 pl-5 text-zinc-400">
            <li>Paste YouTube or Twitch links above and press Enter.</li>
            <li>
              Line up each video by seeking it to the same moment. The offset is saved.
            </li>
            <li>
              Press the play button or Space to play them all together.
            </li>
          </ol>
        </div>
      </div>
    );
  }

  function cellFromPoint(clientX: number, clientY: number) {
    const grid = gridRef.current;
    if (!grid) return { x: 0, y: 0 };
    const box = grid.getBoundingClientRect();
    const x = Math.floor(((clientX - box.left) / box.width) * cols);
    const y = Math.floor(((clientY - box.top) / box.height) * rows);
    return {
      x: Math.min(cols - 1, Math.max(0, x)),
      y: Math.min(rows - 1, Math.max(0, y)),
    };
  }

  function tileAt(cell: { x: number; y: number }, except: string) {
    for (const [id, rect] of Object.entries(layout.rects)) {
      if (id === except) continue;
      if (
        cell.x >= rect.x &&
        cell.x < rect.x + rect.w &&
        cell.y >= rect.y &&
        cell.y < rect.y + rect.h
      ) {
        return id;
      }
    }
    return null;
  }

  function startDrag(
    event: ReactPointerEvent<HTMLElement>,
    id: string,
    mode: DragState["mode"],
  ) {
    const origin = layout.rects[id];
    if (!origin || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({
      id,
      mode,
      startCell: cellFromPoint(event.clientX, event.clientY),
      origin,
      preview: origin,
      swapWith: null,
      valid: true,
    });
  }

  function updateDrag(event: ReactPointerEvent<HTMLElement>) {
    if (!drag) return;
    const cell = cellFromPoint(event.clientX, event.clientY);
    const { origin, id } = drag;
    if (drag.mode === "resize") {
      const preview = {
        x: origin.x,
        y: origin.y,
        w: Math.min(cols - origin.x, Math.max(1, cell.x - origin.x + 1)),
        h: Math.min(rows - origin.y, Math.max(1, cell.y - origin.y + 1)),
      };
      if (!sameRect(preview, drag.preview)) {
        setDrag({ ...drag, preview, valid: canPlace(layout, preview, [id]) });
      }
      return;
    }

    const preview = {
      x: Math.min(cols - origin.w, Math.max(0, origin.x + cell.x - drag.startCell.x)),
      y: Math.min(rows - origin.h, Math.max(0, origin.y + cell.y - drag.startCell.y)),
      w: origin.w,
      h: origin.h,
    };
    if (canPlace(layout, preview, [id])) {
      if (!sameRect(preview, drag.preview) || drag.swapWith) {
        setDrag({ ...drag, preview, swapWith: null, valid: true });
      }
      return;
    }
    const target = tileAt(cell, id);
    if (target) {
      if (drag.swapWith !== target) {
        setDrag({
          ...drag,
          preview: layout.rects[target],
          swapWith: target,
          valid: true,
        });
      }
      return;
    }
    if (!sameRect(preview, drag.preview) || drag.valid) {
      setDrag({ ...drag, preview, swapWith: null, valid: false });
    }
  }

  function endDrag() {
    if (!drag) return;
    const { id, origin, preview, swapWith, valid } = drag;
    setDrag(null);
    if (!valid) return;
    if (swapWith) {
      setTileRects({ [id]: layout.rects[swapWith], [swapWith]: origin });
    } else if (!sameRect(preview, origin)) {
      setTileRects({ [id]: preview });
    }
  }

  const gridStyle: CSSProperties = {
    width: outer.width > 0 ? gridW : "100%",
    height: outer.width > 0 ? gridH : "100%",
    gap,
    gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
    gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
  };

  const labelById = new Map(slots.map((slot) => [slot.id, slot.label]));

  return (
    <div
      ref={outerRef}
      className="player-grid flex min-h-0 flex-1 items-center justify-center overflow-hidden"
      style={{ padding }}
    >
      {(
        <div
          ref={gridRef}
          className={`relative grid ${flush ? "bg-zinc-900" : ""} ${drag ? "select-none" : ""}`}
          style={gridStyle}
        >
          {editMode
            ? Array.from({ length: cols * rows }, (_, index) => (
                <div
                  key={`cell-${index}`}
                  aria-hidden
                  className="pointer-events-none rounded-md border border-dashed border-zinc-700/70"
                  style={{
                    gridColumn: `${(index % cols) + 1}`,
                    gridRow: `${Math.floor(index / cols) + 1}`,
                  }}
                />
              ))
            : null}

          {/* Stable DOM order: never reorder players, only re-place them. */}
          {slots.map((slot) => (
            <PlayerSlot
              key={slot.id}
              slot={slot}
              chrome={tileChrome}
              compact={flush}
              style={gridPlacement(layout.rects[slot.id])}
            />
          ))}

          {editMode
            ? slots.map((slot) => {
                const rect = layout.rects[slot.id];
                if (!rect) return null;
                const isDragging = drag?.id === slot.id;
                const isSwapTarget = drag?.swapWith === slot.id;
                return (
                  <div
                    key={`edit-${slot.id}`}
                    className={`relative z-30 flex cursor-grab touch-none items-center justify-center rounded-lg border-2 bg-zinc-950/70 backdrop-blur-[1px] transition-colors active:cursor-grabbing ${
                      isSwapTarget
                        ? "border-sky-400 bg-sky-950/60"
                        : isDragging
                          ? "border-rose-400/60 opacity-60"
                          : "border-zinc-600 hover:border-rose-400"
                    }`}
                    style={gridPlacement(rect)}
                    onPointerDown={(event) => startDrag(event, slot.id, "move")}
                    onPointerMove={updateDrag}
                    onPointerUp={endDrag}
                    onPointerCancel={() => setDrag(null)}
                  >
                    <div className="pointer-events-none flex flex-col items-center gap-1 px-2 text-center">
                      <span className="max-w-full truncate text-sm font-semibold text-zinc-100">
                        {labelById.get(slot.id)}
                      </span>
                      <span className="text-[11px] text-zinc-400">
                        {isSwapTarget ? "Drop to swap" : "Drag to move"}
                      </span>
                    </div>
                    <button
                      type="button"
                      aria-label="Resize"
                      title="Drag to resize"
                      className="absolute bottom-0 right-0 flex h-7 w-7 cursor-nwse-resize touch-none items-end justify-end p-1"
                      onPointerDown={(event) => startDrag(event, slot.id, "resize")}
                      onPointerMove={updateDrag}
                      onPointerUp={endDrag}
                      onPointerCancel={() => setDrag(null)}
                    >
                      <svg viewBox="0 0 10 10" className="h-3.5 w-3.5 text-zinc-300">
                        <path
                          d="M9 1 1 9M9 5 5 9"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        />
                      </svg>
                    </button>
                  </div>
                );
              })
            : null}

          {drag && !drag.swapWith ? (
            <div
              aria-hidden
              className={`pointer-events-none z-40 rounded-lg border-2 ${
                drag.valid
                  ? "border-rose-400 bg-rose-500/20"
                  : "border-zinc-500 bg-zinc-500/10"
              }`}
              style={gridPlacement(drag.preview)}
            />
          ) : null}
        </div>
      )}
    </div>
  );
}
