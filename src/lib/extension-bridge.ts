import {
  PAGE_SOURCE,
  parseExtensionMessage,
  planAdd,
  type AddResult,
  type PageMessage,
} from "@/lib/extension-protocol";
import { parseMediaInput } from "@/lib/parse-media";
import type { ParsedMediaInput } from "@/lib/media";
import { MAX_SLOTS, useSessionStore } from "@/store/session";

function post(message: PageMessage) {
  window.postMessage(message, window.location.origin);
}

function slotCount(): number {
  return useSessionStore.getState().slots.length;
}

function addFromExtension(urls: string[]): AddResult {
  const parsed: ParsedMediaInput[] = [];
  let invalid = 0;
  for (const url of urls) {
    const item = parseMediaInput(url);
    if (item) parsed.push(item);
    else invalid += 1;
  }

  const { slots, addVideos } = useSessionStore.getState();
  const { accepted, duplicate, full } = planAdd(
    parsed,
    slots.map((slot) => slot.sourceKey),
    MAX_SLOTS - slots.length,
  );
  const added = accepted.length > 0 ? addVideos(accepted) : 0;
  return { added, duplicate, invalid, full, count: slotCount() };
}

/**
 * Lets the SyncGrid extension add videos to this viewer and keeps it told of
 * the tile count (shown on its toolbar badge). Returns a cleanup function.
 */
export function startExtensionBridge(): () => void {
  function onMessage(event: MessageEvent) {
    if (event.source !== window || event.origin !== window.location.origin) return;
    const message = parseExtensionMessage(event.data);
    if (!message) return;

    if (message.type === "ping") {
      post({ source: PAGE_SOURCE, type: "ready", count: slotCount() });
      return;
    }
    const result = addFromExtension(message.urls);
    post({ source: PAGE_SOURCE, type: "added", requestId: message.requestId, ...result });
  }

  window.addEventListener("message", onMessage);
  const unsubscribe = useSessionStore.subscribe((state, previous) => {
    if (state.slots.length !== previous.slots.length) {
      post({ source: PAGE_SOURCE, type: "count", count: state.slots.length });
    }
  });
  post({ source: PAGE_SOURCE, type: "ready", count: slotCount() });

  return () => {
    window.removeEventListener("message", onMessage);
    unsubscribe();
  };
}
