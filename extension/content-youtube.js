// Runs on YouTube. Shows an "Add to SyncGrid" button on video pages and a
// short toast after a video is added, so the user never has to leave the tab.

const TOAST_MS = 4000;
const ACCENT = "#e11d48";

const host = document.createElement("div");
host.id = "syncgrid-extension-root";
const root = host.attachShadow({ mode: "closed" });
root.innerHTML = `
  <style>
    :host { all: initial; }
    .wrap {
      position: fixed; left: 20px; bottom: 20px; z-index: 2147483000;
      display: flex; flex-direction: column; align-items: flex-start; gap: 8px;
      font: 500 13px/1.3 system-ui, -apple-system, "Segoe UI", sans-serif;
    }
    button { font: inherit; cursor: pointer; border: 0; }
    .add {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 8px 12px; border-radius: 999px;
      background: #18181b; color: #fafafa; box-shadow: 0 2px 10px rgb(0 0 0 / 0.35);
      opacity: 0.85; transition: opacity 120ms;
    }
    .add:hover, .add:focus-visible { opacity: 1; }
    .add:disabled { opacity: 0.5; cursor: default; }
    .mark { width: 14px; height: 14px; fill: ${ACCENT}; }
    .toast {
      display: flex; align-items: center; gap: 12px; max-width: 320px;
      padding: 10px 12px; border-radius: 8px;
      background: #18181b; color: #fafafa; box-shadow: 0 4px 16px rgb(0 0 0 / 0.4);
    }
    .go { padding: 4px 10px; border-radius: 6px; background: ${ACCENT}; color: #fff; }
    [hidden] { display: none !important; }
  </style>
  <div class="wrap">
    <div class="toast" role="status" hidden>
      <span class="message"></span>
      <button class="go" type="button">Go</button>
    </div>
    <button class="add" type="button" hidden title="Add this video to SyncGrid (Alt+Shift+S)">
      <svg class="mark" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M14 10l16 8v16H14zM34 20l24 12-4 2H34zM14 38h16v8l-16 8zM34 38h12l-12 6z"/>
      </svg>
      Add to SyncGrid
    </button>
  </div>
`;

const addButton = root.querySelector(".add");
const toast = root.querySelector(".toast");
const toastMessage = root.querySelector(".message");
const goButton = root.querySelector(".go");
let toastTimer = 0;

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

function showToast(result) {
  toastMessage.textContent = describe(result);
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, TOAST_MS);
}

function syncButton() {
  addButton.hidden = !isVideoPage() || document.fullscreenElement !== null;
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
toast.addEventListener("mouseleave", () => {
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, TOAST_MS);
});

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === "toast") showToast(message.result);
});

// YouTube navigates without page loads.
document.addEventListener("yt-navigate-finish", syncButton);
document.addEventListener("fullscreenchange", syncButton);
window.addEventListener("popstate", syncButton);

document.documentElement.append(host);
syncButton();
