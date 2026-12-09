// Runs on the SyncGrid viewer. Relays between the extension and the page's
// bridge (src/lib/extension-bridge.ts), which only listens to same-origin
// window messages. Message shapes: src/lib/extension-protocol.ts.
//
// The background script injects this file again into viewer tabs that were
// open when the extension updated or reloaded. Everything sits in a block so
// a second run does not redeclare these names, and an older copy whose
// extension context is gone steps aside for the new one.
{
  const EXTENSION_SOURCE = "syncgrid-extension";
  const PAGE_SOURCE = "syncgrid-page";
  const ADD_TIMEOUT_MS = 5000;
  const INSTANCE_KEY = "__syncgridSiteRelay";

  const waitingAdds = new Map();
  let isListening = false;

  const isConnected = () => Boolean(chrome.runtime?.id);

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
      if (message?.type === "remove") {
        // The page answers with a "count" message carrying the new tiles.
        postToPage({ type: "remove", tileId: message.tileId });
        sendResponse({ ok: true });
        return false;
      }
      if (message?.type !== "add") return false;
      addToPage(message.urls).then(sendResponse, (error) =>
        sendResponse({ error: String(error) }),
      );
      return true;
    });
  }

  async function onViewerReady({ count, tiles }) {
    listenToExtension();
    const { urls } = await chrome.runtime.sendMessage({ type: "viewer-ready", count, tiles });
    if (urls?.length) await addToPage(urls);
  }

  function onPageMessage(event) {
    if (event.source !== window || event.origin !== window.location.origin) return;
    const message = event.data;
    if (!message || message.source !== PAGE_SOURCE) return;

    // Left behind by an extension update; the reinjected copy takes over.
    if (!isConnected()) {
      stop();
      return;
    }
    if (message.type === "ready") {
      void onViewerReady(message);
    } else if (message.type === "count") {
      void chrome.runtime.sendMessage({ type: "count", count: message.count, tiles: message.tiles });
    } else if (message.type === "added") {
      waitingAdds.get(message.requestId)?.(message);
    }
  }

  function stop() {
    window.removeEventListener("message", onPageMessage);
    if (window[INSTANCE_KEY]?.stop === stop) delete window[INSTANCE_KEY];
  }

  const previous = window[INSTANCE_KEY];
  if (previous?.isConnected()) {
    // A live copy already relays for this tab.
  } else {
    previous?.stop();
    window[INSTANCE_KEY] = { isConnected, stop };
    window.addEventListener("message", onPageMessage);
    // The page may have announced itself before this script loaded.
    postToPage({ type: "ping" });
  }
}
