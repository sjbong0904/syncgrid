// Runs on YouTube after content-toast.js, whose el, createShadowHost, ACCENT
// and showToast it uses. Puts an "Add to SyncGrid" button in front of the like
// button on video pages, so the user never has to leave the tab.

// YouTube's action row (like, share, save, ...). The button goes first in it.
const ACTION_ROW_SELECTOR = "ytd-watch-metadata #top-level-buttons-computed";
// If YouTube changes its layout and the row never shows up, float the button
// in the corner rather than lose it.
const FALLBACK_DELAY_MS = 4000;
const EMBLEM_PATH = "M14 10l16 8v16H14zM34 20l24 12-4 2H34zM14 38h16v8l-16 8zM34 38h12l-12 6z";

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

const button = createShadowHost("syncgrid-extension-button", BUTTON_CSS, [addButton]);
let fallbackTimer = 0;
let mountScheduled = false;

function isVideoPage() {
  const { pathname, search } = window.location;
  return (
    (pathname === "/watch" && new URLSearchParams(search).has("v")) ||
    pathname.startsWith("/live/")
  );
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

// YouTube navigates without page loads and rebuilds the action row as it goes.
new MutationObserver(scheduleMount).observe(document.documentElement, {
  childList: true,
  subtree: true,
});
document.addEventListener("yt-navigate-finish", scheduleMount);
scheduleMount();
