import { parseTimestampParam } from "@/lib/time";
import type { YTPlayer, YTPlayerOptions } from "@/types/youtube";

const VIDEO_ID_RE = /^[\w-]{11}$/;

export type ParsedYouTubeInput = {
  videoId: string;
  offset: number;
};

export function parseYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (VIDEO_ID_RE.test(trimmed)) return trimmed;

  try {
    const normalized = trimmed.startsWith("http")
      ? trimmed
      : `https://${trimmed}`;
    const url = new URL(normalized);
    const host = url.hostname.replace(/^www\./, "");

    if (host === "youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0];
      return id && VIDEO_ID_RE.test(id) ? id : null;
    }

    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "music.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      const v = url.searchParams.get("v");
      if (v && VIDEO_ID_RE.test(v)) return v;

      const parts = url.pathname.split("/").filter(Boolean);
      const kind = parts[0];
      if (
        kind &&
        ["embed", "live", "shorts", "v"].includes(kind) &&
        parts[1] &&
        VIDEO_ID_RE.test(parts[1])
      ) {
        return parts[1];
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function parseYouTubeInput(input: string): ParsedYouTubeInput | null {
  const trimmed = input.trim();
  const videoId = parseYouTubeVideoId(trimmed);
  if (!videoId) return null;

  let offset = 0;
  try {
    const normalized = trimmed.startsWith("http")
      ? trimmed
      : `https://${trimmed}`;
    const url = new URL(normalized);
    offset = parseTimestampParam(
      url.searchParams.get("t") ?? url.searchParams.get("start"),
    );
  } catch {
    offset = 0;
  }

  return { videoId, offset };
}

export function parseYouTubeInputs(raw: string): ParsedYouTubeInput[] {
  const tokens = raw.split(/[\s,]+/).filter(Boolean);
  const seen = new Set<string>();
  const results: ParsedYouTubeInput[] = [];

  for (const token of tokens) {
    const parsed = parseYouTubeInput(token);
    if (!parsed || seen.has(parsed.videoId)) continue;
    seen.add(parsed.videoId);
    results.push(parsed);
  }

  return results;
}

let apiPromise: Promise<void> | null = null;

export function loadYouTubeAPI(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("YouTube API is browser-only"));
  }
  if (window.YT?.Player) return Promise.resolve();
  if (apiPromise) return apiPromise;

  apiPromise = new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve();
    };

    const existing = document.getElementById("youtube-iframe-api");
    if (!existing) {
      const tag = document.createElement("script");
      tag.id = "youtube-iframe-api";
      tag.src = "https://www.youtube.com/iframe_api";
      tag.onerror = () => {
        apiPromise = null;
        reject(new Error("YouTube API script failed to load"));
      };
      document.head.appendChild(tag);
    } else if (window.YT?.Player) {
      resolve();
    }
  });

  return apiPromise;
}

export function createYouTubePlayer(
  element: HTMLElement,
  videoId: string,
  events: YTPlayerOptions["events"],
  startSeconds?: number,
): YTPlayer {
  if (!window.YT?.Player) {
    throw new Error("YouTube API is not ready");
  }

  return new window.YT.Player(element, {
    videoId,
    width: "100%",
    height: "100%",
    playerVars: {
      autoplay: 1,
      mute: 1,
      ...(startSeconds === undefined ? {} : { start: Math.max(0, Math.floor(startSeconds)) }),
      controls: 1,
      modestbranding: 1,
      rel: 0,
      playsinline: 1,
      fs: 1,
      origin: window.location.origin,
      enablejsapi: 1,
    },
    events,
  });
}

export function youtubeErrorMessage(code: number): string {
  switch (code) {
    case 2:
      return "Invalid video URL.";
    case 5:
      return "Player error.";
    case 100:
      return "Video not found.";
    case 101:
    case 150:
      return "This video can't be embedded.";
    default:
      return "Couldn't load the video.";
  }
}

export function enableIframeAutoplay(player: YTPlayer): void {
  try {
    const iframe = player.getIframe();
    iframe.setAttribute(
      "allow",
      "autoplay; fullscreen; encrypted-media; picture-in-picture",
    );
    iframe.setAttribute("allowfullscreen", "true");
  } catch {
    // Player may not have an iframe yet.
  }
}

export const YT_STATE = {
  UNSTARTED: -1,
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
  BUFFERING: 3,
  CUED: 5,
} as const;
