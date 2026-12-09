/** Where new viewer tabs open. */
export const VIEWER_URL = "https://syncgrid.sinizlab.com/watch";

/**
 * Viewer tabs that can receive videos. localhost (any port) lets the
 * extension talk to `npm run dev`; open the local viewer first, since new
 * tabs always go to VIEWER_URL.
 */
export const VIEWER_TAB_PATTERNS = [
  "https://syncgrid.sinizlab.com/watch*",
  "http://localhost:*/watch*",
];

/** Link targets the context menu offers to add. */
export const VIDEO_LINK_PATTERNS = [
  "*://www.youtube.com/watch*",
  "*://m.youtube.com/watch*",
  "*://www.youtube.com/shorts/*",
  "*://www.youtube.com/live/*",
  "*://youtu.be/*",
  "*://www.twitch.tv/videos/*",
];

/** Pages whose own URL is a video SyncGrid can play. */
export const VIDEO_PAGE_PATTERNS = [
  "*://www.youtube.com/watch*",
  "*://www.youtube.com/shorts/*",
  "*://www.youtube.com/live/*",
  "*://www.twitch.tv/*",
];

const YOUTUBE_PAGE = /^https:\/\/(www\.|m\.)?youtube\.com\/(watch\?|shorts\/|live\/)|^https:\/\/youtu\.be\/./;
const TWITCH_VIDEO_PAGE = /^https:\/\/(www\.)?twitch\.tv\/videos\/\d+/i;
const TWITCH_CHANNEL_PAGE = /^https:\/\/(www\.)?twitch\.tv\/([a-z0-9_]{3,25})\/?(?:[?#]|$)/i;
// Twitch pages that look like a channel but are not. Same list as RESERVED in
// src/lib/twitch.ts, so the popup offers only what the viewer accepts.
const TWITCH_RESERVED = new Set([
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

function isTwitchPage(url) {
  if (TWITCH_VIDEO_PAGE.test(url)) return true;
  const channel = url.match(TWITCH_CHANNEL_PAGE)?.[2];
  return Boolean(channel) && !TWITCH_RESERVED.has(channel.toLowerCase());
}

/** Rough check for the popup; the viewer does the real parsing. */
export function isVideoPage(url) {
  return typeof url === "string" && (YOUTUBE_PAGE.test(url) || isTwitchPage(url));
}

const YOUTUBE_ID = /(?:[?&]v=|youtu\.be\/|\/shorts\/|\/live\/)([\w-]{11})/;
const TWITCH_VOD_ID = /twitch\.tv\/(?:\w+\/)?videos\/(\d+)/;

/**
 * The viewer's sourceKey for a video page URL, so a page's tab title can be
 * matched to its tile later. Live channels are left out; their name is enough.
 */
export function sourceKeyOf(url) {
  if (typeof url !== "string") return null;
  const youtube = url.match(YOUTUBE_ID);
  if (youtube && /youtube\.com|youtu\.be/.test(url)) return `youtube:vod:${youtube[1]}`;
  const twitch = url.match(TWITCH_VOD_ID);
  if (twitch) return `twitch:vod:${twitch[1]}`;
  return null;
}

/** The page a tile's video comes from. */
export function sourceUrl(tile) {
  if (tile.provider === "youtube") return `https://www.youtube.com/watch?v=${tile.mediaId}`;
  if (tile.kind === "vod") return `https://www.twitch.tv/videos/${tile.mediaId}`;
  return `https://www.twitch.tv/${tile.mediaId}`;
}
