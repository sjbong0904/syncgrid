// Title, channel and thumbnail for the popup's tile list, from public pages
// that need no API key: YouTube's oEmbed endpoint and the Open Graph tags
// Twitch serves in its page HTML.

const FETCH_TIMEOUT_MS = 8000;
// Twitch ends titles with " - Twitch" for browsers and " on Twitch" for others.
const TWITCH_SUFFIX = /(?: on| -) Twitch$/;

async function fetchPublic(url) {
  const response = await fetch(url, {
    credentials: "omit",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response;
}

function decodeEntities(text) {
  return text
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** Reads one Open Graph tag; Twitch writes attributes in either order and quote style. */
export function readOpenGraph(html, property) {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const name = tag.match(/\bproperty=(["'])(.*?)\1/i)?.[2];
    if (name !== `og:${property}`) continue;
    const content = tag.match(/\bcontent=(["'])(.*?)\1/i)?.[2];
    return content === undefined ? null : decodeEntities(content);
  }
  return null;
}

/**
 * Splits a Twitch video title, "Title - Channel - Twitch", into its parts.
 * Returns null for the bare "Twitch" Twitch shows for missing or locked videos.
 */
export function parseTwitchVideoTitle(text) {
  if (!text || !TWITCH_SUFFIX.test(text)) return null;
  const body = text.replace(TWITCH_SUFFIX, "");
  const split = body.lastIndexOf(" - ");
  if (split <= 0) return null;
  return { title: body.slice(0, split), channel: body.slice(split + 3) };
}

/** The display name from a Twitch channel title, "Name - Twitch". */
export function parseTwitchChannelTitle(text) {
  if (!text || !TWITCH_SUFFIX.test(text)) return null;
  return text.replace(TWITCH_SUFFIX, "") || null;
}

async function describeYouTube(videoId) {
  const page = `https://www.youtube.com/watch?v=${videoId}`;
  const response = await fetchPublic(
    `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(page)}`,
  );
  const data = await response.json();
  return { title: data.title, channel: data.author_name };
}

async function describeTwitchVideo(videoId) {
  const html = await (await fetchPublic(`https://www.twitch.tv/videos/${videoId}`)).text();
  const parts = parseTwitchVideoTitle(readOpenGraph(html, "title"));
  if (!parts) return null;
  return { ...parts, thumbnail: readOpenGraph(html, "image") };
}

async function describeTwitchChannel(login) {
  const html = await (await fetchPublic(`https://www.twitch.tv/${login}`)).text();
  const name = parseTwitchChannelTitle(readOpenGraph(html, "title"));
  return name ? { title: name, channel: "Live on Twitch" } : null;
}

/** A picture that is always there, so the row has one before details load. */
export function defaultThumbnail(tile) {
  if (tile.provider === "youtube") return `https://i.ytimg.com/vi/${tile.mediaId}/mqdefault.jpg`;
  if (tile.kind === "live") {
    return `https://static-cdn.jtvnw.net/previews-ttv/live_user_${tile.mediaId.toLowerCase()}-320x180.jpg`;
  }
  return null;
}

/**
 * Looks up a tile's details. Returns null when the source has none to give
 * (a private, deleted or subscriber-only video, or a network failure).
 */
export async function describeTile(tile) {
  try {
    if (tile.provider === "youtube") return await describeYouTube(tile.mediaId);
    if (tile.kind === "vod") return await describeTwitchVideo(tile.mediaId);
    return await describeTwitchChannel(tile.mediaId);
  } catch (error) {
    console.warn(`SyncGrid: no details for ${tile.sourceKey}`, error);
    return null;
  }
}

/** Fallback title from the page's own tab title, without the site suffix. */
export function titleFromTab(tabTitle) {
  if (!tabTitle) return null;
  const twitch = parseTwitchVideoTitle(tabTitle);
  if (twitch) return twitch;
  const title = tabTitle.replace(/^\(\d+\)\s*/, "").replace(/ - YouTube$/, "").trim();
  return title && title !== "YouTube" && title !== "Twitch" ? { title, channel: "" } : null;
}

/** What the popup shows when nothing else is known. */
export function placeholderTitle(tile) {
  if (tile.provider === "youtube") return "YouTube video";
  if (tile.kind === "vod") return `Twitch VOD ${tile.mediaId}`;
  return tile.mediaId;
}
