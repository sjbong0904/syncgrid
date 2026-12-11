/**
 * Share-link query parameters.
 *
 * v: one per source, in order. Codes are yt (YouTube VOD), yl (YouTube live),
 *    tv (Twitch VOD), and tl (Twitch live). Live offsets are always 0.
 *    Empty label and offset 0: code~mediaId
 *    Empty label and offset != 0: code~mediaId~offset
 *    Label present: code~mediaId~offset~label
 *    Offset is rounded to 0.1 and a trailing ".0" is removed (12.5, -3, 0).
 *    Label is trimmed.
 * t: Math.floor(masterTime). Omitted when <= 0 or there are only live sources.
 * r: playbackRate. Omitted when 1.
 * l: omitted when layout is null. A named preset is l=<preset>. Custom is
 *    {cols}x{rows} plus _x.y.w.h for each rect, or _- for a null rect.
 *    Free is f plus _x.y.w.h.z for each rect (units of 1/10000 of the stage
 *    on each axis; z is the stacking position, higher is in front), or _-.
 *    Custom grids are no longer written but older links still load.
 *
 * Example: ?v=yt~dQw4w9WgXcQ~12.5&v=tv~12345~-3&v=tl~nasa&t=90&r=1.5&l=3x2_0.0.2.2_2.0.1.1_-
 */

import type { MediaKind, MediaProvider } from "@/lib/media";

export const SHARE_MAX_SOURCES = 12;

export type ShareRect = { x: number; y: number; w: number; h: number; z?: number };

export type SharedSource = {
  provider: MediaProvider;
  kind: MediaKind;
  mediaId: string;
  offset: number;
  label: string;
};

export type SharedLayout = {
  preset: string;
  cols: number;
  rows: number;
  rects: Array<ShareRect | null>;
}; // rects use the same index order as sources. cols/rows/rects are meaningful only when preset is "custom" or "free"

export type SharedState = {
  sources: SharedSource[];
  masterTime: number;
  playbackRate: number;
  layout: SharedLayout | null;
};

const YT_ID_RE = /^[\w-]{11}$/;
const TV_ID_RE = /^\d+$/;
const TL_ID_RE = /^[a-z0-9_]{3,25}$/i;
const CUSTOM_LAYOUT_RE = /^(\d+)x(\d+)(_|$)/;
const FREE_LAYOUT_RE = /^f(_|$)/;
/** Must match FREE_SCALE in lib/layouts.ts. */
const FREE_SCALE = 10000;
const PRESET_RE = /^[a-z0-9-]{1,20}$/;
const UINT_RE = /^\d+$/;

function formatOffset(offset: number): string {
  if (!Number.isFinite(offset)) return "0";
  const tenths = Math.round(offset * 10);
  if (!Number.isFinite(tenths)) return "0";
  const negative = tenths < 0;
  const abs = Math.abs(tenths);
  const whole = Math.trunc(abs / 10);
  const frac = abs % 10;
  const body = frac === 0 ? String(whole) : `${whole}.${frac}`;
  return negative ? `-${body}` : body;
}

function shareCode(source: SharedSource): "yt" | "yl" | "tv" | "tl" | null {
  if (source.provider === "youtube") return source.kind === "live" ? "yl" : "yt";
  if (source.provider === "twitch" && source.kind === "vod") return "tv";
  if (source.provider === "twitch" && source.kind === "live") return "tl";
  return null;
}

function encodeSource(source: SharedSource): string | null {
  const code = shareCode(source);
  if (code == null) return null;
  const label = source.label.trim();
  const offset = source.kind === "live" ? 0 : source.offset;
  const offsetText = formatOffset(offset);
  if (label === "") {
    return offsetText === "0"
      ? `${code}~${source.mediaId}`
      : `${code}~${source.mediaId}~${offsetText}`;
  }
  return `${code}~${source.mediaId}~${offsetText}~${label}`;
}

function encodeLayout(layout: SharedLayout, skipped: Set<number>): string {
  if (layout.preset === "free") {
    let value = "f";
    layout.rects.forEach((rect, index) => {
      if (skipped.has(index)) return;
      value += rect ? `_${rect.x}.${rect.y}.${rect.w}.${rect.h}.${rect.z ?? index}` : "_-";
    });
    return value;
  }
  if (layout.preset !== "custom") return layout.preset;
  let value = `${layout.cols}x${layout.rows}`;
  layout.rects.forEach((rect, index) => {
    if (skipped.has(index)) return;
    value += rect ? `_${rect.x}.${rect.y}.${rect.w}.${rect.h}` : "_-";
  });
  return value;
}

export function buildShareSearch(state: SharedState): string {
  if (state.sources.length === 0) return "";

  const parts: string[] = [];
  const skipped = new Set<number>();

  state.sources.forEach((source, index) => {
    const value = encodeSource(source);
    if (value == null) {
      skipped.add(index);
      return;
    }
    parts.push(`v=${encodeURIComponent(value)}`);
  });

  const master = Math.floor(state.masterTime);
  if (master > 0 && state.sources.some((source) => source.kind === "vod")) {
    parts.push(`t=${encodeURIComponent(String(master))}`);
  }

  if (state.playbackRate !== 1) {
    parts.push(`r=${encodeURIComponent(String(state.playbackRate))}`);
  }

  if (state.layout) {
    parts.push(
      `l=${encodeURIComponent(encodeLayout(state.layout, skipped))}`,
    );
  }

  return `?${parts.join("&")}`;
}

function parseOffset(raw: string | undefined): number {
  if (raw == null || raw === "") return 0;
  const value = Number(raw);
  return Number.isFinite(value) ? value : 0;
}

function parseSource(
  raw: string,
): { key: string; source: SharedSource } | null {
  const parts = raw.split("~");
  const code = parts[0];
  const idPart = parts[1];
  if (!code || idPart == null || idPart === "") return null;

  let provider: MediaProvider;
  let kind: MediaKind;
  let mediaId: string;

  if (code === "yt" || code === "yl") {
    if (!YT_ID_RE.test(idPart)) return null;
    provider = "youtube";
    kind = code === "yl" ? "live" : "vod";
    mediaId = idPart;
  } else if (code === "tv") {
    if (!TV_ID_RE.test(idPart)) return null;
    provider = "twitch";
    kind = "vod";
    mediaId = idPart;
  } else if (code === "tl") {
    if (!TL_ID_RE.test(idPart)) return null;
    provider = "twitch";
    kind = "live";
    mediaId = idPart.toLowerCase();
  } else {
    return null;
  }

  const offset = kind === "live" ? 0 : parseOffset(parts[2]);
  const label = (parts.length > 3 ? parts.slice(3).join("~") : "")
    .trim()
    .slice(0, 40);

  return {
    key: `${provider === "youtube" ? "yt" : code}~${mediaId}`,
    source: { provider, kind, mediaId, offset, label },
  };
}

function parseDim(raw: string): number | null {
  if (!UINT_RE.test(raw)) return null;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 12) return null;
  return value;
}

function parseUint(raw: string | undefined): number | null {
  if (raw == null || !UINT_RE.test(raw)) return null;
  const value = Number(raw);
  if (!Number.isInteger(value)) return null;
  return value;
}

function parseRect(
  token: string | undefined,
  cols: number,
  rows: number,
): ShareRect | null {
  if (token == null || token === "" || token === "-") return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const x = parseUint(parts[0]);
  const y = parseUint(parts[1]);
  const w = parseUint(parts[2]);
  const h = parseUint(parts[3]);
  if (x == null || y == null || w == null || h == null) return null;
  if (x < 0 || y < 0 || w < 1 || h < 1) return null;
  if (x + w > cols || y + h > rows) return null;
  return { x, y, w, h };
}

function parseFreeRect(token: string | undefined): ShareRect | null {
  if (token == null || token === "" || token === "-") return null;
  const parts = token.split(".");
  if (parts.length !== 5) return null;
  const rect = parseRect(parts.slice(0, 4).join("."), FREE_SCALE, FREE_SCALE);
  const z = parseUint(parts[4]);
  if (rect == null || z == null) return null;
  return { ...rect, z };
}

function decodeLayout(raw: string | null, kept: boolean[]): SharedLayout | null {
  if (raw == null) return null;

  if (FREE_LAYOUT_RE.test(raw)) {
    const tokens = raw.split("_").slice(1);
    const rects: Array<ShareRect | null> = [];
    kept.forEach((keep, index) => {
      if (!keep) return;
      rects.push(parseFreeRect(tokens[index]));
    });
    return { preset: "free", cols: FREE_SCALE, rows: FREE_SCALE, rects };
  }

  const custom = CUSTOM_LAYOUT_RE.exec(raw);
  if (custom) {
    const colsRaw = custom[1];
    const rowsRaw = custom[2];
    if (colsRaw === undefined || rowsRaw === undefined) return null;
    const cols = parseDim(colsRaw);
    const rows = parseDim(rowsRaw);
    if (cols == null || rows == null) return null;

    const rest = raw.slice(custom[0].length);
    const tokens = rest === "" ? [] : rest.split("_");
    const rects: Array<ShareRect | null> = [];
    kept.forEach((keep, index) => {
      if (!keep) return;
      rects.push(parseRect(tokens[index], cols, rows));
    });
    return { preset: "custom", cols, rows, rects };
  }

  if (PRESET_RE.test(raw)) {
    return { preset: raw, cols: 0, rows: 0, rects: [] };
  }
  return null;
}

function decodeMasterTime(raw: string | null): number {
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) return 0;
  return value;
}

function decodeRate(raw: string | null): number {
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0.25 || value > 4) return 1;
  return value;
}

export function decodeShareParams(params: URLSearchParams): SharedState | null {
  const sources: SharedSource[] = [];
  const kept: boolean[] = [];
  const seen = new Set<string>();

  for (const raw of params.getAll("v")) {
    const parsed = parseSource(raw);
    if (
      !parsed ||
      seen.has(parsed.key) ||
      sources.length >= SHARE_MAX_SOURCES
    ) {
      kept.push(false);
      continue;
    }
    seen.add(parsed.key);
    sources.push(parsed.source);
    kept.push(true);
  }

  if (sources.length === 0) return null;

  return {
    sources,
    masterTime: decodeMasterTime(params.get("t")),
    playbackRate: decodeRate(params.get("r")),
    layout: decodeLayout(params.get("l"), kept),
  };
}
