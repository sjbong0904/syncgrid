import {
  VIDEO_LINK_PATTERNS,
  VIDEO_PAGE_PATTERNS,
  VIEWER_TAB_PATTERNS,
  VIEWER_URL,
  sourceKeyOf,
} from "./config.js";
import {
  defaultThumbnail,
  describeTile,
  placeholderTitle,
  titleFromTab,
} from "./metadata.js";

// Session storage outlives the service worker but not the browser session.
// Videos waiting for a viewer tab that has not finished loading, by tab id.
const PENDING_KEY = "pendingByTab";
// Each viewer tab's count and tiles as the page last reported them, by tab id.
const VIEWERS_KEY = "viewersByTab";
// Tab titles of pages videos were added from, by sourceKey.
const TAB_TITLES_KEY = "tabTitles";
// Looked-up titles and channels, by sourceKey. Kept across sessions.
const DETAILS_KEY = "tileDetails";
const MAX_CACHED_DETAILS = 200;
const MENU_LINK = "add-link";
const MENU_PAGE = "add-page";
const BADGE_COLOR = "#e11d48";
const SITE_SCRIPT = "content-site.js";
const TOAST_SCRIPT = "content-toast.js";
// Sites whose tabs run TOAST_SCRIPT (see manifest content_scripts).
const TOAST_HOSTS = new Set(["www.youtube.com", "www.twitch.tv"]);

let storageQueue = Promise.resolve();

/** Runs read-modify-write steps on one storage record at a time. */
function withStored(key, update, area = chrome.storage.session) {
  const run = storageQueue.then(async () => {
    const stored = await area.get(key);
    const record = stored[key] ?? {};
    const result = update(record);
    await area.set({ [key]: record });
    return result;
  });
  storageQueue = run.catch(() => {});
  return run;
}

function queueForTab(tabId, urls) {
  return withStored(PENDING_KEY, (pending) => {
    pending[tabId] = [...(pending[tabId] ?? []), ...urls];
  });
}

function takeForTab(tabId) {
  return withStored(PENDING_KEY, (pending) => {
    const urls = pending[tabId] ?? [];
    delete pending[tabId];
    return urls;
  });
}

function saveViewer(tabId, { count, tiles }) {
  return withStored(VIEWERS_KEY, (byTab) => {
    // Older viewer pages report only a count.
    byTab[tabId] = { count, tiles: Array.isArray(tiles) ? tiles : null };
  });
}

function forgetViewer(tabId) {
  return withStored(VIEWERS_KEY, (byTab) => {
    delete byTab[tabId];
  });
}

/** Remembers the title of the page a video was added from, as a fallback. */
function rememberTabTitle(urls, sourceTab) {
  const key = sourceTab?.title && urls.includes(sourceTab.url) ? sourceKeyOf(sourceTab.url) : null;
  if (!key) return Promise.resolve();
  return withStored(TAB_TITLES_KEY, (titles) => {
    titles[key] = sourceTab.title;
  });
}

function cacheDetails(found) {
  if (Object.keys(found).length === 0) return Promise.resolve();
  return withStored(
    DETAILS_KEY,
    (cache) => {
      Object.assign(cache, found);
      const keys = Object.keys(cache);
      for (const key of keys.slice(0, Math.max(0, keys.length - MAX_CACHED_DETAILS))) {
        delete cache[key];
      }
    },
    chrome.storage.local,
  );
}

async function findViewerTab() {
  const tabs = await chrome.tabs.query({ url: VIEWER_TAB_PATTERNS });
  tabs.sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0));
  return tabs[0] ?? null;
}

/**
 * Puts the relay script back into a viewer tab that outlived an extension
 * update or reload. Once in, it pings the page, hears "ready" and collects
 * the tab's queue, so nothing has to reload and playback carries on.
 */
async function reconnectViewer(tabId) {
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: [SITE_SCRIPT] });
  } catch (error) {
    console.warn(`SyncGrid: could not reconnect viewer tab ${tabId}`, error);
  }
}

async function setBadge(count) {
  await chrome.action.setBadgeBackgroundColor({ color: BADGE_COLOR });
  await chrome.action.setBadgeText({ text: count > 0 ? String(count) : "" });
}

/** What the most recently used viewer tab last reported, or null. */
async function readViewer() {
  const tab = await findViewerTab();
  if (!tab) return null;
  const { [VIEWERS_KEY]: byTab = {} } = await chrome.storage.session.get(VIEWERS_KEY);
  return byTab[tab.id] ?? { count: 0, tiles: null };
}

/** The badge follows the most recently used viewer tab. */
async function refreshBadge() {
  const viewer = await readViewer();
  await setBadge(viewer?.count ?? 0);
}

/**
 * Adds videos to the most recently used viewer tab, opening one in the
 * background when there is none. The user's own tab keeps focus.
 */
async function addVideos(urls, sourceTab) {
  await rememberTabTitle(urls, sourceTab);
  const existing = await findViewerTab();
  if (!existing) {
    const created = await chrome.tabs.create({
      url: VIEWER_URL,
      active: false,
      ...(sourceTab ? { windowId: sourceTab.windowId, index: sourceTab.index + 1 } : {}),
    });
    await queueForTab(created.id, urls);
    return { status: "opening" };
  }

  try {
    const result = await chrome.tabs.sendMessage(existing.id, { type: "add", urls });
    if (result?.error) throw new Error(result.error);
    // The viewer reports its new count separately, which updates the badge.
    return { status: "added", ...result };
  } catch {
    // Nothing answered: either the viewer is still loading and will collect
    // the queue once ready, or it loaded before an extension update and lost
    // its relay script.
    await queueForTab(existing.id, urls);
    if (existing.status === "complete") await reconnectViewer(existing.id);
    return { status: "queued" };
  }
}

async function goToViewer() {
  const tab = await findViewerTab();
  if (!tab) {
    await chrome.tabs.create({ url: VIEWER_URL, active: true });
    return;
  }
  await chrome.tabs.update(tab.id, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
}

async function getViewerState() {
  const viewer = await readViewer();
  if (!viewer) return { hasViewer: false, count: 0, tiles: null };
  return { hasViewer: true, ...viewer };
}

/**
 * Title, channel and thumbnail for each tile, keyed by sourceKey. Looks up
 * only what is not cached unless `lookUp` is false, in which case unknown
 * tiles get their fallback and `isKnown: false` so the popup can ask again.
 */
async function getTileDetails(tiles, { lookUp }) {
  const [{ [DETAILS_KEY]: cache = {} }, { [TAB_TITLES_KEY]: tabTitles = {} }] = await Promise.all([
    chrome.storage.local.get(DETAILS_KEY),
    chrome.storage.session.get(TAB_TITLES_KEY),
  ]);
  const found = {};
  if (lookUp) {
    const missing = tiles.filter((tile) => !cache[tile.sourceKey]);
    const looked = await Promise.all(missing.map((tile) => describeTile(tile)));
    missing.forEach((tile, index) => {
      if (looked[index]) found[tile.sourceKey] = looked[index];
    });
    await cacheDetails(found);
  }

  const details = {};
  for (const tile of tiles) {
    const known = cache[tile.sourceKey] ?? found[tile.sourceKey];
    const fallback = titleFromTab(tabTitles[tile.sourceKey]) ?? {
      title: placeholderTitle(tile),
      channel: "",
    };
    const shown = known ?? fallback;
    details[tile.sourceKey] = {
      title: shown.title,
      channel: shown.channel,
      thumbnail: known?.thumbnail ?? defaultThumbnail(tile),
      isKnown: Boolean(known),
    };
  }
  return details;
}

async function removeTile(tileId) {
  const tab = await findViewerTab();
  if (!tab) return { error: "No viewer is open" };
  return chrome.tabs.sendMessage(tab.id, { type: "remove", tileId });
}

/**
 * Shows the result on the page the video came from. A YouTube or Twitch tab
 * opened before the extension was installed or updated has no toast script
 * yet, so it gets one first.
 */
async function notifyTab(tab, result) {
  if (!tab?.id || !tab.url || !TOAST_HOSTS.has(new URL(tab.url).hostname)) return;
  const message = { type: "toast", result };
  try {
    await chrome.tabs.sendMessage(tab.id, message);
  } catch {
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: [TOAST_SCRIPT] });
      await chrome.tabs.sendMessage(tab.id, message);
    } catch (error) {
      console.warn(`SyncGrid: could not show the result in tab ${tab.id}`, error);
    }
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  // Menus can outlive an update; creating an existing id again fails.
  await chrome.contextMenus.removeAll();
  chrome.contextMenus.create({
    id: MENU_LINK,
    title: "Add link to SyncGrid",
    contexts: ["link"],
    targetUrlPatterns: VIDEO_LINK_PATTERNS,
  });
  chrome.contextMenus.create({
    id: MENU_PAGE,
    title: "Add this video to SyncGrid",
    contexts: ["page", "video"],
    documentUrlPatterns: VIDEO_PAGE_PATTERNS,
  });

  // Viewer tabs left open across the update lost their relay script.
  const viewers = await chrome.tabs.query({ url: VIEWER_TAB_PATTERNS, status: "complete" });
  await Promise.all(viewers.map((tab) => reconnectViewer(tab.id)));
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const url = info.menuItemId === MENU_LINK ? info.linkUrl : (tab?.url ?? info.pageUrl);
  if (!url) return;
  await notifyTab(tab, await addVideos([url], tab));
});

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== "add-current" || !tab?.url) return;
  await notifyTab(tab, await addVideos([tab.url], tab));
});

chrome.tabs.onRemoved.addListener((tabId) => {
  void takeForTab(tabId);
  void forgetViewer(tabId).then(refreshBadge);
});

// Switching between viewer tabs changes which one the badge follows.
chrome.tabs.onActivated.addListener(() => {
  void refreshBadge();
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const handle = async () => {
    switch (message?.type) {
      case "add": {
        const sourceTab =
          sender.tab ?? (message.sourceTabId ? await chrome.tabs.get(message.sourceTabId) : null);
        return addVideos(message.urls, sourceTab);
      }
      case "go":
        await goToViewer();
        return { ok: true };
      case "state":
        return getViewerState();
      case "details":
        return getTileDetails(message.tiles, { lookUp: message.lookUp === true });
      case "remove":
        return removeTile(message.tileId);
      case "viewer-ready":
        if (!sender.tab) return { urls: [] };
        await saveViewer(sender.tab.id, message);
        await refreshBadge();
        return { urls: await takeForTab(sender.tab.id) };
      case "count":
        if (sender.tab) await saveViewer(sender.tab.id, message);
        await refreshBadge();
        return { ok: true };
      default:
        return null;
    }
  };
  handle().then(sendResponse, (error) => sendResponse({ error: String(error) }));
  return true;
});
