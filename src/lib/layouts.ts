/**
 * Grid layout model.
 *
 * The stage is a `cols × rows` CSS grid. Every slot owns a rectangle of whole
 * cells. Presets generate rectangles; the editor lets users move / swap /
 * resize them freely ("custom"). Players are always rendered in a stable DOM
 * order and positioned via grid placement only, so rearranging never moves an
 * iframe in the DOM (which would reload it).
 */

export const MAX_GRID = 12;

export type Rect = { x: number; y: number; w: number; h: number };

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

export type LayoutPreset = PresetId | "custom";

export type GridLayout = {
  preset: LayoutPreset;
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

export const EMPTY_LAYOUT: GridLayout = {
  preset: "auto",
  cols: 1,
  rows: 1,
  rects: {},
};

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

function gridFill(
  ids: string[],
  cols: number,
): Pick<GridLayout, "cols" | "rows" | "rects"> {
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

function focusSide(
  ids: string[],
  side: "left" | "right",
): Pick<GridLayout, "cols" | "rows" | "rects"> {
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

function focusTop(ids: string[]): Pick<GridLayout, "cols" | "rows" | "rects"> {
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

/** Builds a preset layout for the given slot ids (in visual order). */
export function buildPreset(preset: PresetId, ids: string[]): GridLayout {
  if (ids.length === 0) return { ...EMPTY_LAYOUT, preset };
  const n = ids.length;
  let result: Pick<GridLayout, "cols" | "rows" | "rects">;
  switch (preset) {
    case "stack":
      result = gridFill(ids, 1);
      break;
    case "row":
      result = gridFill(ids, n);
      break;
    case "cols-2":
      result = gridFill(ids, Math.min(2, n));
      break;
    case "cols-3":
      result = gridFill(ids, Math.min(3, n));
      break;
    case "cols-4":
      result = gridFill(ids, Math.min(4, n));
      break;
    case "focus-left":
      result = n < 2 ? gridFill(ids, 1) : focusSide(ids, "left");
      break;
    case "focus-right":
      result = n < 2 ? gridFill(ids, 1) : focusSide(ids, "right");
      break;
    case "focus-top":
      result = n < 2 ? gridFill(ids, 1) : focusTop(ids);
      break;
    default:
      result = gridFill(ids, autoColumns(n));
  }
  return { preset, ...result };
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

export function rectFits(rect: Rect, cols: number, rows: number): boolean {
  return (
    Number.isInteger(rect.x) &&
    Number.isInteger(rect.y) &&
    Number.isInteger(rect.w) &&
    Number.isInteger(rect.h) &&
    rect.x >= 0 &&
    rect.y >= 0 &&
    rect.w >= 1 &&
    rect.h >= 1 &&
    rect.x + rect.w <= cols &&
    rect.y + rect.h <= rows
  );
}

/** True when `rect` fits the grid and overlaps no other tile (except `ignore`). */
export function canPlace(
  layout: GridLayout,
  rect: Rect,
  ignore: string[] = [],
): boolean {
  if (!rectFits(rect, layout.cols, layout.rows)) return false;
  return Object.entries(layout.rects).every(
    ([id, other]) => ignore.includes(id) || !rectsOverlap(rect, other),
  );
}

function findFreeCell(layout: GridLayout): Rect | null {
  for (let y = 0; y < layout.rows; y += 1) {
    for (let x = 0; x < layout.cols; x += 1) {
      const rect = { x, y, w: 1, h: 1 };
      if (canPlace(layout, rect)) return rect;
    }
  }
  return null;
}

/** Ids sorted by on-screen position (top-to-bottom, left-to-right). */
export function visualOrder(ids: string[], layout: GridLayout): string[] {
  const placed = ids.filter((id) => layout.rects[id]);
  const unplaced = ids.filter((id) => !layout.rects[id]);
  placed.sort((a, b) => {
    const ra = layout.rects[a];
    const rb = layout.rects[b];
    return ra.y - rb.y || ra.x - rb.x;
  });
  return [...placed, ...unplaced];
}

/**
 * Makes `layout` valid for `ids`: drops rects for unknown ids, discards rects
 * that are out of bounds or overlapping, and places tiles without a rect into
 * free cells (growing the grid when needed). Preset layouts are simply rebuilt.
 */
export function reconcileLayout(layout: GridLayout, ids: string[]): GridLayout {
  if (layout.preset !== "custom") {
    return buildPreset(layout.preset, visualOrder(ids, layout));
  }
  if (ids.length === 0) return { ...EMPTY_LAYOUT };

  const next: GridLayout = {
    preset: "custom",
    cols: clampInt(layout.cols, 1, MAX_GRID),
    rows: clampInt(layout.rows, 1, MAX_GRID),
    rects: {},
  };
  const pending: string[] = [];
  for (const id of visualOrder(ids, layout)) {
    const rect = layout.rects[id];
    if (rect && canPlace(next, rect)) {
      next.rects[id] = { ...rect };
    } else {
      pending.push(id);
    }
  }
  for (const id of pending) {
    let cell = findFreeCell(next);
    while (!cell) {
      if (next.rows < MAX_GRID) next.rows += 1;
      else if (next.cols < MAX_GRID) next.cols += 1;
      else break;
      cell = findFreeCell(next);
    }
    if (!cell) {
      // Grid is completely full at the maximum size; fall back to auto.
      return buildPreset("auto", ids);
    }
    next.rects[id] = cell;
  }
  return next;
}

/** Shrinks/expands the grid; tiles that no longer fit are clamped or re-placed. */
export function resizeGrid(
  layout: GridLayout,
  ids: string[],
  cols: number,
  rows: number,
): GridLayout {
  const nextCols = clampInt(cols, 1, MAX_GRID);
  const nextRows = clampInt(rows, 1, MAX_GRID);
  const rects: Record<string, Rect> = {};
  for (const [id, rect] of Object.entries(layout.rects)) {
    const x = Math.min(rect.x, nextCols - 1);
    const y = Math.min(rect.y, nextRows - 1);
    rects[id] = {
      x,
      y,
      w: Math.max(1, Math.min(rect.w, nextCols - x)),
      h: Math.max(1, Math.min(rect.h, nextRows - y)),
    };
  }
  return reconcileLayout(
    { preset: "custom", cols: nextCols, rows: nextRows, rects },
    ids,
  );
}

/** Removes empty trailing rows/columns. */
export function trimGrid(layout: GridLayout): GridLayout {
  const rects = Object.values(layout.rects);
  if (rects.length === 0) return layout;
  const cols = Math.max(...rects.map((r) => r.x + r.w));
  const rows = Math.max(...rects.map((r) => r.y + r.h));
  return { ...layout, cols, rows };
}

export function gridPlacement(rect: Rect | undefined) {
  if (!rect) return { display: "none" } as const;
  return {
    gridColumn: `${rect.x + 1} / span ${rect.w}`,
    gridRow: `${rect.y + 1} / span ${rect.h}`,
  };
}
