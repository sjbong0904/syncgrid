import {
  FullscreenIcon,
  LayoutIcon,
  MoreIcon,
  PlayIcon,
} from "@/components/ControlIcons";
import { HERO_SCENES } from "@/components/HeroScenes";
import heroImages from "@/components/hero-images.json";
import { formatClock, formatOffset } from "@/lib/time";

/**
 * Static picture of the viewer for the landing hero, drawn the way the real
 * viewer looks when paused: tiles edge to edge, each with a stand-in frame and
 * its name and offset in the corner, and one control bar under them.
 * Decorative, so it is hidden from assistive tech; the hero copy already says
 * the same.
 *
 * A tile shows a blurred screenshot from public/hero/ once `npm run hero:blur`
 * has made one (it lists them in hero-images.json), else its drawn scene.
 */

const MASTER = 768; // 12:48 on the master timeline
const DURATION = 2466; // 41:06

export type HeroLabels = { tiles: [string, string, string, string]; layout: string };

// Same order as HERO_SCENES; `name` is the screenshot's file name.
const TILES = [
  { name: "match", offset: 0 },
  { name: "watch-along", offset: -1.4 },
  { name: "other-angle", offset: 3.2 },
  { name: "stats", offset: 135 },
];
const PHOTO_TILES = new Set<string>(heroImages);

export function HeroPreview({ labels }: { labels: HeroLabels }) {
  const progress = (MASTER / DURATION) * 100;

  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 shadow-2xl shadow-black/40"
    >
      <div className="grid grid-cols-2 gap-px bg-zinc-800">
        {HERO_SCENES.map((Scene, index) => (
          <div key={labels.tiles[index]} className="relative aspect-video overflow-hidden bg-zinc-900">
            {PHOTO_TILES.has(TILES[index].name) ? (
              // Plain <img>: a small static file, and next/image is not set up for this deploy target.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`/hero/${TILES[index].name}.webp`}
                alt=""
                width={640}
                height={360}
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              <Scene />
            )}
            <span className="absolute left-2 top-2 flex max-w-[calc(100%-1rem)] items-center gap-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[11px]">
              <span className="truncate text-zinc-200">{labels.tiles[index]}</span>
              <span className="shrink-0 font-mono tabular-nums text-zinc-400">
                {formatOffset(TILES[index].offset)}
              </span>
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
          <span className="hidden sm:inline">{labels.layout}</span>
        </span>
        <FullscreenIcon className="size-4 shrink-0 text-zinc-400" />
        <MoreIcon className="size-4 shrink-0 text-zinc-400" />
      </div>
    </div>
  );
}
