import { isVideoPage, sourceUrl } from "./config.js";

const VIEWERS_KEY = "viewersByTab";

const addButton = document.getElementById("add");
const goButton = document.getElementById("go");
const countLabel = document.getElementById("count");
const statusLabel = document.getElementById("status");
const listSection = document.getElementById("list");
const tileList = document.getElementById("tiles");
const emptyLabel = document.getElementById("empty");

// Details already looked up while this popup is open, by sourceKey.
const lookedUp = new Map();

function showCount({ hasViewer, count }) {
  countLabel.textContent = hasViewer ? `${count} ${count === 1 ? "video" : "videos"}` : "";
}

const UNREACHABLE = "Couldn't reach SyncGrid. Try again.";

function describe(result) {
  if (!result || result.error) return UNREACHABLE;
  if (result.status === "opening") return "Added. SyncGrid is opening in the background.";
  if (result.status === "queued") return "Added. SyncGrid will pick it up in a moment.";
  if (result.added > 0) return "Added.";
  if (result.duplicate > 0) return "Already in SyncGrid.";
  if (result.full > 0) return "SyncGrid is full. Remove a video first.";
  return "SyncGrid can't play this page.";
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function renderTile(tile, details) {
  const item = element("li", "tile");

  const open = element("button", "tile-open");
  open.type = "button";
  open.title = `Open on ${tile.provider === "youtube" ? "YouTube" : "Twitch"}`;
  const thumb = element("img", "tile-thumb");
  thumb.alt = "";

  if (details.thumbnail) thumb.src = details.thumbnail;
  thumb.addEventListener("error", () => thumb.removeAttribute("src"), { once: true });
  const text = element("span", "tile-text");
  text.append(element("span", "tile-title", details.title));
  if (details.channel) text.append(element("span", "tile-channel", details.channel));
  open.append(thumb, text);
  open.addEventListener("click", () => {
    void chrome.tabs.create({ url: sourceUrl(tile) });
  });

  const remove = element("button", "tile-remove", "×");
  remove.type = "button";
  remove.title = "Remove from SyncGrid";
  remove.setAttribute("aria-label", `Remove ${details.title} from SyncGrid`);
  remove.addEventListener("click", async () => {
    remove.disabled = true;
    const result = await chrome.runtime
      .sendMessage({ type: "remove", tileId: tile.id })
      .catch((error) => ({ error: String(error) }));
    if (result?.error) {
      statusLabel.textContent = "Couldn't remove it. Try again in SyncGrid.";
      remove.disabled = false;
    }
    // On success the viewer reports its new tiles and the list redraws.
  });

  item.append(open, remove);
  return item;
}

function renderTiles(tiles, details) {
  tileList.replaceChildren(
    ...tiles.map((tile) => renderTile(tile, lookedUp.get(tile.sourceKey) ?? details[tile.sourceKey])),
  );
  emptyLabel.hidden = tiles.length > 0;
}

/** Draws the list from cache at once, then again once missing details arrive. */
async function showTiles(tiles) {
  listSection.hidden = !tiles;
  if (!tiles) return;

  const cached = await chrome.runtime.sendMessage({ type: "details", tiles, lookUp: false });
  renderTiles(tiles, cached);

  const missing = tiles.filter(
    (tile) => !cached[tile.sourceKey]?.isKnown && !lookedUp.has(tile.sourceKey),
  );
  if (missing.length === 0) return;
  const found = await chrome.runtime.sendMessage({ type: "details", tiles: missing, lookUp: true });
  for (const [key, value] of Object.entries(found)) lookedUp.set(key, value);
  renderTiles(tiles, cached);
}

async function refresh() {
  try {
    const state = await chrome.runtime.sendMessage({ type: "state" });
    showCount(state);
    await showTiles(state.tiles);
  } catch (error) {
    console.warn("SyncGrid: could not load the viewer state", error);
    statusLabel.textContent = UNREACHABLE;
  }
}

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const canAdd = isVideoPage(tab?.url);
addButton.disabled = !canAdd;
if (!canAdd) statusLabel.textContent = "Open a YouTube or Twitch video to add it.";

addButton.addEventListener("click", async () => {
  addButton.disabled = true;
  try {
    const result = await chrome.runtime.sendMessage({
      type: "add",
      urls: [tab.url],
      sourceTabId: tab.id,
    });
    statusLabel.textContent = describe(result);
  } catch (error) {
    console.warn("SyncGrid: could not add the video", error);
    statusLabel.textContent = describe(null);
  } finally {
    addButton.disabled = false;
  }
});

goButton.addEventListener("click", async () => {
  try {
    await chrome.runtime.sendMessage({ type: "go" });
    window.close();
  } catch (error) {
    console.warn("SyncGrid: could not open the viewer", error);
    statusLabel.textContent = UNREACHABLE;
  }
});

chrome.storage.session.onChanged.addListener((changes) => {
  if (changes[VIEWERS_KEY]) void refresh();
});

await refresh();
