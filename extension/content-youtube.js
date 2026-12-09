// Runs on YouTube. Puts an "Add to SyncGrid" button in front of the like
// button on video pages and shows a short toast after a video is added, so the
// user never has to leave the tab.

const TOAST_MS = 4000;
const ACCENT = "#e11d48";
// YouTube's action row (like, share, save, ...). The button goes first in it.
const ACTION_ROW_SELECTOR = "ytd-watch-metadata #top-level-buttons-computed";
// If YouTube changes its layout and the row never shows up, float the button
// in the corner rather than lose it.
const FALLBACK_DELAY_MS = 4000;
const EMBLEM_PATH = "M14 10l16 8v16H14zM34 20l24 12-4 2H34zM14 38h16v8l-16 8zM34 38h12l-12 6z";

const SVG_NS = "http://www.w3.org/2000/svg";

/** Builds elements by hand: YouTube's Trusted Types policy rejects innerHTML. */
function el(tag, attributes = {}, children = []) {
  const node =
    tag === "svg" || tag === "path"
      ? document.createElementNS(SVG_NS, tag)
      : document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

function createShadowHost(id, css, children) {
  const host = el("div", { id });
  const root = host.attachShadow({ mode: "closed" });
  root.append(el("style", {}, [css]), ...children);
  return { host, root };
}

// Colors come from YouTube's own theme variables, which reach into the shadow
// root, so the button follows light and dark mode like its neighbours.
const BUTTON_CSS = `
  :host { display: inline-flex; flex: none; margin-right: 8px; }
  :host(.floating) { position: fixed; left: 20px; bottom: 20px; z-index: 2147483000; margin: 0; }
  button {
    display: inline-flex; align-items: center; gap: 6px;
    height: 36px; padding: 0 16px 0 12px; border: 0; border-radius: 18px;
    background: var(--yt-spec-badge-chip-background, rgb(255 255 255 / 0.1));
    color: var(--yt-spec-text-primary, #f1f1f1);
    font: 500 14px/36px Roboto, Arial, sans-serif; white-space: nowrap; cursor: pointer;
  }
  button:hover { background: var(--yt-spec-10-percent-layer, rgb(255 255 255 / 0.2)); }
  button:disabled { opacity: 0.6; cursor: default; }
  :host(.floating) button { background: #272727; color: #f1f1f1; box-shadow: 0 2px 10px rgb(0 0 0 / 0.35); }
  svg { width: 20px; height: 20px; fill: ${ACCENT}; }
`;

const TOAST_CSS = `
  :host { all: initial; }
  .toast {
    position: fixed; left: 20px; bottom: 20px; z-index: 2147483001;
    display: flex; align-items: center; gap: 12px; max-width: 360px;
    padding: 10px 12px; border-radius: 8px;
    background: #18181b; color: #fafafa; box-shadow: 0 4px 16px rgb(0 0 0 / 0.4);
    font: 500 14px/1.3 Roboto, Arial, sans-serif;
  }
  .go {
    padding: 4px 10px; border: 0; border-radius: 6px; background: ${ACCENT}; color: #fff;
    font: inherit; cursor: pointer;
  }
  [hidden] { display: none !important; }
`;

const addButton = el(
  "button",
  {
    type: "button",
    title: "Add this video to SyncGrid (Alt+Shift+S)",
    "aria-label": "Add this video to SyncGrid",
  },
  [
    el("svg", { viewBox: "0 0 64 64", "aria-hidden": "true" }, [el("path", { d: EMBLEM_PATH })]),
    "SyncGrid",
  ],
);
const toastMessage = el("span");
const goButton = el("button", { class: "go", type: "button" }, ["Go"]);
const toast = el("div", { class: "toast", role: "status" }, [toastMessage, goButton]);
toast.hidden = true;

const button = createShadowHost("syncgrid-extension-button", BUTTON_CSS, [addButton]);
const toastUi = createShadowHost("syncgrid-extension-toast", TOAST_CSS, [toast]);
let toastTimer = 0;
let fallbackTimer = 0;
let mountScheduled = false;

function isVideoPage() {
  const { pathname, search } = window.location;
  return (
    (pathname === "/watch" && new URLSearchParams(search).has("v")) ||
    pathname.startsWith("/live/")
  );
}

function describe(result) {
  if (!result || result.error) return "Couldn't reach SyncGrid. Try again.";
  if (result.status === "opening") return "Added. SyncGrid is opening in a background tab.";
  if (result.status === "queued") return "Added. SyncGrid will pick it up once it loads.";
  if (result.added > 0) {
    const noun = result.count === 1 ? "video" : "videos";
    return `Added to SyncGrid · ${result.count} ${noun}`;
  }
  if (result.duplicate > 0) return "Already in SyncGrid.";
  if (result.full > 0) return "SyncGrid is full. Remove a video first.";
  return "SyncGrid can't play this page.";
}

function hideToastLater() {
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, TOAST_MS);
}

function showToast(result) {
  toastMessage.textContent = describe(result);
  toast.hidden = false;
  hideToastLater();
}

function floatButton() {
  if (!isVideoPage() || button.host.isConnected) return;
  button.host.classList.add("floating");
  document.documentElement.append(button.host);
}

/** Keeps the button first in the action row, which YouTube re-renders often. */
function mountButton() {
  mountScheduled = false;
  if (!isVideoPage()) {
    clearTimeout(fallbackTimer);
    button.host.remove();
    return;
  }
  const row = document.querySelector(ACTION_ROW_SELECTOR);
  if (row) {
    clearTimeout(fallbackTimer);
    button.host.classList.remove("floating");
    if (row.firstElementChild !== button.host) row.prepend(button.host);
    return;
  }
  if (!button.host.isConnected) {
    clearTimeout(fallbackTimer);
    fallbackTimer = setTimeout(floatButton, FALLBACK_DELAY_MS);
  }
}

function scheduleMount() {
  if (mountScheduled) return;
  mountScheduled = true;
  requestAnimationFrame(mountButton);
}

addButton.addEventListener("click", async () => {
  addButton.disabled = true;
  try {
    showToast(await chrome.runtime.sendMessage({ type: "add", urls: [window.location.href] }));
  } catch {
    showToast(null);
  } finally {
    addButton.disabled = false;
  }
});

goButton.addEventListener("click", () => {
  toast.hidden = true;
  void chrome.runtime.sendMessage({ type: "go" });
});

toast.addEventListener("mouseenter", () => clearTimeout(toastTimer));
toast.addEventListener("mouseleave", hideToastLater);

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === "toast") showToast(message.result);
});

document.documentElement.append(toastUi.host);
// YouTube navigates without page loads and rebuilds the action row as it goes.
new MutationObserver(scheduleMount).observe(document.documentElement, {
  childList: true,
  subtree: true,
});
document.addEventListener("yt-navigate-finish", scheduleMount);
scheduleMount();
