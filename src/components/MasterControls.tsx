"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { AddMenu } from "@/components/AddMenu";
import {
  ChatIcon,
  CheckIcon,
  ExitFullscreenIcon,
  FullscreenIcon,
  HelpIcon,
  LayoutIcon,
  LinkIcon,
  PauseIcon,
  PlayIcon,
  SpeedIcon,
  SpinnerIcon,
  UndoIcon,
} from "@/components/ControlIcons";
import { LayoutPanel } from "@/components/LayoutPanel";
import { hasLayoutChanged } from "@/lib/layouts";
import {
  getTimelineMode,
  timelineThumbPosition,
  timelineTimeAtPosition,
  TIMELINE_STEP,
  TIMELINE_THUMB_SIZE,
} from "@/lib/master-timeline";
import { formatClock } from "@/lib/time";
import {
  applyPlaybackRateToAll,
  pauseAll,
  playAll,
  seekAllToMaster,
} from "@/lib/sync-engine";
import { getMasterDuration, useSessionStore } from "@/store/session";

const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];
const KEYCAP = "rounded border border-zinc-700 bg-zinc-900 px-1 font-mono text-[11px] text-zinc-200";
/** Icon over a small label: roomy to hit without widening the side columns. */
const BAR_BUTTON =
  "flex h-12 min-w-10 flex-col items-center justify-center gap-1 whitespace-nowrap rounded-lg px-1 text-[10px] leading-none text-zinc-100 drop-shadow-[0_1px_3px_rgb(0_0_0)] hover:bg-zinc-800/80 @min-[640px]:min-w-15 @min-[640px]:text-[11px]";
const BAR_ICON = "size-5";
/** Equal-width cells keep the controls on both sides evenly spaced. */
const BAR_SLOT = "flex w-10 shrink-0 justify-center @min-[640px]:w-15";
const COPY_FEEDBACK_MS = 2000;

type MasterControlsProps = {
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  chromeProps: ComponentPropsWithRef<"div">;
  onBusyChange: (isBusy: boolean) => void;
  /** A Twitch live tile is on the grid, so there is chat to show. */
  hasChat: boolean;
  isChatOpen: boolean;
  onToggleChat: () => void;
};

export function MasterControls({
  isFullscreen,
  onToggleFullscreen,
  chromeProps,
  onBusyChange,
  hasChat,
  isChatOpen,
  onToggleChat,
}: MasterControlsProps) {
  const slots = useSessionStore((state) => state.slots);
  const masterTime = useSessionStore((state) => state.masterTime);
  const isPlaying = useSessionStore((state) => state.isPlaying);
  const isSyncing = useSessionStore((state) => state.isSyncing);
  const playbackRate = useSessionStore((state) => state.playbackRate);
  const isEditing = useSessionStore((state) => state.isEditing);
  const canUndo = useSessionStore((state) =>
    state.editBaseline !== null && hasLayoutChanged(state.layout, state.editBaseline),
  );
  const setMasterTime = useSessionStore((state) => state.setMasterTime);
  const setPlaybackRate = useSessionStore((state) => state.setPlaybackRate);
  const setEditing = useSessionStore((state) => state.setEditing);
  const undoEdit = useSessionStore((state) => state.undoEdit);
  const duration = useMemo(() => getMasterDuration(slots), [slots]);
  const { mode, liveCount } = useMemo(() => getTimelineMode(slots), [slots]);
  const disabled = mode === "empty" || isSyncing;
  const hasVisibleSlot = slots.some((slot) => !slot.isHidden);
  const canScrub = !disabled && mode !== "live-only" && duration > 0;

  const [layoutOpen, setLayoutOpen] = useState(false);
  const closeLayout = useCallback(() => setLayoutOpen(false), []);
  const [menuOpen, setMenuOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  // While the user drags the timeline we show a local value; the drift loop
  // keeps updating masterTime during playback and would otherwise make the
  // thumb jump back under the cursor.
  const [scrub, setScrub] = useState<number | null>(null);
  const scrubRef = useRef<number | null>(null);
  const [scrubPointer, setScrubPointer] = useState<number | null>(null);
  const [hover, setHover] = useState<{ x: number; width: number } | null>(null);
  if (!canScrub && (scrub !== null || scrubPointer !== null || hover !== null)) {
    setScrub(null);
    setScrubPointer(null);
    setHover(null);
  }
  useEffect(() => {
    if (!canScrub) scrubRef.current = null;
  }, [canScrub]);

  const shownTime = scrub ?? masterTime;
  const sliderMax = duration || 1;
  const sliderValue = duration > 0 ? Math.min(shownTime, sliderMax) : 0;
  const thumbPosition = timelineThumbPosition(sliderValue, sliderMax);
  const hoverBubble = hover && {
    time: timelineTimeAtPosition(hover.x, hover.width, sliderMax),
    left: `${(hover.x / hover.width) * 100}%`,
  };
  const bubble = scrubPointer === null ? hoverBubble : { time: sliderValue, left: thumbPosition };

  function previewAtPointer(event: ReactPointerEvent<HTMLInputElement>) {
    if (!canScrub || scrubPointer !== null || event.pointerType === "touch") return;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    if (width > 0) {
      setHover({ x: Math.min(width, Math.max(0, event.clientX - left)), width });
    }
  }

  const commitScrub = useCallback(() => {
    const value = scrubRef.current;
    scrubRef.current = null;
    setScrub(null);
    setScrubPointer(null);
    setHover(null);
    if (value === null || !canScrub) return;
    const { isPlaying: playing } = useSessionStore.getState();
    setMasterTime(Math.min(value, sliderMax));
    void seekAllToMaster(playing);
  }, [canScrub, setMasterTime, sliderMax]);

  useEffect(() => {
    if (scrubPointer === null) return;
    function onPointerEnd(event: PointerEvent) {
      if (event.pointerId === scrubPointer) commitScrub();
    }
    window.addEventListener("pointerup", onPointerEnd);
    window.addEventListener("pointercancel", onPointerEnd);
    return () => {
      window.removeEventListener("pointerup", onPointerEnd);
      window.removeEventListener("pointercancel", onPointerEnd);
    };
  }, [scrubPointer, commitScrub]);

  const isBusy = mode !== "empty" &&
    (addOpen || layoutOpen || menuOpen || (canScrub && (bubble !== null || scrub !== null)));
  useEffect(() => {
    onBusyChange(isBusy);
  }, [isBusy, onBusyChange]);

  // Nothing to control yet: the empty-state card carries the page.
  if (mode === "empty") return null;

  const playLabel = isSyncing ? "Syncing…" : isPlaying ? "Pause all" : "Play all";

  return (
    <div {...chromeProps}>
      {/* Equal side columns keep the timeline centred. Chat can narrow the
          controls even on a wide screen, so this follows the bar's own width. */}
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-y-2 px-2 py-2 @min-[640px]:px-4 @min-[1000px]:grid-cols-[15rem_minmax(0,1fr)_15rem]">
        <div className="pointer-events-auto row-start-2 flex items-center justify-self-start @min-[1000px]:row-start-1">
          <div className={BAR_SLOT}>
            <AddMenu open={addOpen} setOpen={setAddOpen} />
          </div>
          <div className={BAR_SLOT}>
            <CopyLinkButton />
          </div>
          <div className={`${BAR_SLOT} @min-[640px]:relative`}>
            {isEditing ? (
              <div className="absolute bottom-full left-1/2 mb-3 flex -translate-x-1/2 gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  aria-label="Done"
                  title="Finish arranging (Esc)"
                  className="inline-flex size-10 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg hover:bg-rose-500"
                >
                  <CheckIcon className="size-5" />
                </button>
                {canUndo ? (
                  <button
                    type="button"
                    onClick={undoEdit}
                    aria-label="Undo"
                    title="Undo changes since Free was turned on"
                    className="inline-flex size-10 items-center justify-center rounded-full bg-white text-zinc-900 shadow-lg hover:bg-zinc-200"
                  >
                    <UndoIcon className="size-5" />
                  </button>
                ) : null}
              </div>
            ) : null}
            <button
              type="button"
              data-layout-toggle
              onClick={() => setLayoutOpen((open) => !open)}
              aria-expanded={layoutOpen}
              className={`${BAR_BUTTON} ${layoutOpen || isEditing ? "bg-zinc-800 text-zinc-100" : ""}`}
            >
              <LayoutIcon className={BAR_ICON} />
              Layout
            </button>
            {layoutOpen ? <LayoutPanel onClose={closeLayout} /> : null}
          </div>
        </div>

        <div className="pointer-events-auto col-span-2 row-start-1 flex min-w-0 items-center @min-[1000px]:col-span-1 @min-[1000px]:col-start-2">
          <div className={BAR_SLOT}>
            <button
              type="button"
              disabled={disabled || !hasVisibleSlot}
              onClick={() => (isPlaying ? pauseAll() : void playAll())}
              aria-label={playLabel}
              title={`${playLabel} (Space)`}
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-rose-600 text-white hover:bg-rose-500 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-400"
            >
              {isSyncing ? <SpinnerIcon /> : isPlaying ? <PauseIcon /> : <PlayIcon />}
            </button>
          </div>

          <div className="flex min-w-0 flex-1 items-center gap-3 pl-1.5 drop-shadow-[0_1px_3px_rgb(0_0_0)]">
            {mode === "live-only" ? (
              <span
                title="Live videos play in real time and have no timeline"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-200"
              >
                <span aria-hidden className="size-2 rounded-full bg-rose-500" />
                LIVE
              </span>
            ) : (
              <>
                <span className="font-mono text-xs tabular-nums text-zinc-300">
                  {formatClock(shownTime)}
                </span>
                <div className="relative flex min-w-0 flex-1">
                  <input
                    type="range"
                    min={0}
                    max={sliderMax}
                    step={TIMELINE_STEP}
                    value={sliderValue}
                    disabled={!canScrub}
                    onPointerEnter={previewAtPointer}
                    onPointerMove={previewAtPointer}
                    onPointerLeave={() => setHover(null)}
                    onPointerDown={(event) => {
                      if (!canScrub || !event.isPrimary || event.button !== 0) return;
                      setScrub(event.currentTarget.valueAsNumber);
                      setScrubPointer(event.pointerId);
                      setHover(null);
                    }}
                    onChange={(event) => {
                      const value = event.currentTarget.valueAsNumber;
                      scrubRef.current = value;
                      setScrub(value);
                    }}
                    onBlur={commitScrub}
                    onKeyUp={(event) => {
                      if (
                        ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"].includes(
                          event.key,
                        )
                      ) {
                        commitScrub();
                      }
                    }}
                    aria-label="Master timeline"
                    aria-valuetext={duration > 0 ? formatClock(sliderValue) : "Timeline unavailable"}
                    className="master-timeline h-6 w-full touch-none disabled:opacity-40"
                    style={{
                      "--timeline-thumb-size": `${TIMELINE_THUMB_SIZE}px`,
                      "--timeline-progress": thumbPosition,
                    } as CSSProperties}
                  />
                  {canScrub && bubble ? (
                    <span
                      aria-hidden
                      className="pointer-events-none absolute bottom-full z-10 mb-1 -translate-x-1/2 whitespace-nowrap rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-xs tabular-nums text-zinc-100"
                      style={{ left: bubble.left }}
                    >
                      {formatClock(bubble.time)}
                    </span>
                  ) : null}
                </div>
                <span className="font-mono text-xs tabular-nums text-zinc-400">
                  {duration > 0 ? formatClock(duration) : "--:--"}
                </span>
                {mode === "mixed" ? (
                  <span title="Live videos don't follow the timeline" className="shrink-0 text-xs text-zinc-400">
                    +{liveCount} live
                  </span>
                ) : null}
              </>
            )}
          </div>
        </div>

        <div className="pointer-events-auto col-start-2 row-start-2 flex items-center justify-self-end @min-[1000px]:col-start-3 @min-[1000px]:row-start-1">
          <div className={BAR_SLOT}>
            <label className={`${BAR_BUTTON} relative focus-within:ring-2 focus-within:ring-rose-500 has-[select:disabled]:opacity-40`}>
              <SpeedIcon className={BAR_ICON} />
              <span className="tabular-nums">{playbackRate}x</span>
              {/* The native picker stays; it only lies invisibly over the icon. */}
              <select
                value={playbackRate}
                disabled={disabled}
                aria-label="Playback speed"
                title="Playback speed (YouTube only)"
                onChange={(event) => {
                  const rate = Number(event.target.value);
                  setPlaybackRate(rate);
                  applyPlaybackRateToAll(rate);
                }}
                className="absolute inset-0 w-full cursor-pointer bg-zinc-900 text-sm text-zinc-200 opacity-0"
              >
                {(RATES.includes(playbackRate) ? RATES : [...RATES, playbackRate].sort((a, b) => a - b)).map(
                (rate) => (
                  <option key={rate} value={rate}>
                    {rate}x
                  </option>
                ),
              )}
              </select>
            </label>
          </div>
          <div className={BAR_SLOT}>
            <HelpMenu open={menuOpen} setOpen={setMenuOpen} />
          </div>
          {hasChat ? (
            <div className={BAR_SLOT}>
              <button
                type="button"
                onClick={onToggleChat}
                aria-pressed={isChatOpen}
                title={isChatOpen ? "Hide Twitch chat" : "Show Twitch chat"}
                className={`${BAR_BUTTON} ${isChatOpen ? "bg-zinc-800 text-zinc-100" : ""}`}
              >
                <ChatIcon className={BAR_ICON} />
                Chat
              </button>
            </div>
          ) : null}
          <div className={BAR_SLOT}>
            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
              title={isFullscreen ? "Exit fullscreen (F)" : "Fullscreen (F)"}
              className={BAR_BUTTON}
            >
              {isFullscreen ? <ExitFullscreenIcon className={BAR_ICON} /> : <FullscreenIcon className={BAR_ICON} />}
              {isFullscreen ? "Exit" : "Fullscreen"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Copies the address bar, which always holds the whole setup. */
function CopyLinkButton() {
  const [label, setLabel] = useState("Copy link");

  useEffect(() => {
    if (label === "Copy link") return;
    const timeout = window.setTimeout(() => setLabel("Copy link"), COPY_FEEDBACK_MS);
    return () => window.clearTimeout(timeout);
  }, [label]);

  return (
    <button
      type="button"
      onClick={() => {
        // Missing outside secure contexts, and the browser may refuse.
        void Promise.resolve()
          .then(() => navigator.clipboard.writeText(window.location.href))
          .then(
            () => setLabel("Copied"),
            () => setLabel("Failed"),
          );
      }}
      title="Copy a link to this exact setup"
      className={BAR_BUTTON}
    >
      <LinkIcon className={BAR_ICON} />
      <span aria-live="polite">{label}</span>
    </button>
  );
}

/** Shortcuts, tips, Remove all and Privacy, out of the main row. */
function HelpMenu({ open, setOpen }: { open: boolean; setOpen: (open: boolean) => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const resetSession = useSessionStore((state) => state.resetSession);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        title="Shortcuts, tips and more"
        className={`${BAR_BUTTON} ${open ? "bg-zinc-800 text-zinc-100" : ""}`}
      >
        <HelpIcon className={BAR_ICON} />
        Help
      </button>
      {open ? (
        <div
          role="dialog"
          aria-label="Shortcuts, tips and more"
          className="absolute bottom-full right-0 z-50 mb-2 w-[min(18rem,calc(100cqw-8rem))] rounded-xl border border-zinc-700 bg-zinc-900 p-4 text-xs text-zinc-300 shadow-2xl"
        >
          <p className="font-medium text-zinc-100">Shortcuts</p>
          <dl className="mt-2 grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5">
            <dt>
              <kbd className={KEYCAP}>Space</kbd>
            </dt>
            <dd>Play or pause all</dd>
            <dt>
              <kbd className={KEYCAP}>←</kbd> <kbd className={KEYCAP}>→</kbd>
            </dt>
            <dd>Seek 5 s</dd>
            <dt>
              <kbd className={KEYCAP}>F</kbd>
            </dt>
            <dd>Fullscreen</dd>
          </dl>
          <p className="mt-4 font-medium text-zinc-100">Tips</p>
          <ul className="mt-2 space-y-1.5 text-zinc-400">
            <li>Seek a video in its own player to set its offset.</li>
            <li>Choose Layout, then Free, to move and resize videos.</li>
            <li>Pause to rename a video or nudge its offset from the chip in its corner. On touch screens, tap the offset.</li>
            <li>Click an offset to type a large one, like 1:02:03 or -5:00.</li>
            <li>Use Copy link to share this exact setup.</li>
            <li>Set the volume in each video&apos;s own player.</li>
          </ul>
          <div className="mt-4 flex items-center justify-between border-t border-zinc-800 pt-3">
            <button
              type="button"
              onClick={() => {
                if (!window.confirm("Remove all videos and start over?")) return;
                setOpen(false);
                pauseAll();
                resetSession();
              }}
              className="rounded-md px-2 py-1 -ml-2 text-zinc-300 hover:bg-zinc-800 hover:text-rose-300"
            >
              Remove all videos
            </button>
            <a
              href="/privacy"
              className="text-zinc-400 underline-offset-2 hover:text-zinc-200 hover:underline"
            >
              Privacy
            </a>
          </div>
        </div>
      ) : null}
    </div>
  );
}
