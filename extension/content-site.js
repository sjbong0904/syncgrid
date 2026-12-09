// Runs on the SyncGrid viewer. Relays between the extension and the page's
// bridge (src/lib/extension-bridge.ts), which only listens to same-origin
// window messages. Message shapes: src/lib/extension-protocol.ts.

const EXTENSION_SOURCE = "syncgrid-extension";
const PAGE_SOURCE = "syncgrid-page";
const ADD_TIMEOUT_MS = 5000;

const waitingAdds = new Map();
let isListening = false;

function postToPage(message) {
  window.postMessage({ source: EXTENSION_SOURCE, ...message }, window.location.origin);
}

function addToPage(urls) {
  const requestId = crypto.randomUUID();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      waitingAdds.delete(requestId);
      reject(new Error("The viewer did not answer"));
    }, ADD_TIMEOUT_MS);
    waitingAdds.set(requestId, (result) => {
      clearTimeout(timer);
      waitingAdds.delete(requestId);
      resolve(result);
    });
    postToPage({ type: "add", requestId, urls });
  });
}

function listenToExtension() {
  if (isListening) return;
  isListening = true;
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type !== "add") return false;
    addToPage(message.urls).then(sendResponse, (error) =>
      sendResponse({ error: String(error) }),
    );
    return true;
  });
}

async function onViewerReady(count) {
  listenToExtension();
  const { urls } = await chrome.runtime.sendMessage({ type: "viewer-ready", count });
  if (urls?.length) await addToPage(urls);
}

window.addEventListener("message", (event) => {
  if (event.source !== window || event.origin !== window.location.origin) return;
  const message = event.data;
  if (!message || message.source !== PAGE_SOURCE) return;

  if (message.type === "ready") {
    void onViewerReady(message.count);
  } else if (message.type === "count") {
    void chrome.runtime.sendMessage({ type: "count", count: message.count });
  } else if (message.type === "added") {
    waitingAdds.get(message.requestId)?.(message);
  }
});

// The page may have announced itself before this script loaded.
postToPage({ type: "ping" });
