/**
 * Layout model.
 *
 * Tiles behave like windows on a stage that fills the viewer: each one has a
 * rect measured in FREE_SCALE units of the stage on both axes, may overlap the
 * others, and `order` stacks them back to front.
 *
 * A layout is either a template (a preset id) or "free". Templates store no
 * rects: they are laid out for the current stage size on every render, and
 * `order` is the order the videos fill the template in. The first time a tile
 * is moved or resized, the template's rects are frozen into a free layout.
 *
 * Players are always rendered in a stable DOM order and positioned with CSS
 * only, so rearranging never moves an iframe in the DOM (which would reload it).
 */

export const FREE_SCALE = 10000;
export const FREE_MIN_SIZE = 500;
const FREE_NEW_TILE_SIZE = 4000;
const FREE_NEW_TILE_STEP = 500;
const FREE_REARRANGE_MIN_WIDTH = 3000;
const FREE_CASCADE_START = 300;
const FREE_CASCADE_STEP = 500;
const VIDEO_ASPECT = 16 / 9;

export type Rect = { x: number; y: number; w: number; h: number };

/** Vertical measurements are in FREE_SCALE units of stage height. */
export type FreeStageHint = {
  /** Stage width divided by stage height, in pixels. */
  aspect: number;
  chrome: number;
  insetTop: number;
  insetBottom: number;
};

const DEFAULT_FREE_STAGE_HINT: FreeStageHint = {
  aspect: VIDEO_ASPECT,
  chrome: 0,
  insetTop: 0,
  insetBottom: 0,
};

export type PresetId =
  | "auto"
  | "stack"
  | "row"
  | "cols-2"
  | "cols-3"
  | "cols-4"
  | "focus-left"
  | "focus-right"
  | "focus-top";

export type Layout = {
  preset: PresetId | "free";
  /** Only used by free layouts. */
  rects: Record<string, Rect>;
  /** Template fill order, or the free stacking order (last is in front). */
  order: string[];
};

/** A preset expanded onto a `cols × rows` grid of 16:9 cells. */
export type GridLayout = {
  cols: number;
  rows: number;
  rects: Record<string, Rect>;
};

export type PresetOption = { id: PresetId; label: string; minCount: number };

export const PRESETS: PresetOption[] = [
  { id: "auto", label: "Auto", minCount: 1 },
  { id: "stack", label: "Single column", minCount: 1 },
  { id: "row", label: "Single row", minCount: 2 },
  { id: "cols-2", label: "2 columns", minCount: 2 },
  { id: "cols-3", label: "3 columns", minCount: 3 },
  { id: "cols-4", label: "4 columns", minCount: 4 },
  { id: "focus-left", label: "Focus left", minCount: 2 },
  { id: "focus-right", label: "Focus right", minCount: 2 },
  { id: "focus-top", label: "Focus top", minCount: 2 },
];

export function isPresetId(value: string): value is PresetId {
  return PRESETS.some((preset) => preset.id === value);
}

export const EMPTY_LAYOUT: Layout = { preset: "auto", rects: {}, order: [] };

export function visibleLayout(layout: Layout, hiddenIds: ReadonlySet<string>): Layout {
  return {
    ...layout,
    order: layout.order.filter((id) => !hiddenIds.has(id)),
    rects: Object.fromEntries(Object.entries(layout.rects).filter(([id]) => !hiddenIds.has(id))),
  };
}

export function hasLayoutChanged(a: Layout, b: Layout): boolean {
  const entries = Object.entries(a.rects);
  return a.preset !== b.preset || entries.length !== Object.keys(b.rects).length ||
    entries.some(([id, rect]) => {
      const other = b.rects[id];
      return !other || rect.x !== other.x || rect.y !== other.y || rect.w !== other.w || rect.h !== other.h;
    });
}

const MAX_GRID = 12;

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function autoColumns(count: number): number {
  if (count <= 1) return 1;
  if (count <= 4) return 2;
  if (count <= 9) return 3;
  return 4;
}

function gridFill(ids: string[], cols: number): GridLayout {
  const safeCols = clampInt(cols, 1, MAX_GRID);
  const rows = clampInt(Math.ceil(ids.length / safeCols), 1, MAX_GRID);
  const rects: Record<string, Rect> = {};
  ids.forEach((id, index) => {
    rects[id] = {
      x: index % safeCols,
      y: Math.floor(index / safeCols),
      w: 1,
      h: 1,
    };
  });
  return { cols: safeCols, rows, rects };
}

/**
 * Focus layouts keep the main tile square in cell units (k×k) so it stays
 * 16:9 like every other cell; the remaining tiles fill a strip of 1×1 cells.
 */
function focusShape(m: number): { k: number; strip: number } {
  if (m <= 4) return { k: Math.max(2, m), strip: 1 };
  if (m <= 8) return { k: Math.ceil(m / 2), strip: 2 };
  return { k: Math.ceil(m / 3), strip: 3 };
}

function focusSide(ids: string[], side: "left" | "right"): GridLayout {
  const [main, ...others] = ids;
  const { k, strip } = focusShape(others.length);
  const rects: Record<string, Rect> = {};
  const stripX = side === "left" ? k : 0;
  rects[main] = { x: side === "left" ? 0 : strip, y: 0, w: k, h: k };
  others.forEach((id, index) => {
    // Fill the strip column by column so tiles sit next to the main view.
    rects[id] = {
      x: stripX + Math.floor(index / k),
      y: index % k,
      w: 1,
      h: 1,
    };
  });
  return { cols: k + strip, rows: k, rects };
}

function focusTop(ids: string[]): GridLayout {
  const [main, ...others] = ids;
  const { k, strip } = focusShape(others.length);
  const rects: Record<string, Rect> = {};
  rects[main] = { x: 0, y: 0, w: k, h: k };
  others.forEach((id, index) => {
    rects[id] = {
      x: index % k,
      y: k + Math.floor(index / k),
      w: 1,
      h: 1,
    };
  });
  return { cols: k, rows: k + strip, rects };
}

/** Expands a preset onto a grid for the given slot ids (in fill order). */
export function buildPreset(preset: PresetId, ids: string[]): GridLayout {
  if (ids.length === 0) return { cols: 1, rows: 1, rects: {} };
  const n = ids.length;
  switch (preset) {
    case "stack":
      return gridFill(ids, 1);
    case "row":
      return gridFill(ids, n);
    case "cols-2":
      return gridFill(ids, Math.min(2, n));
    case "cols-3":
      return gridFill(ids, Math.min(3, n));
    case "cols-4":
      return gridFill(ids, Math.min(4, n));
    case "focus-left":
      return n < 2 ? gridFill(ids, 1) : focusSide(ids, "left");
    case "focus-right":
      return n < 2 ? gridFill(ids, 1) : focusSide(ids, "right");
    case "focus-top":
      return n < 2 ? gridFill(ids, 1) : focusTop(ids);
    default:
      return gridFill(ids, autoColumns(n));
  }
}

/** Ids sorted by on-screen position (top-to-bottom, left-to-right). */
export function visualOrder(ids: string[], rects: Record<string, Rect>): string[] {
  const placed = ids.filter((id) => rects[id]);
  const unplaced = ids.filter((id) => !rects[id]);
  placed.sort((a, b) => rects[a].y - rects[b].y || rects[a].x - rects[b].x);
  return [...placed, ...unplaced];
}

/** The slots in on-screen order, for numbering and share links. */
export function layoutOrder(layout: Layout, ids: string[]): string[] {
  if (layout.preset === "free") return visualOrder(ids, layout.rects);
  return mergeOrder(layout.order, ids);
}

/** `order` without unknown or repeated ids, then any missing ids at the end. */
function mergeOrder(order: string[], ids: string[]): string[] {
  const known = new Set(ids);
  const merged = order.filter(
    (id, index) => known.has(id) && order.indexOf(id) === index,
  );
  for (const id of ids) {
    if (!merged.includes(id)) merged.push(id);
  }
  return merged;
}

export type StageSize = {
  width: number;
  height: number;
  /** Height of the info bar under each video, in pixels. */
  chrome: number;
  gap: number;
  /** Vertical space reserved for viewer controls, in pixels. */
  insetTop?: number;
  insetBottom?: number;
};

/**
 * Lays a grid out on a stage: cells as large as fit with a 16:9 video (plus
 * the info bar), centred between the insets. Rects come back in FREE_SCALE
 * units of the full stage so they can be frozen into a free layout.
 */
export function gridRects(grid: GridLayout, stage: StageSize): Record<string, Rect> {
  const { width, height, chrome, gap, insetTop = 0, insetBottom = 0 } = stage;
  const availableHeight = height - insetTop - insetBottom;
  if (width <= 0 || availableHeight <= 0) return {};
  const { cols, rows } = grid;
  const cellW = Math.max(
    0,
    Math.min(
      (width - (cols - 1) * gap) / cols,
      ((availableHeight - (rows - 1) * gap) / rows - chrome) * VIDEO_ASPECT,
    ),
  );
  const cellH = cellW / VIDEO_ASPECT + chrome;
  const left = (width - (cols * cellW + (cols - 1) * gap)) / 2;
  const top = insetTop + (availableHeight - (rows * cellH + (rows - 1) * gap)) / 2;
  const toX = (px: number) => (px / width) * FREE_SCALE;
  const toY = (px: number) => (px / height) * FREE_SCALE;
  const rects: Record<string, Rect> = {};
  for (const [id, cell] of Object.entries(grid.rects)) {
    rects[id] = {
      x: toX(left + cell.x * (cellW + gap)),
      y: toY(top + cell.y * (cellH + gap)),
      w: toX(cell.w * cellW + (cell.w - 1) * gap),
      h: toY(cell.h * cellH + (cell.h - 1) * gap),
    };
  }
  return rects;
}

/** Rects of a template for the given stage. */
export function templateRects(
  preset: PresetId,
  order: string[],
  stage: StageSize,
): Record<string, Rect> {
  return gridRects(buildPreset(preset, order), stage);
}

function roundRect(rect: Rect): Rect {
  const x = Math.min(FREE_SCALE - 1, Math.max(0, Math.round(rect.x)));
  const y = Math.min(FREE_SCALE - 1, Math.max(0, Math.round(rect.y)));
  const right = Math.min(FREE_SCALE, Math.max(x + 1, Math.round(rect.x + rect.w)));
  const bottom = Math.min(FREE_SCALE, Math.max(y + 1, Math.round(rect.y + rect.h)));
  return { x, y, w: right - x, h: bottom - y };
}

/** Whole-unit copies of rects that lie on the stage, as free layouts store them. */
export function freezeRects(rects: Record<string, Rect>): Record<string, Rect> {
  const frozen: Record<string, Rect> = {};
  for (const [id, rect] of Object.entries(rects)) frozen[id] = roundRect(rect);
  return frozen;
}

export function freeRectFits(rect: Rect): boolean {
  return (
    Number.isInteger(rect.x) &&
    Number.isInteger(rect.y) &&
    Number.isInteger(rect.w) &&
    Number.isInteger(rect.h) &&
    rect.x >= 0 &&
    rect.y >= 0 &&
    rect.w >= 1 &&
    rect.h >= 1 &&
    rect.x + rect.w <= FREE_SCALE &&
    rect.y + rect.h <= FREE_SCALE
  );
}

function targetTileWidth(others: Rect[]): number {
  if (others.length === 0) return FREE_NEW_TILE_SIZE;
  const widths = others.map((rect) => rect.w).sort((a, b) => a - b);
  return Math.min(FREE_SCALE, widths[Math.floor((widths.length - 1) / 2)]);
}

/** Finds room for a 16:9 video and its info bar, starting at the existing tile size. */
export function findFreeSpot(
  others: Rect[],
  { aspect, chrome, insetTop, insetBottom }: FreeStageHint = DEFAULT_FREE_STAGE_HINT,
): Rect | null {
  const top = Math.ceil(insetTop);
  const bottom = Math.floor(FREE_SCALE - insetBottom);
  const heightPerWidth = aspect / VIDEO_ASPECT;
  const targetWidth = targetTileWidth(others);
  // A step can skip the warning threshold or the smallest supported width.
  const widths = new Set([
    targetWidth,
    Math.min(targetWidth, FREE_REARRANGE_MIN_WIDTH),
    Math.min(targetWidth, FREE_MIN_SIZE),
  ]);
  for (let w = targetWidth - FREE_NEW_TILE_STEP; w > FREE_MIN_SIZE; w -= FREE_NEW_TILE_STEP) {
    widths.add(w);
  }

  for (const w of [...widths].sort((a, b) => b - a)) {
    const h = Math.round(w * heightPerWidth + chrome);
    if (h < 1 || h > bottom - top) continue;

    const maxX = FREE_SCALE - w;
    const maxY = bottom - h;
    const xs = new Set([0, maxX]);
    const ys = new Set([top, maxY]);
    // Round away from occupied edges so fractional coordinates can't cause overlap.
    for (const rect of others) {
      xs.add(Math.ceil(rect.x + rect.w)).add(Math.floor(rect.x - w));
      ys.add(Math.ceil(rect.y + rect.h)).add(Math.floor(rect.y - h));
    }
    const columns = [...xs].filter((x) => x >= 0 && x <= maxX).sort((a, b) => a - b);
    const rows = [...ys].filter((y) => y >= top && y <= maxY).sort((a, b) => a - b);
    for (const y of rows) {
      for (const x of columns) {
        const isEmpty = others.every(
          (rect) =>
            x + w <= rect.x || rect.x + rect.w <= x || y + h <= rect.y || rect.y + rect.h <= y,
        );
        if (isEmpty) return { x, y, w, h };
      }
    }
  }
  return null;
}

/** Checks the spots that the accepted additions would occupy in order. */
export function needsRearrange(layout: Layout, count: number, hint?: FreeStageHint): boolean {
  if (layout.preset !== "free" || count <= 0) return false;
  const occupied = Object.values(layout.rects);
  const minWidth = Math.min(FREE_REARRANGE_MIN_WIDTH, targetTileWidth(occupied));
  for (let index = 0; index < count; index += 1) {
    const rect = findFreeSpot(occupied, hint);
    if (!rect || rect.w < minWidth) return true;
    occupied.push(rect);
  }
  return false;
}

/** Where a tile lands when no empty spot fits. */
function cascadeRect(index: number): Rect {
  const offset = Math.min(
    FREE_SCALE - FREE_NEW_TILE_SIZE,
    FREE_CASCADE_START + index * FREE_CASCADE_STEP,
  );
  return { x: offset, y: offset, w: FREE_NEW_TILE_SIZE, h: FREE_NEW_TILE_SIZE };
}

/**
 * Makes `layout` valid for `ids`: drops unknown ids, keeps every id in
 * `order` once, and gives free tiles without a valid rect a new one.
 */
export function reconcileLayout(layout: Layout, ids: string[], hint?: FreeStageHint): Layout {
  const order = mergeOrder(layout.order, ids);
  if (layout.preset !== "free") return { preset: layout.preset, rects: {}, order };
  const placed = new Map<string, Rect>();
  for (const id of ids) {
    const rect = layout.rects[id];
    if (rect && freeRectFits(rect)) placed.set(id, { ...rect });
  }

  // A missing rect can appear before a saved rect in the slot order.
  const occupied = [...placed.values()];
  const entries = ids.map<[string, Rect]>((id, index) => {
    const existing = placed.get(id);
    if (existing) return [id, existing];
    const rect = findFreeSpot(occupied, hint) ?? cascadeRect(index);
    placed.set(id, rect);
    occupied.push(rect);
    return [id, rect];
  });
  return { preset: "free", rects: Object.fromEntries(entries), order };
}

/**
 * Turns a custom grid from an older version (saved session or share link)
 * into a free layout that looks the same on a 16:9 stage.
 */
export function legacyGridToFree(grid: GridLayout, ids: string[]): Layout {
  const cols = clampInt(grid.cols, 1, MAX_GRID);
  const rows = clampInt(grid.rows, 1, MAX_GRID);
  const known = Object.fromEntries(
    Object.entries(grid.rects).filter(([id]) => ids.includes(id)),
  );
  const rects = freezeRects(
    gridRects({ cols, rows, rects: known }, { width: 16, height: 9, chrome: 0, gap: 0 }),
  );
  return reconcileLayout({ preset: "free", rects, order: visualOrder(ids, known) }, ids);
}

/** Moves `id` to the front of a free layout. */
export function bringToFront(layout: Layout, id: string): Layout {
  if (layout.preset !== "free" || layout.order[layout.order.length - 1] === id) {
    return layout;
  }
  return { ...layout, order: [...layout.order.filter((item) => item !== id), id] };
}

export function tilePlacement(rect: Rect | undefined, zIndex: number) {
  if (!rect) return { display: "none" } as const;
  const percent = (value: number) => `${(value / FREE_SCALE) * 100}%`;
  return {
    position: "absolute",
    left: percent(rect.x),
    top: percent(rect.y),
    width: percent(rect.w),
    height: percent(rect.h),
    zIndex,
  } as const;
}

// --- Dragging ---------------------------------------------------------------

export type FreeHandle = "move" | "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

export const RESIZE_HANDLES: Exclude<FreeHandle, "move">[] = [
  "n",
  "s",
  "e",
  "w",
  "ne",
  "nw",
  "se",
  "sw",
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function snapTargets(others: Rect[], axis: "x" | "y"): number[] {
  const targets = [0, FREE_SCALE];
  for (const rect of others) {
    const start = axis === "x" ? rect.x : rect.y;
    const size = axis === "x" ? rect.w : rect.h;
    targets.push(start, start + size);
  }
  return targets;
}

/** Smallest shift that puts one of `values` on a target, or 0 when none is near. */
function nearestSnap(values: number[], targets: number[], threshold: number): number {
  let best: number | null = null;
  for (const value of values) {
    for (const target of targets) {
      const delta = target - value;
      if (Math.abs(delta) <= threshold && (best === null || Math.abs(delta) < Math.abs(best))) {
        best = delta;
      }
    }
  }
  return best ?? 0;
}

export type FreeDragInput = {
  handle: FreeHandle;
  origin: Rect;
  /** Pointer movement since the drag started, in FREE_SCALE units. */
  dx: number;
  dy: number;
  /** Other tiles, whose edges the dragged edges snap to. */
  others: Rect[];
  /** Snap distance per axis in units, or null to turn snapping off. */
  snap: { x: number; y: number } | null;
  /** Bar edges and the distance to drag past them before they release, in units. */
  bars?: { top: number; bottom: number; release: number };
  /** Keep the video area 16:9 while resizing. */
  lockAspect: boolean;
  /** Stage width divided by stage height, in pixels. */
  stageAspect: number;
  /** Height of the tile info bar in units, kept outside the 16:9 area. */
  chrome: number;
};

/** The rect a tile gets for one pointer position while it is dragged. */
export function applyFreeDrag(input: FreeDragInput): Rect {
  const { handle, origin, dx, dy, others, snap, bars, lockAspect, stageAspect, chrome } = input;
  // Use the pointer's unclamped position so a short bar can release at the stage edge.
  const rawTop = origin.y + dy;
  const rawBottom = rawTop + origin.h;
  const topBar = snap && bars && bars.top > 0 &&
    rawTop >= bars.top - bars.release && rawTop <= bars.top + snap.y ? bars.top : null;
  const bottomBar = snap && bars && bars.bottom < FREE_SCALE &&
    rawBottom >= bars.bottom - snap.y && rawBottom <= bars.bottom + bars.release ? bars.bottom : null;

  if (handle === "move") {
    let x = clamp(origin.x + dx, 0, FREE_SCALE - origin.w);
    let y = clamp(rawTop, 0, FREE_SCALE - origin.h);
    if (snap) {
      x += nearestSnap([x, x + origin.w], snapTargets(others, "x"), snap.x);
      y += nearestSnap([y, y + origin.h], snapTargets(others, "y"), snap.y);
      if (topBar !== null) y = topBar;
      else if (bottomBar !== null) y = bottomBar - origin.h;
      x = clamp(x, 0, FREE_SCALE - origin.w);
      y = clamp(y, 0, FREE_SCALE - origin.h);
    }
    return { x: Math.round(x), y: Math.round(y), w: origin.w, h: origin.h };
  }

  const movesW = handle.includes("w");
  const movesE = handle.includes("e");
  const movesN = handle.includes("n");
  const movesS = handle.includes("s");
  let left = origin.x;
  let right = origin.x + origin.w;
  let top = origin.y;
  let bottom = origin.y + origin.h;

  if (movesW) left = clamp(left + dx, 0, right - FREE_MIN_SIZE);
  if (movesE) right = clamp(right + dx, left + FREE_MIN_SIZE, FREE_SCALE);
  if (movesN) top = clamp(rawTop, 0, bottom - FREE_MIN_SIZE);
  if (movesS) bottom = clamp(rawBottom, top + FREE_MIN_SIZE, FREE_SCALE);

  if (snap) {
    const xTargets = snapTargets(others, "x");
    const yTargets = snapTargets(others, "y");
    if (movesW) left = clamp(left + nearestSnap([left], xTargets, snap.x), 0, right - FREE_MIN_SIZE);
    if (movesE) right = clamp(right + nearestSnap([right], xTargets, snap.x), left + FREE_MIN_SIZE, FREE_SCALE);
    if (movesN) top = clamp(topBar ?? top + nearestSnap([top], yTargets, snap.y), 0, bottom - FREE_MIN_SIZE);
    if (movesS) bottom = clamp(bottomBar ?? bottom + nearestSnap([bottom], yTargets, snap.y), top + FREE_MIN_SIZE, FREE_SCALE);
  }

  if (lockAspect) {
    // Units are a share of the stage on each axis, so a 16:9 video is
    // h = w × (stage width / stage height) × 9/16 units tall, plus the bar.
    const heightPerWidth = stageAspect / VIDEO_ASPECT;
    const snapsToBar = (movesN && topBar !== null) || (movesS && bottomBar !== null);
    const isWidthDriven = (movesW || movesE) && !snapsToBar;
    let w = right - left;
    let h = bottom - top;
    if (isWidthDriven) h = w * heightPerWidth + chrome;
    else w = (h - chrome) / heightPerWidth;
    const maxW = movesW ? right : FREE_SCALE - left;
    const maxH = movesN ? bottom : FREE_SCALE - top;
    if (w > maxW) {
      w = maxW;
      h = w * heightPerWidth + chrome;
    }
    if (h > maxH) {
      h = maxH;
      w = (h - chrome) / heightPerWidth;
    }
    w = Math.max(FREE_MIN_SIZE, w);
    h = Math.max(FREE_MIN_SIZE, h);
    if (movesW) left = right - w;
    else right = left + w;
    if (movesN) top = bottom - h;
    else bottom = top + h;
  }

  const x = Math.round(left);
  const y = Math.round(top);
  return { x, y, w: Math.round(right) - x, h: Math.round(bottom) - y };
}
