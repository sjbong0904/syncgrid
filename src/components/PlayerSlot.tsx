"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  enableIframeAutoplay,
  loadYouTubeAPI,
  createYouTubePlayer,
  youtubeErrorMessage,
  YT_STATE,
} from "@/lib/youtube";
import { readYouTubeLiveFlag, wrapYouTubePlayer } from "@/lib/youtube-adapter";
import { isYouTubeLive } from "@/lib/youtube-live";
import {
  createTwitchPlayer,
  loadTwitchAPI,
  wrapTwitchPlayer,
  type TwitchPlayer,
} from "@/lib/twitch";
import { registerPlayer, unregisterPlayer } from "@/lib/player-registry";
import {
  holdPlayersPaused,
  seekSlotToMaster,
  shouldForcePause,
} from "@/lib/sync-engine";
import { OffsetField } from "@/components/OffsetField";
import { YouTubeIcon } from "@/components/ControlIcons";
import {
  slotCanSeek,
  useSessionStore,
  type Slot,
} from "@/store/session";
import type { YTPlayer } from "@/types/youtube";
import { ChannelChip } from "@/components/ChatPanel";
import type { ChatChannel } from "@/lib/twitch-chat";
import { useChatStore } from "@/store/chat";

export const TILE_CHROME_HEIGHT = 34;
const YOUTUBE_LIVE_SAMPLE_INTERVAL_MS = 2000;
const YOUTUBE_LIVE_SAMPLE_LIMIT = 6;

/**
 * How the label/offset bar is shown: under the video, floating over its top
 * edge on hover (top, so YouTube's own seek bar at the bottom stays usable),
 * or not at all.
 */
export type TileChrome = "bar" | "overlay" | "none";

type PlayerSlotProps = {
  slot: Slot;
  chrome: TileChrome;
  isEditing: boolean;
  /** Flush tiles: no rounded corners / borders. */
  compact?: boolean;
  style?: CSSProperties;
  /** Edit mode's drag surface over the video area. */
  frame?: ReactNode;
  /** Twitch live tiles: the channel's colour, shared with its chat. */
  chatChannel?: ChatChannel;
};

export function PlayerSlot({ slot, chrome, isEditing, compact, style, frame, chatChannel }: PlayerSlotProps) {
  const [adjustOpen, setAdjustOpen] = useState(false);
  // The overlay chip is only on screen while paused, so everything in it shows.
  const pinned = adjustOpen || chrome === "overlay";
  const reveal = pinned ? "flex" : "hidden group-hover:flex group-focus-within:flex";
  // Overlay chip: visible while paused (when offsets get lined up), gone while
  // playing so the videos read as one bezel-less wall. A tile Twitch refused to
  // start keeps it, to say why; it goes once the tile plays.
  const isPlaying = useSessionStore((state) => state.isPlaying);
  const chipVisible = !isPlaying || adjustOpen || Boolean(slot.isTwitchPlayRefused);
  const hostRef = useRef<HTMLDivElement>(null);
  const primingRef = useRef(true);
  const setSlotStatus = useSessionStore((state) => state.setSlotStatus);
  const setLabel = useSessionStore((state) => state.setLabel);
  const nudgeOffset = useSessionStore((state) => state.nudgeOffset);
  const setOffset = useSessionStore((state) => state.setOffset);
  const removeSlot = useSessionStore((state) => state.removeSlot);
  const retrySlot = useSessionStore((state) => state.retrySlot);
  const canSeek = slotCanSeek(slot);
  const twitchKind = slot.provider === "twitch" ? slot.kind : undefined;
  const isInFeed = useChatStore(
    (state) => !chatChannel || !state.hiddenLogins.includes(chatChannel.login),
  );
  const toggleInFeed = useChatStore((state) => state.toggleInFeed);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    primingRef.current = true;
    let destroyNative: (() => void) | undefined;

    const currentSlot = () =>
      useSessionStore.getState().slots.find((item) => item.id === slot.id);
    const startPosition = () => {
      const { masterTime } = useSessionStore.getState();
      const item = currentSlot();
      if (!item || item.kind === "live") return undefined;
      return Math.max(0, masterTime + item.offset);
    };

    if (slot.provider === "youtube") {
      const mount = document.createElement("div");
      mount.id = `yt-player-${slot.id}`;
      mount.style.width = "100%";
      mount.style.height = "100%";
      host.appendChild(mount);

      let ytPlayer: YTPlayer | undefined;
      let hasTriedLoading = false;
      let liveProbe: number | undefined;

      const stopLiveProbe = () => {
        window.clearInterval(liveProbe);
        liveProbe = undefined;
      };

      const markReady = (target: YTPlayer, samples?: number[]) => {
        const item = currentSlot();
        if (!item || item.status === "error") return;
        if (item.kind === "live") {
          setSlotStatus(slot.id, "ready");
          return;
        }
        let duration = 0;
        try {
          duration = target.getDuration();
        } catch {
          duration = 0;
        }
        samples?.push(duration);
        if (isYouTubeLive(readYouTubeLiveFlag(target), samples)) {
          useSessionStore.getState().setYouTubeLive(slot.id);
          stopLiveProbe();
          return;
        }
        setSlotStatus(slot.id, "ready", {
          duration: Number.isFinite(duration) && duration > 0 ? duration : undefined,
        });
      };

      const startLiveProbe = (target: YTPlayer) => {
        const item = currentSlot();
        if (liveProbe !== undefined || item?.kind !== "vod" || item.status !== "ready") return;
        const samples: number[] = [];
        liveProbe = window.setInterval(() => {
          markReady(target, samples);
          if (samples.length >= YOUTUBE_LIVE_SAMPLE_LIMIT) stopLiveProbe();
        }, YOUTUBE_LIVE_SAMPLE_INTERVAL_MS);
      };

      void loadYouTubeAPI()
        .then(() => {
          if (cancelled) return;
          // Start where the master timeline currently is, otherwise the offset
          // capture loop mistakes the initial position for a user seek.
          ytPlayer = createYouTubePlayer(
            mount,
            slot.mediaId,
            {
              onReady: (event) => {
                if (cancelled) {
                  event.target.destroy();
                  return;
                }
                enableIframeAutoplay(event.target);
                const adapted = wrapYouTubePlayer(event.target);
                registerPlayer(slot.id, adapted);
                holdPlayersPaused(1800);
                markReady(event.target);
                try {
                  event.target.setPlaybackQuality("medium");
                } catch {
                  // Quality hints are best-effort.
                }
                try {
                  event.target.loadVideoById({
                    videoId: slot.mediaId,
                    startSeconds: startPosition(),
                    suggestedQuality: "medium",
                  });
                } catch {
                  // Constructor autoplay already requested the stream.
                }
                startLiveProbe(event.target);
              },
              onError: (event) => {
                if (cancelled) return;
                stopLiveProbe();
                primingRef.current = false;
                setSlotStatus(slot.id, "error", {
                  errorMessage: youtubeErrorMessage(event.data),
                });
              },
              onStateChange: (event) => {
                if (cancelled) return;
                const playing = event.data === YT_STATE.PLAYING;
                const paused = event.data === YT_STATE.PAUSED;
                const buffering = event.data === YT_STATE.BUFFERING;
                markReady(event.target);
                if (playing) startLiveProbe(event.target);

                if (playing && (primingRef.current || shouldForcePause())) {
                  try {
                    event.target.pauseVideo();
                  } catch {
                    // Pause can fail while the player is still attaching.
                  }
                }

                if (primingRef.current && paused) {
                  primingRef.current = false;
                }

                // Without autoplay permission the loaded video falls back to
                // "unstarted" and stays black until clicked. Cueing it shows
                // its thumbnail instead, and Play all starts it as usual.
                if (buffering) hasTriedLoading = true;
                if (
                  primingRef.current &&
                  hasTriedLoading &&
                  event.data === YT_STATE.UNSTARTED
                ) {
                  primingRef.current = false;
                  try {
                    event.target.cueVideoById({
                      videoId: slot.mediaId,
                      startSeconds: startPosition(),
                    });
                  } catch {
                    // The player keeps its black frame; a click still starts it.
                  }
                }
              },
              onAutoplayBlocked: (event) => {
                if (cancelled) return;
                markReady(event.target);
              },
            },
            startPosition(),
          );
        })
        .catch(() => {
          if (!cancelled) {
            setSlotStatus(slot.id, "error", {
              errorMessage: "Couldn't load the YouTube player.",
            });
          }
        });

      destroyNative = () => {
        stopLiveProbe();
        try {
          ytPlayer?.destroy();
        } catch {
          // Already destroyed.
        }
      };
    } else if (twitchKind) {
      const mount = document.createElement("div");
      mount.id = `tw-player-${slot.id}`;
      mount.style.width = "100%";
      mount.style.height = "100%";
      host.appendChild(mount);

      let twPlayer: TwitchPlayer | undefined;

      void loadTwitchAPI()
        .then(() => {
          if (cancelled) return;
          // Start where the master timeline currently is, otherwise the offset
          // capture loop mistakes the initial position for a user seek.
          const offset = startPosition() ?? 0;
          twPlayer = createTwitchPlayer(mount.id, {
            kind: twitchKind,
            mediaId: slot.mediaId,
            startSeconds: offset,
          });

          const adapted = wrapTwitchPlayer(twPlayer, twitchKind, {
            onPlayRefused: () => {
              if (cancelled) return;
              // A blocked startup may never emit the PAUSE that ends priming.
              primingRef.current = false;
              useSessionStore.getState().setTwitchPlayRefused(slot.id, true);
            },
          });
          destroyNative = adapted.destroy;
          registerPlayer(slot.id, adapted);
          holdPlayersPaused(2200);

          const onReady = () => {
            if (cancelled) return;
            if (twitchKind === "vod") {
              try {
                const duration = twPlayer?.getDuration() ?? 0;
                setSlotStatus(slot.id, "ready", {
                  duration: duration > 0 ? duration : undefined,
                });
              } catch {
                setSlotStatus(slot.id, "ready");
              }
            } else {
              setSlotStatus(slot.id, "ready");
            }
            if (shouldForcePause() || primingRef.current) {
              try {
                twPlayer?.pause();
              } catch {
                // Ignore.
              }
            }
          };

          const onPlaying = () => {
            if (cancelled) return;
            useSessionStore.getState().setTwitchPlayRefused(slot.id, false);
            if (primingRef.current || shouldForcePause()) {
              try {
                twPlayer?.pause();
              } catch {
                // Ignore.
              }
            }
            if (twitchKind === "vod") {
              try {
                const duration = twPlayer?.getDuration() ?? 0;
                if (duration > 0) {
                  setSlotStatus(slot.id, "ready", { duration });
                }
              } catch {
                // Ignore.
              }
            }
          };

          const onPause = () => {
            if (cancelled) return;
            primingRef.current = false;
            if (twitchKind === "vod") {
              try {
                const duration = twPlayer?.getDuration() ?? 0;
                if (duration > 0) {
                  setSlotStatus(slot.id, "ready", { duration });
                } else {
                  setSlotStatus(slot.id, "ready");
                }
              } catch {
                setSlotStatus(slot.id, "ready");
              }
            }
          };

          const onOffline = () => {
            if (cancelled || twitchKind !== "live") return;
            setSlotStatus(slot.id, "error", {
              errorMessage: "Channel is offline or can't be played.",
            });
          };

          if (window.Twitch?.Player) {
            twPlayer.addEventListener(window.Twitch.Player.READY, onReady);
            twPlayer.addEventListener(window.Twitch.Player.PLAYING, onPlaying);
            twPlayer.addEventListener(window.Twitch.Player.PAUSE, onPause);
            twPlayer.addEventListener(window.Twitch.Player.ONLINE, onReady);
            twPlayer.addEventListener(window.Twitch.Player.OFFLINE, onOffline);
          }

          // Fallback ready mark if events are slow.
          window.setTimeout(() => {
            if (!cancelled && currentSlot()?.status === "loading") {
              setSlotStatus(slot.id, "ready");
            }
          }, 2500);
        })
        .catch(() => {
          if (!cancelled) {
            setSlotStatus(slot.id, "error", {
              errorMessage: "Couldn't load the Twitch player.",
            });
          }
        });
    }

    return () => {
      cancelled = true;
      unregisterPlayer(slot.id);
      destroyNative?.();
      host.replaceChildren();
    };
  }, [slot.id, slot.provider, twitchKind, slot.mediaId, slot.nonce, setSlotStatus]);

  const badge =
    slot.provider === "twitch"
      ? slot.kind === "live"
        ? "TW LIVE"
        : "TW VOD"
      : "YT";

  function nudge(amount: number) {
    nudgeOffset(slot.id, amount);
    seekSlotToMaster(slot.id);
  }

  const nudgeButton =
    "inline-flex min-h-6 min-w-6 shrink-0 items-center justify-center rounded bg-zinc-800 px-1.5 font-mono text-[11px] text-zinc-300 hover:bg-zinc-700 hover:text-white";
  const border = isEditing
    ? "border border-rose-500/60 rounded-lg"
    : compact
      ? ""
      : "rounded-lg border border-zinc-800";

  return (
    <article
      className={`group player-tile @container relative flex min-h-0 min-w-0 flex-col overflow-hidden bg-zinc-900 ${border}`}
      style={style}
      data-tile-id={slot.id}
    >
      <div className="relative min-h-0 flex-1 bg-black">
        <div ref={hostRef} className="yt-host absolute inset-0" />
        {frame}
        {slot.status === "loading" ? (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/70 text-sm text-zinc-400">
            Loading…
          </div>
        ) : null}
        {slot.status === "error" ? (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black/85 p-4 text-center text-sm text-rose-300">
            <p>{slot.errorMessage ?? "Couldn't load the video."}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => retrySlot(slot.id)}
                className="rounded bg-zinc-800 px-2.5 py-1 text-xs text-zinc-100 hover:bg-zinc-700"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={() => removeSlot(slot.id)}
                className="rounded px-2.5 py-1 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-rose-300"
              >
                Remove
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {chrome === "bar" || (chrome === "overlay" && !isEditing) ? (
        <div
          className={
            chrome === "overlay"
              ? // Compact chip in the top-left corner, so YouTube's own mute /
                // captions / settings buttons in the top-right stay reachable.
                `absolute left-2 top-2 z-20 flex max-w-[calc(100%-1rem)] items-center gap-1.5 overflow-hidden rounded-md bg-black/75 px-1.5 py-1 backdrop-blur-sm focus-within:pointer-events-auto focus-within:opacity-100 ${
                  chipVisible
                    ? "opacity-100 motion-safe:transition-opacity motion-safe:duration-200"
                    : "pointer-events-none opacity-0 transition-none"
                }`
              : "flex shrink-0 items-center gap-1.5 overflow-hidden border-t border-zinc-800 px-1.5"
          }
          style={chrome === "overlay" ? undefined : { height: TILE_CHROME_HEIGHT }}
        >
          {chatChannel ? (
            <span title="Twitch live" className="@max-[240px]:hidden inline-flex shrink-0">
              <ChannelChip channel={chatChannel} className="size-5" iconClassName="size-3" />
            </span>
          ) : slot.provider === "twitch" && slot.kind === "live" ? (
            <span className="@max-[240px]:hidden shrink-0 rounded bg-zinc-800 px-1 py-0.5 text-[10px] font-medium text-zinc-400">
              {badge}
            </span>
          ) : slot.provider === "youtube" ? (
            <span title="YouTube" className="@max-[240px]:hidden inline-flex shrink-0">
              <YouTubeIcon className="size-5" />
            </span>
          ) : null}
          <input
            value={slot.label}
            onChange={(event) => setLabel(slot.id, event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === "Escape") {
                event.currentTarget.blur();
              }
            }}
            aria-label="Video label"
            maxLength={40}
            className={`@max-[240px]:hidden ${chrome === "overlay" ? "w-24" : "w-0 min-w-12 flex-1"} rounded border border-transparent bg-transparent px-1 py-0.5 text-sm text-zinc-100 outline-none hover:border-zinc-700 focus:border-rose-500 focus:bg-zinc-950`}
          />
          {canSeek ? (
            <div className="flex shrink-0 items-center gap-1">
              <span className={`${reveal} items-center gap-1`}>
                <button type="button" className={`${nudgeButton} @max-[420px]:hidden`} onClick={() => nudge(-5)} title="Back 5s" aria-label="Back 5 seconds">−5</button>
                <button type="button" className={`${nudgeButton} @max-[300px]:hidden`} onClick={() => nudge(-1)} title="Back 1s" aria-label="Back 1 second">−1</button>
                <button type="button" className={nudgeButton} onClick={() => nudge(-0.1)} title="Back 0.1s" aria-label="Back 0.1 seconds">−0.1</button>
              </span>
              <OffsetField
                offset={slot.offset}
                onCommit={(seconds) => {
                  setOffset(slot.id, seconds);
                  seekSlotToMaster(slot.id);
                }}
                onEditingChange={setAdjustOpen}
              />
              <span className={`${reveal} items-center gap-1`}>
                <button type="button" className={nudgeButton} onClick={() => nudge(0.1)} title="Forward 0.1s" aria-label="Forward 0.1 seconds">+0.1</button>
                <button type="button" className={`${nudgeButton} @max-[300px]:hidden`} onClick={() => nudge(1)} title="Forward 1s" aria-label="Forward 1 second">+1</button>
                <button type="button" className={`${nudgeButton} @max-[420px]:hidden`} onClick={() => nudge(5)} title="Forward 5s" aria-label="Forward 5 seconds">+5</button>
              </span>
            </div>
          ) : null}
          {slot.isTwitchPlayRefused ? (
            <span role="status" className="shrink-0 text-[11px] text-rose-300">
              Press ▶ to play
            </span>
          ) : null}
          {chatChannel ? (
            <button
              type="button"
              role="switch"
              aria-checked={isInFeed}
              onClick={() => toggleInFeed(chatChannel.login)}
              title={isInFeed ? "Shown in All chat · click to leave out" : "Left out of All chat · click to show"}
              className="inline-flex shrink-0 items-center gap-1 rounded px-1 py-0.5 text-[11px] text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
            >
              Chat
              <span
                aria-hidden
                className={`relative h-3 w-5 rounded-full transition-colors ${isInFeed ? "" : "bg-zinc-700"}`}
                style={isInFeed ? { backgroundColor: chatChannel.color } : undefined}
              >
                <span
                  className={`absolute top-0.5 size-2 rounded-full bg-zinc-950 transition-[left] ${isInFeed ? "left-2.5" : "left-0.5"}`}
                />
              </span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => removeSlot(slot.id)}
            aria-label="Remove video"
            title="Remove"
            className={`ml-1 ${pinned ? "inline-flex" : "hidden group-hover:inline-flex group-focus-within:inline-flex"} min-h-6 min-w-6 shrink-0 items-center justify-center rounded text-sm leading-none text-zinc-400 hover:bg-zinc-800 hover:text-rose-300`}
          >
            ×
          </button>
        </div>
      ) : null}
    </article>
  );
}
