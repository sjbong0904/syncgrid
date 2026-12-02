import {
  FullscreenIcon,
  LayoutIcon,
  MoreIcon,
  PlayIcon,
} from "@/components/ControlIcons";
import { formatClock, formatOffset } from "@/lib/time";

/**
 * Static picture of the viewer for the landing hero, drawn the way the real
 * viewer looks when paused: tiles edge to edge, each with its name and offset
 * in the corner, and one control bar under them. Decorative, so it is hidden
 * from assistive tech; the hero copy already says the same.
 */

const MASTER = 768; // 12:48 on the master timeline
const DURATION = 2466; // 41:06

export type HeroLabels = { tiles: [string, string, string, string]; auto: string };

const TILES = [
  { offset: 0, tone: "from-zinc-800 to-zinc-900" },
  { offset: -1.4, tone: "from-zinc-800/80 to-zinc-900" },
  { offset: 3.2, tone: "from-zinc-800/70 to-zinc-900" },
  { offset: 135, tone: "from-zinc-800/90 to-zinc-900" },
];

function localTime(seconds: number): string {
  const tenth = Math.round((seconds % 1) * 10) % 10;
  return `${formatClock(seconds)}.${tenth}`;
}

export function HeroPreview({ labels }: { labels: HeroLabels }) {
  const progress = (MASTER / DURATION) * 100;

  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 shadow-2xl shadow-black/40"
    >
      <div className="grid grid-cols-2 gap-px bg-zinc-800">
        {TILES.map((tile, index) => (
          <div key={labels.tiles[index]} className={`relative aspect-video bg-gradient-to-b ${tile.tone}`}>
            <span className="absolute left-2 top-2 flex max-w-[calc(100%-1rem)] items-center gap-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[11px]">
              <span className="truncate text-zinc-200">{labels.tiles[index]}</span>
              <span className="shrink-0 font-mono tabular-nums text-zinc-400">
                {formatOffset(tile.offset)}
              </span>
            </span>
            <span className="absolute inset-0 flex items-center justify-center font-mono text-lg tabular-nums text-zinc-500 sm:text-2xl">
              {localTime(MASTER + tile.offset)}
            </span>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 border-t border-zinc-800 px-2.5 py-2 sm:gap-3">
        <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-md bg-rose-600 text-white">
          <PlayIcon className="size-3.5" />
        </span>
        <span className="hidden shrink-0 font-mono text-xs tabular-nums text-zinc-300 sm:inline">
          {formatClock(MASTER)}
        </span>
        <div className="relative h-1 min-w-0 flex-1 rounded-full bg-zinc-800">
          <div className="absolute inset-y-0 left-0 rounded-full bg-rose-500" style={{ width: `${progress}%` }} />
          <div
            className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-zinc-950 bg-zinc-100"
            style={{ left: `${progress}%` }}
          />
        </div>
        <span className="hidden shrink-0 font-mono text-xs tabular-nums text-zinc-500 sm:inline">
          {formatClock(DURATION)}
        </span>
        <span className="hidden shrink-0 text-xs text-zinc-400 sm:inline">1×</span>
        <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-zinc-400">
          <LayoutIcon className="size-4" />
          <span className="hidden sm:inline">{labels.auto}</span>
        </span>
        <FullscreenIcon className="size-4 shrink-0 text-zinc-400" />
        <MoreIcon className="size-4 shrink-0 text-zinc-400" />
      </div>
    </div>
  );
}
