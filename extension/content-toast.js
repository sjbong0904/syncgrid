// Runs on YouTube and Twitch. Shows a short toast with the result after a
// video is added from the page (button, context menu or shortcut), so the user
// never has to leave the tab. content-youtube.js runs after this file in the
// same world and reuses el, createShadowHost and ACCENT.

const TOAST_MS = 4000;
const ACCENT = "#e11d48";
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

const toastMessage = el("span");
const toastGoButton = el("button", { class: "go", type: "button" }, ["Go"]);
const toast = el("div", { class: "toast", role: "status" }, [toastMessage, toastGoButton]);
toast.hidden = true;
const toastUi = createShadowHost("syncgrid-extension-toast", TOAST_CSS, [toast]);
let toastTimer = 0;

function describe(result) {
  if (!result || result.error) return "Couldn't reach SyncGrid. Try again.";
  if (result.status === "opening") return "Added. SyncGrid is opening in a background tab.";
  if (result.status === "queued") return "Added. SyncGrid will pick it up in a moment.";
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

toastGoButton.addEventListener("click", () => {
  toast.hidden = true;
  void chrome.runtime.sendMessage({ type: "go" });
});

toast.addEventListener("mouseenter", () => clearTimeout(toastTimer));
toast.addEventListener("mouseleave", hideToastLater);

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === "toast") showToast(message.result);
});

document.documentElement.append(toastUi.host);
