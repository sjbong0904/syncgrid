import {
  VIDEO_LINK_PATTERNS,
  VIDEO_PAGE_PATTERNS,
  VIEWER_TAB_PATTERNS,
  VIEWER_URL,
} from "./config.js";

// Videos waiting for a viewer tab that has not finished loading, by tab id.
// Session storage outlives the service worker but not the browser session.
const PENDING_KEY = "pendingByTab";
const MENU_LINK = "add-link";
const MENU_PAGE = "add-page";
const BADGE_COLOR = "#e11d48";
const SITE_SCRIPT = "content-site.js";

let storageQueue = Promise.resolve();

/** Runs read-modify-write steps on session storage one at a time. */
function withPending(update) {
  const run = storageQueue.then(async () => {
    const stored = await chrome.storage.session.get(PENDING_KEY);
    const pending = stored[PENDING_KEY] ?? {};
    const result = update(pending);
    await chrome.storage.session.set({ [PENDING_KEY]: pending });
    return result;
  });
  storageQueue = run.catch(() => {});
  return run;
}

function queueForTab(tabId, urls) {
  return withPending((pending) => {
    pending[tabId] = [...(pending[tabId] ?? []), ...urls];
  });
}

function takeForTab(tabId) {
  return withPending((pending) => {
    const urls = pending[tabId] ?? [];
    delete pending[tabId];
    return urls;
  });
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

async function refreshBadgeAfterClose() {
  if (!(await findViewerTab())) await setBadge(0);
}

/**
 * Adds videos to the most recently used viewer tab, opening one in the
 * background when there is none. The user's own tab keeps focus.
 */
async function addVideos(urls, sourceTab) {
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
    await setBadge(result.count);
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
  const tab = await findViewerTab();
  if (!tab) return { hasViewer: false, count: 0 };
  const text = await chrome.action.getBadgeText({});
  return { hasViewer: true, count: Number(text) || 0 };
}

/** Shows the result on the page the video came from, when it can. */
async function notifyTab(tab, result) {
  if (!tab?.id) return;
  try {
    await chrome.tabs.sendMessage(tab.id, { type: "toast", result });
  } catch {
    // Only YouTube pages run the toast script; elsewhere the badge is enough.
  }
}

chrome.runtime.onInstalled.addListener(async () => {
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
  void refreshBadgeAfterClose();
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
      case "viewer-ready":
        await setBadge(message.count);
        return { urls: sender.tab ? await takeForTab(sender.tab.id) : [] };
      case "count":
        await setBadge(message.count);
        return { ok: true };
      default:
        return null;
    }
  };
  handle().then(sendResponse, (error) => sendResponse({ error: String(error) }));
  return true;
});
