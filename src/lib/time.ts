export function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds)) return "0:00";
  const sign = seconds < 0 ? "-" : "";
  const total = Math.floor(Math.abs(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${sign}${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${sign}${m}:${String(s).padStart(2, "0")}`;
}

/**
 * A video's offset vs. master time. Short offsets read as seconds ("+2.4s");
 * from a minute up they read as a clock ("+1:02:03.0") so nobody has to
 * convert 3723 seconds in their head.
 */
export function formatOffset(seconds: number): string {
  const tenths = Math.round((Number.isFinite(seconds) ? seconds : 0) * 10);
  const sign = tenths < 0 ? "−" : "+";
  const abs = Math.abs(tenths) / 10;
  if (abs < 60) return `${sign}${abs.toFixed(1)}s`;
  const h = Math.floor(abs / 3600);
  const m = Math.floor((abs % 3600) / 60);
  const s = (abs % 60).toFixed(1).padStart(4, "0");
  return h > 0
    ? `${sign}${h}:${String(m).padStart(2, "0")}:${s}`
    : `${sign}${m}:${s}`;
}

/** Largest offset accepted from typed input (48 hours covers any VOD). */
export const MAX_OFFSET_SECONDS = 48 * 3600;

/**
 * Parses a typed offset. Accepts clock time ("1:02:03", "-5:00", "1:30.5"),
 * units ("1h2m3s", "62m", "90s") and plain seconds ("3723", "-2.4").
 * Returns null when the text isn't a time, so the caller can reject it
 * instead of silently using 0.
 */
export function parseOffsetInput(text: string): number | null {
  let value = text.trim().replace(/\s+/g, "").replace(/−/g, "-").toLowerCase();
  if (!value) return null;

  let sign = 1;
  if (value.startsWith("-") || value.startsWith("+")) {
    sign = value.startsWith("-") ? -1 : 1;
    value = value.slice(1);
  }
  if (!value) return null;

  let seconds: number | null = null;
  const number = "\\d+(?:\\.\\d+)?";

  if (value.includes(":")) {
    // h:mm:ss(.s) or m:ss(.s); minutes/seconds after the first part stay < 60.
    const parts = value.replace(/s$/, "").split(":");
    if (parts.length > 3) return null;
    const last = parts[parts.length - 1];
    const head = parts.slice(0, -1);
    if (!new RegExp(`^${number}$`).test(last) || head.some((part) => !/^\d+$/.test(part))) {
      return null;
    }
    const nums = parts.map(Number);
    if (nums.slice(1).some((n) => n >= 60)) return null;
    seconds = nums.reduce((total, n) => total * 60 + n, 0);
  } else if (new RegExp(`^${number}s?$`).test(value)) {
    seconds = Number(value.replace(/s$/, ""));
  } else {
    const match = value.match(
      new RegExp(`^(?:(${number})h)?(?:(${number})m)?(?:(${number})s)?$`),
    );
    if (!match || (!match[1] && !match[2] && !match[3])) return null;
    seconds =
      Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
  }

  if (!Number.isFinite(seconds) || seconds > MAX_OFFSET_SECONDS) return null;
  return Math.round(sign * seconds * 10) / 10;
}

export function parseTimestampParam(value: string | null): number {
  if (!value) return 0;
  if (/^\d+(\.\d+)?$/.test(value)) return Number(value);
  const match = value.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/i);
  if (!match) return 0;
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2] ?? 0);
  const secs = Number(match[3] ?? 0);
  return hours * 3600 + minutes * 60 + secs;
}
