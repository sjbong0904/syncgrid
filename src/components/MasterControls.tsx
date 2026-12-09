"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChatIcon,
  ExitFullscreenIcon,
  FullscreenIcon,
  LayoutIcon,
  MoreIcon,
  PauseIcon,
  PlayIcon,
  SpinnerIcon,
} from "@/components/ControlIcons";
import { LayoutPanel } from "@/components/LayoutPanel";
import { formatClock } from "@/lib/time";
import {
  applyPlaybackRateToAll,
  pauseAll,
  playAll,
  seekAllToMaster,
} from "@/lib/sync-engine";
import { PRESETS } from "@/lib/layouts";
import { getMasterDuration, useSessionStore } from "@/store/session";

const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];
const KEYCAP = "rounded border border-zinc-700 bg-zinc-900 px-1 font-mono text-[11px] text-zinc-200";
const GHOST =
  "inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-sm text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";
/** In fullscreen, hide the bar after this long without pointer or key input. */
const IDLE_MS = 2500;

type MasterControlsProps = {
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  /** A Twitch live tile is on the grid, so there is chat to show. */
  hasChat: boolean;
  isChatOpen: boolean;
  onToggleChat: () => void;
};

export function MasterControls({
  isFullscreen,
  onToggleFullscreen,
  hasChat,
  isChatOpen,
  onToggleChat,
}: MasterControlsProps) {
  const slots = useSessionStore((state) => state.slots);
  const masterTime = useSessionStore((state) => state.masterTime);
  const isPlaying = useSessionStore((state) => state.isPlaying);
  const isSyncing = useSessionStore((state) => state.isSyncing);
  const playbackRate = useSessionStore((state) => state.playbackRate);
  const layoutPreset = useSessionStore((state) => state.layout.preset);
  const setMasterTime = useSessionStore((state) => state.setMasterTime);
  const setPlaybackRate = useSessionStore((state) => state.setPlaybackRate);
  const dismissTwitchPlayNotice = useSessionStore((state) => state.dismissTwitchPlayNotice);
  const duration = useMemo(() => getMasterDuration(slots), [slots]);
  const disabled = slots.length === 0 || isSyncing;
  const refusedNames = useMemo(
    () => slots
      .filter((slot) => slot.twitchPlayRefusal === "shown")
      .map((slot) => slot.label.trim() || (slot.kind === "live" ? slot.mediaId : `Twitch VOD ${slot.mediaId}`)),
    [slots],
  );
  const hasPlayNotice = refusedNames.length > 0;

  const [layoutOpen, setLayoutOpen] = useState(false);
  const closeLayout = useCallback(() => setLayoutOpen(false), []);
  const [menuOpen, setMenuOpen] = useState(false);

  // While the user drags the timeline we show a local value; the drift loop
  // keeps updating masterTime during playback and would otherwise make the
  // thumb jump back under the cursor.
  const [scrub, setScrub] = useState<number | null>(null);
  const scrubRef = useRef<number | null>(null);
  const shownTime = scrub ?? masterTime;
  const sliderMax = Math.max(duration, shownTime, 1);

  const commitScrub = useCallback(() => {
    const value = scrubRef.current;
    if (value === null) return;
    scrubRef.current = null;
    setScrub(null);
    const { isPlaying: playing } = useSessionStore.getState();
    setMasterTime(value);
    void seekAllToMaster(playing);
  }, [setMasterTime]);

  useEffect(() => {
    if (scrub === null) return;
    window.addEventListener("pointerup", commitScrub);
    window.addEventListener("pointercancel", commitScrub);
    return () => {
      window.removeEventListener("pointerup", commitScrub);
      window.removeEventListener("pointercancel", commitScrub);
    };
  }, [scrub, commitScrub]);

  // Fullscreen: fade the bar out while playing and the user isn't moving,
  // like a normal video player. Any pointer or key input brings it back.
  const [idle, setIdle] = useState(false);
  const canAutoHide =
    isFullscreen && !hasPlayNotice && isPlaying && !layoutOpen && !menuOpen && scrub === null;
  useEffect(() => {
    if (!canAutoHide) return;
    let timer = window.setTimeout(() => setIdle(true), IDLE_MS);
    function wake() {
      setIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdle(true), IDLE_MS);
    }
    document.addEventListener("pointermove", wake);
    document.addEventListener("pointerdown", wake);
    document.addEventListener("keydown", wake);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("pointermove", wake);
      document.removeEventListener("pointerdown", wake);
      document.removeEventListener("keydown", wake);
    };
  }, [canAutoHide]);
  const hidden = canAutoHide && idle;

  // Nothing to control yet: the empty-state card carries the page.
  if (slots.length === 0) return null;

  const presetLabel =
    layoutPreset === "free"
      ? "Free"
      : PRESETS.find((preset) => preset.id === layoutPreset)?.label ?? "Auto";
  const playLabel = isSyncing ? "Syncing…" : isPlaying ? "Pause all" : "Play all";

  return (
    <div
      className={
        isFullscreen && !hasPlayNotice
          ? `fixed inset-x-0 bottom-0 z-50 border-t border-zinc-800/80 bg-zinc-950/90 backdrop-blur transition-opacity duration-300 ${
              hidden ? "pointer-events-none opacity-0" : "opacity-100"
            }`
          : "relative z-50 shrink-0 border-t border-zinc-800 bg-zinc-950"
      }
    >
      <div className={hasPlayNotice ? "flex items-center gap-2 border-b border-zinc-800 bg-zinc-900 px-3 py-1 text-xs text-rose-200" : undefined}>
        <p role="status" aria-live="polite" aria-atomic="true" className="min-w-0 flex-1 wrap-anywhere">
          {hasPlayNotice
            ? `Twitch didn't start ${refusedNames.join(", ")}. ${refusedNames.length === 1 ? "Click its player to start it." : "Click each player to start it."}`
            : null}
        </p>
        {hasPlayNotice ? (
          <button
            type="button"
            aria-label="Dismiss Twitch playback notice"
            onClick={dismissTwitchPlayNotice}
            onKeyDown={(event) => {
              if (event.code === "Space") event.stopPropagation();
            }}
            className="size-6 shrink-0 rounded text-lg leading-none text-zinc-400 hover:bg-zinc-800 hover:text-rose-200"
          >
            ×
          </button>
        ) : null}
      </div>
      {/* One row on wider screens; on phones the timeline takes its own row on top. */}
      <div className="flex flex-wrap items-center gap-x-1 gap-y-2 px-3 py-2 sm:flex-nowrap">
        <button
          type="button"
          disabled={disabled}
          onClick={() => (isPlaying ? pauseAll() : void playAll())}
          aria-label={playLabel}
          title={`${playLabel} (Space)`}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-rose-600 text-white hover:bg-rose-500 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-400"
        >
          {isSyncing ? <SpinnerIcon /> : isPlaying ? <PauseIcon /> : <PlayIcon />}
        </button>

        <div className="order-first flex basis-full items-center gap-3 sm:order-none sm:mx-2 sm:basis-0 sm:flex-1">
          <span className="font-mono text-xs tabular-nums text-zinc-300">
            {formatClock(shownTime)}
          </span>
          <input
            type="range"
            min={0}
            max={sliderMax}
            step={0.1}
            value={Math.min(shownTime, sliderMax)}
            disabled={disabled}
            onChange={(event) => {
              const value = Number(event.target.value);
              scrubRef.current = value;
              setScrub(value);
            }}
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
            className="min-w-0 flex-1 accent-rose-500 disabled:opacity-40"
          />
          <span className="font-mono text-xs tabular-nums text-zinc-400">
            {duration > 0 ? formatClock(duration) : "--:--"}
          </span>
        </div>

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
          className="h-8 rounded-md border border-zinc-800 bg-zinc-950 px-1.5 text-sm text-zinc-200 hover:border-zinc-700 disabled:opacity-40"
        >
          {(RATES.includes(playbackRate) ? RATES : [...RATES, playbackRate].sort((a, b) => a - b)).map(
            (rate) => (
              <option key={rate} value={rate}>
                {rate}x
              </option>
            ),
          )}
        </select>

        <div className="relative">
          <button
            type="button"
            data-layout-toggle
            onClick={() => setLayoutOpen((open) => !open)}
            aria-expanded={layoutOpen}
            className={`${GHOST} ${layoutOpen ? "bg-zinc-800 text-zinc-100" : ""}`}
          >
            <LayoutIcon />
            <span className="hidden sm:inline">Layout ·</span>
            <span className="text-zinc-400">{presetLabel}</span>
          </button>
          {layoutOpen ? <LayoutPanel onClose={closeLayout} /> : null}
        </div>

        {hasChat ? (
          <button
            type="button"
            onClick={onToggleChat}
            aria-pressed={isChatOpen}
            title={isChatOpen ? "Hide Twitch chat" : "Show Twitch chat"}
            className={`${GHOST} ${isChatOpen ? "bg-zinc-800 text-zinc-100" : ""}`}
          >
            <ChatIcon />
            <span className="hidden sm:inline">Chat</span>
          </button>
        ) : null}

        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
          title={isFullscreen ? "Exit fullscreen (F)" : "Fullscreen (F)"}
          className={GHOST}
        >
          {isFullscreen ? <ExitFullscreenIcon /> : <FullscreenIcon />}
        </button>

        <MoreMenu open={menuOpen} setOpen={setMenuOpen} />
      </div>
    </div>
  );
}

/** "⋯" menu: shortcuts, tips, Remove all and Privacy, out of the main row. */
function MoreMenu({ open, setOpen }: { open: boolean; setOpen: (open: boolean) => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const resetSession = useSessionStore((state) => state.resetSession);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);

  return (
    <div ref={rootRef} className="relative ml-auto sm:ml-0">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label="More"
        title="Shortcuts, tips and more"
        className={`${GHOST} ${open ? "bg-zinc-800 text-zinc-100" : ""}`}
      >
        <MoreIcon />
      </button>
      {open ? (
        <div
          role="dialog"
          aria-label="Shortcuts, tips and more"
          className="absolute bottom-full right-0 z-50 mb-2 w-72 rounded-xl border border-zinc-700 bg-zinc-900 p-4 text-xs text-zinc-300 shadow-2xl"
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
            <li>Pause to rename a video or nudge its offset from the chip in its corner. On touch screens, tap the offset.</li>
            <li>Click an offset to type a large one, like 1:02:03 or -5:00.</li>
            <li>Copy the address bar to share this exact setup.</li>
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
