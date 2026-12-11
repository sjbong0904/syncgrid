"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  FREE_SCALE,
  RESIZE_HANDLES,
  applyFreeDrag,
  freezeRects,
  type FreeHandle,
  type Rect,
} from "@/lib/layouts";
import { useSessionStore } from "@/store/session";

/** Edges closer than this (in screen pixels) snap together. */
const SNAP_PX = 10;
const BAR_RELEASE_PX = 40;
/** A press only becomes a drag once the pointer has moved this far. */
const DRAG_START_PX = 4;
/** Two presses within this time count as a double-click. */
const DOUBLE_PRESS_MS = 300;
/** How often to check which player has focus while the page itself is blurred. */
const IFRAME_FOCUS_POLL_MS = 250;
const FULL_STAGE: Rect = { x: 0, y: 0, w: FREE_SCALE, h: FREE_SCALE };
/** Where a maximised tile goes when its earlier size isn't known (after a reload). */
const RESTORE_FALLBACK: Rect = {
  x: FREE_SCALE / 4,
  y: FREE_SCALE / 4,
  w: FREE_SCALE / 2,
  h: FREE_SCALE / 2,
};

const HANDLE_CURSOR: Record<FreeHandle, string> = {
  move: "grabbing",
  n: "ns-resize",
  s: "ns-resize",
  e: "ew-resize",
  w: "ew-resize",
  ne: "nesw-resize",
  sw: "nesw-resize",
  nw: "nwse-resize",
  se: "nwse-resize",
};

type TileDrag = {
  id: string;
  startX: number;
  startY: number;
  origin: Rect;
  preview: Rect;
  /** False until the pointer has moved far enough to count as a drag. */
  isMoving: boolean;
  /** The template's rects to freeze into a free layout once moving starts. */
  frozen: Record<string, Rect> | null;
};

type TileDragOptions = {
  /** Stage size in pixels. */
  width: number;
  height: number;
  /** Height of the info bar under each video, in pixels. */
  chromePx: number;
  barTop: number;
  barBottom: number;
  /** Rects as drawn right now (a template's are computed for this stage). */
  rects: Record<string, Rect>;
  isFree: boolean;
  isEditing: boolean;
};

function sameRect(a: Rect, b: Rect) {
  return a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
}

/**
 * Window-style move and resize for tiles. Dragging a template tile freezes the
 * template into a free layout. The preview moves the player with the pointer,
 * and the final rect is saved on release.
 */
export function useTileDrag({ width, height, chromePx, barTop, barBottom, rects, isFree, isEditing }: TileDragOptions) {
  const freezeLayout = useSessionStore((state) => state.freezeLayout);
  const setFreeRect = useSessionStore((state) => state.setFreeRect);
  const raiseTile = useSessionStore((state) => state.raiseTile);
  const [drag, setDrag] = useState<TileDrag | null>(null);
  const hasDragTarget = drag === null || Boolean(rects[drag.id]);
  const restoreRects = useRef(new Map<string, Rect>());
  const stopListening = useRef<(() => void) | null>(null);
  const lastPress = useRef<{ id: string; time: number } | null>(null);

  useEffect(() => () => stopListening.current?.(), []);

  useLayoutEffect(() => {
    if (isEditing) return;
    lastPress.current = null;
    stopListening.current?.();
  }, [isEditing]);

  useEffect(() => {
    // A removed handle cannot receive lostpointercapture.
    if (!hasDragTarget) stopListening.current?.();
  }, [hasDragTarget]);

  /** The free rects of the current layout, freezing a template if needed. */
  function takeFreeRects(): Record<string, Rect> {
    if (isFree) return rects;
    const frozen = freezeRects(rects);
    freezeLayout(frozen);
    return frozen;
  }

  function start(event: ReactPointerEvent<HTMLElement>, id: string, handle: FreeHandle) {
    if (!isEditing || !event.isPrimary || event.button !== 0 || width <= 0 || height <= 0 || !rects[id]) return;
    event.preventDefault();
    event.stopPropagation();
    // Preventing the default press keeps the old focus. Let Escape reach the viewer.
    const focused = document.activeElement;
    if (focused instanceof HTMLElement) focused.blur();
    stopListening.current?.();
    if (handle === "move") {
      const previous = lastPress.current;
      const isDoublePress =
        previous?.id === id && event.timeStamp - previous.time < DOUBLE_PRESS_MS;
      lastPress.current = isDoublePress ? null : { id, time: event.timeStamp };
      if (isDoublePress) {
        toggleMaximize(id);
        return;
      }
    }
    const frozen = isFree ? null : freezeRects(rects);
    const origin = frozen ? frozen[id] : rects[id];
    const startX = event.clientX;
    const startY = event.clientY;
    const target = event.currentTarget;
    const pointerId = event.pointerId;
    const rootStyle = document.documentElement.style;
    const previousRootCursor = rootStyle.cursor;
    const previousRootCursorPriority = rootStyle.getPropertyPriority("cursor");
    const previousHandleCursor = target.style.cursor;
    target.setPointerCapture(pointerId);
    rootStyle.setProperty("cursor", HANDLE_CURSOR[handle]);
    target.style.cursor = HANDLE_CURSOR[handle];
    // Listeners keep their own copy of the drag: a fast flick can fire
    // pointermove and pointerup before React re-renders.
    let current: TileDrag = {
      id,
      startX,
      startY,
      origin,
      preview: origin,
      isMoving: false,
      frozen,
    };
    raiseTile(id);
    setDrag(current);

    function onMove(moveEvent: PointerEvent) {
      if (moveEvent.pointerId !== pointerId) return;
      if (!current.isMoving) {
        const distance = Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY);
        if (distance < DRAG_START_PX) return;
        if (frozen) {
          freezeLayout(frozen);
          // Freezing takes the template's order, so raise the tile again.
          raiseTile(id);
        }
      }
      const { layout, slots } = useSessionStore.getState();
      const others = slots.flatMap((slot) => {
        const rect = layout.rects[slot.id];
        return slot.id !== id && !slot.isHidden && rect ? [rect] : [];
      });
      const preview = applyFreeDrag({
        handle,
        origin,
        dx: ((moveEvent.clientX - startX) / width) * FREE_SCALE,
        dy: ((moveEvent.clientY - startY) / height) * FREE_SCALE,
        others,
        snap: moveEvent.altKey
          ? null
          : { x: (SNAP_PX / width) * FREE_SCALE, y: (SNAP_PX / height) * FREE_SCALE },
        bars: {
          top: (barTop / height) * FREE_SCALE,
          bottom: FREE_SCALE - (barBottom / height) * FREE_SCALE,
          release: (BAR_RELEASE_PX / height) * FREE_SCALE,
        },
        lockAspect: moveEvent.shiftKey,
        stageAspect: width / height,
        chrome: (chromePx / height) * FREE_SCALE,
      });
      lastPress.current = null;
      if (current.isMoving && sameRect(preview, current.preview)) return;
      current = { ...current, preview, isMoving: true, frozen: null };
      setDrag(current);
    }

    function onUp(upEvent: PointerEvent) {
      if (upEvent.pointerId !== pointerId) return;
      stop();
      if (current.isMoving && !sameRect(current.preview, origin)) {
        setFreeRect(id, current.preview);
      }
    }

    function onCancel(cancelEvent: PointerEvent) {
      if (cancelEvent.pointerId !== pointerId) return;
      lastPress.current = null;
      stop();
    }

    function stop() {
      target.removeEventListener("pointermove", onMove);
      target.removeEventListener("pointerup", onUp);
      target.removeEventListener("pointercancel", onCancel);
      target.removeEventListener("lostpointercapture", onCancel);
      if (target.hasPointerCapture(pointerId)) target.releasePointerCapture(pointerId);
      rootStyle.setProperty("cursor", previousRootCursor, previousRootCursorPriority);
      target.style.cursor = previousHandleCursor;
      stopListening.current = null;
      setDrag(null);
    }

    // Capture keeps events on the handle when the pointer crosses an iframe.
    target.addEventListener("pointermove", onMove);
    target.addEventListener("pointerup", onUp);
    target.addEventListener("pointercancel", onCancel);
    target.addEventListener("lostpointercapture", onCancel);
    stopListening.current = stop;
  }

  function toggleMaximize(id: string) {
    if (!rects[id]) return;
    const rect = takeFreeRects()[id];
    raiseTile(id);
    if (sameRect(rect, FULL_STAGE)) {
      setFreeRect(id, restoreRects.current.get(id) ?? RESTORE_FALLBACK);
      return;
    }
    restoreRects.current.set(id, rect);
    setFreeRect(id, FULL_STAGE);
  }

  return { drag, start };
}

/**
 * Clicks inside a player go to its iframe and never reach this page, so a
 * clicked tile can't be raised from a click handler. Instead, watch which
 * iframe has focus while the page is blurred and bring its tile to the front.
 */
export function useRaiseOnPlayerFocus() {
  const raiseTile = useSessionStore((state) => state.raiseTile);
  useEffect(() => {
    let timer: number | null = null;
    let lastFocused: Element | null = null;

    function check() {
      const active = document.activeElement;
      if (active === lastFocused) return;
      lastFocused = active;
      if (!(active instanceof HTMLIFrameElement)) return;
      const id = active.closest<HTMLElement>("[data-tile-id]")?.dataset.tileId;
      if (id) raiseTile(id);
    }

    function onBlur() {
      // activeElement points at the iframe only after the blur event.
      window.setTimeout(check, 0);
      if (timer === null) timer = window.setInterval(check, IFRAME_FOCUS_POLL_MS);
    }

    function onFocus() {
      if (timer !== null) window.clearInterval(timer);
      timer = null;
      lastFocused = null;
    }

    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      if (timer !== null) window.clearInterval(timer);
    };
  }, [raiseTile]);
}

// Resize strips reach a few pixels outside the tile, like the invisible
// border around a desktop window, and a little way in.
const HANDLE_CLASS: Record<Exclude<FreeHandle, "move">, string> = {
  n: "inset-x-2 -top-1.5 h-3",
  s: "inset-x-2 -bottom-1.5 h-3",
  e: "inset-y-2 -right-1.5 w-3",
  w: "inset-y-2 -left-1.5 w-3",
  ne: "-right-1.5 -top-1.5 h-4 w-4",
  nw: "-left-1.5 -top-1.5 h-4 w-4",
  se: "-right-1.5 -bottom-1.5 h-4 w-4",
  sw: "-left-1.5 -bottom-1.5 h-4 w-4",
};

type HandleStart = (event: ReactPointerEvent<HTMLElement>, handle: FreeHandle) => void;

/**
 * Twitch stops its player whenever another element sits over it, even an
 * empty, transparent or click-through one, but not one at zero opacity. The
 * drag surface and resize edges are invisible anyway, so they and their
 * containers stay at zero opacity; they still take the pointer.
 */
const UNSEEN_OVER_PLAYER = "opacity-0";

export function DragSurface({ onStart }: { onStart: HandleStart }) {
  return (
    <div
      aria-hidden
      className={`absolute inset-0 z-[15] cursor-grab touch-none ${UNSEEN_OVER_PLAYER}`}
      onPointerDown={(event) => onStart(event, "move")}
    />
  );
}

type ResizeFrameProps = {
  /** The tile's own placement, so the frame sits exactly on it. */
  style: CSSProperties;
  onStart: HandleStart;
};

/**
 * Invisible resize edges and corners for one tile. It is a sibling of the
 * tile rather than a child so the edges aren't clipped by the tile's border.
 */
export function ResizeFrame({ style, onStart }: ResizeFrameProps) {
  return (
    <div aria-hidden className={`pointer-events-none ${UNSEEN_OVER_PLAYER}`} style={style}>
      {RESIZE_HANDLES.map((handle) => (
        <span
          key={handle}
          className={`pointer-events-auto absolute touch-none ${HANDLE_CLASS[handle]}`}
          style={{ cursor: HANDLE_CURSOR[handle] }}
          onPointerDown={(event) => onStart(event, handle)}
        />
      ))}
    </div>
  );
}
