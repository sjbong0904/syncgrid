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
const TWITCH_PAGE = /^https:\/\/(www\.)?twitch\.tv\/(videos\/\d+|[a-z0-9_]{3,25}(\/?$|\/?\?))/i;

/** Rough check for the popup; the viewer does the real parsing. */
export function isVideoPage(url) {
  return typeof url === "string" && (YOUTUBE_PAGE.test(url) || TWITCH_PAGE.test(url));
}
