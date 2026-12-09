import { parseTimestampParam } from "@/lib/time";
import type { ParsedMediaInput } from "@/lib/media";

export type TwitchPlayer = {
  play: () => void;
  pause: () => void;
  seek: (timestamp: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  setMuted: (muted: boolean) => void;
  getMuted: () => boolean;
  setVolume: (volume: number) => void;
  isPaused: () => boolean;
  addEventListener: (event: string, callback: () => void) => void;
  removeEventListener: (event: string, callback: () => void) => void;
};

type TwitchPlayerOptions = {
  width?: string | number;
  height?: string | number;
  channel?: string;
  video?: string;
  parent?: string[];
  autoplay?: boolean;
  muted?: boolean;
  time?: string;
};

declare global {
  interface Window {
    Twitch?: {
      Player: {
        new (elementId: string, options: TwitchPlayerOptions): TwitchPlayer;
        READY: string;
        PLAY: string;
        PLAYING: string;
        PAUSE: string;
        ENDED: string;
        ONLINE: string;
        OFFLINE: string;
        PLAYBACK_BLOCKED: string;
        SEEK: string;
      };
    };
  }
}

const RESERVED = new Set([
  "videos",
  "directory",
  "downloads",
  "jobs",
  "settings",
  "subscriptions",
  "inventory",
  "wallet",
  "p",
  "popout",
  "embed",
  "login",
  "signup",
  "search",
  "turbo",
]);

function formatTwitchTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}h${m}m${s}s`;
}

export function parseTwitchInput(input: string): ParsedMediaInput | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  try {
    const normalized = trimmed.startsWith("http")
      ? trimmed
      : `https://${trimmed}`;
    const url = new URL(normalized);
    const host = url.hostname.replace(/^www\./, "");

    if (host !== "twitch.tv" && host !== "m.twitch.tv") return null;

    const parts = url.pathname.split("/").filter(Boolean);
    if (parts.length === 0) return null;

    const t =
      url.searchParams.get("t") ??
      url.searchParams.get("time") ??
      undefined;
    const offset = parseTimestampParam(t ?? null);

    if (parts[0] === "videos" && parts[1]) {
      const id = parts[1].replace(/^v/i, "");
      if (!/^\d+$/.test(id)) return null;
      return {
        provider: "twitch",
        kind: "vod",
        mediaId: id,
        offset,
        sourceKey: `twitch:vod:${id}`,
      };
    }

    // /channel/videos/ID
    if (parts[1] === "videos" && parts[2]) {
      const id = parts[2].replace(/^v/i, "");
      if (!/^\d+$/.test(id)) return null;
      return {
        provider: "twitch",
        kind: "vod",
        mediaId: id,
        offset,
        sourceKey: `twitch:vod:${id}`,
      };
    }

    const channel = parts[0].toLowerCase();
    if (RESERVED.has(channel) || !/^[a-z0-9_]{3,25}$/i.test(channel)) {
      return null;
    }

    return {
      provider: "twitch",
      kind: "live",
      mediaId: channel,
      offset: 0,
      sourceKey: `twitch:live:${channel}`,
    };
  } catch {
    return null;
  }
}

let apiPromise: Promise<void> | null = null;

export function loadTwitchAPI(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Twitch API is browser-only"));
  }
  if (window.Twitch?.Player) return Promise.resolve();
  if (apiPromise) return apiPromise;

  apiPromise = new Promise((resolve, reject) => {
    const existing = document.getElementById("twitch-embed-api");
    if (existing) {
      const poll = window.setInterval(() => {
        if (window.Twitch?.Player) {
          window.clearInterval(poll);
          resolve();
        }
      }, 50);
      window.setTimeout(() => {
        window.clearInterval(poll);
        if (!window.Twitch?.Player) {
          apiPromise = null;
          reject(new Error("Twitch API script timed out"));
        }
      }, 10000);
      return;
    }

    const tag = document.createElement("script");
    tag.id = "twitch-embed-api";
    tag.src = "https://player.twitch.tv/js/embed/v1.js";
    tag.async = true;
    tag.onload = () => resolve();
    tag.onerror = () => {
      apiPromise = null;
      reject(new Error("Twitch API script failed to load"));
    };
    document.head.appendChild(tag);
  });

  return apiPromise;
}

export function getTwitchParents(): string[] {
  if (typeof window === "undefined") return ["localhost"];
  const host = window.location.hostname || "localhost";
  const parents = new Set([host]);
  if (host === "127.0.0.1") parents.add("localhost");
  if (host === "localhost") parents.add("127.0.0.1");
  return [...parents];
}

export function createTwitchPlayer(
  elementId: string,
  input: { kind: "vod" | "live"; mediaId: string; startSeconds?: number },
): TwitchPlayer {
  if (!window.Twitch?.Player) {
    throw new Error("Twitch API is not ready");
  }

  const options: TwitchPlayerOptions = {
    width: "100%",
    height: "100%",
    parent: getTwitchParents(),
    autoplay: true,
    muted: true,
  };

  if (input.kind === "live") {
    options.channel = input.mediaId;
  } else {
    options.video = `v${input.mediaId}`;
    if (input.startSeconds && input.startSeconds > 0) {
      options.time = formatTwitchTime(input.startSeconds);
    }
  }

  return new window.Twitch.Player(elementId, options);
}

/**
 * Twitch ignores play() while anything is drawn over its player, and it
 * learns that the cover is gone only a moment later: a player that was under
 * the paused tile chip can start, then pause itself up to a second or more
 * after the chip went away. So for a while after play() the player is checked
 * and started again whenever it is found paused.
 */
const PLAY_WATCH_MS = 5000;
const PLAY_CHECK_MS = 250;

export function wrapTwitchPlayer(
  player: TwitchPlayer,
  kind: "vod" | "live",
  { onPlayRefused }: { onPlayRefused?: () => void } = {},
): import("@/lib/media").MediaPlayer {
  let watchTimer: number | undefined;
  const cancelRetries = () => {
    window.clearInterval(watchTimer);
    watchTimer = undefined;
  };
  return {
    provider: "twitch",
    canSeek: kind === "vod",
    play: () => {
      player.play();
      // Drift retries must leave the original deadline in place.
      if (watchTimer !== undefined) return;
      const watchUntil = Date.now() + PLAY_WATCH_MS;
      watchTimer = window.setInterval(() => {
        const hasWatchEnded = Date.now() >= watchUntil;
        if (hasWatchEnded) cancelRetries();
        try {
          if (!player.isPaused()) return;
          if (!hasWatchEnded) player.play();
        } catch {
          // An unreadable player state cannot confirm a refusal.
          return;
        }
        if (hasWatchEnded) onPlayRefused?.();
      }, PLAY_CHECK_MS);
    },
    pause: () => {
      cancelRetries();
      player.pause();
    },
    seekTo: (seconds) => {
      if (kind !== "vod") return;
      try {
        player.seek(Math.max(0, seconds));
      } catch {
        // Live or not ready.
      }
    },
    getCurrentTime: () => {
      if (kind !== "vod") return 0;
      try {
        return player.getCurrentTime();
      } catch {
        return 0;
      }
    },
    getDuration: () => {
      if (kind !== "vod") return 0;
      try {
        return player.getDuration();
      } catch {
        return 0;
      }
    },
    mute: () => player.setMuted(true),
    unMute: () => player.setMuted(false),
    setPlaybackRate: () => {
      // Twitch embed does not expose playback rate.
    },
    isPaused: () => {
      try {
        return player.isPaused();
      } catch {
        return true;
      }
    },
    destroy: () => {
      cancelRetries();
      // Twitch Player has no destroy(); clear DOM externally.
    },
  };
}
