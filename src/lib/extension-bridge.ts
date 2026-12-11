import {
  PAGE_SOURCE,
  haveTilesChanged,
  parseExtensionMessage,
  planAdd,
  summarizeTiles,
  type AddResult,
  type PageMessage,
  type TileSummary,
} from "@/lib/extension-protocol";
import { parseMediaInput } from "@/lib/parse-media";
import type { ParsedMediaInput } from "@/lib/media";
import { skipsRearrangeWarning } from "@/lib/rearrange-preference";
import { MAX_SLOTS, useSessionStore } from "@/store/session";

function post(message: PageMessage) {
  window.postMessage(message, window.location.origin);
}

function slotCount(): number {
  return useSessionStore.getState().slots.length;
}

function tileState(): { count: number; tiles: TileSummary[] } {
  const { slots } = useSessionStore.getState();
  return { count: slots.length, tiles: summarizeTiles(slots) };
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
  const added = accepted.length > 0
    ? addVideos(accepted, { canRearrange: skipsRearrangeWarning() })
    : 0;
  return { added, duplicate, invalid, full, count: slotCount() };
}

/**
 * Lets the SyncGrid extension add and remove videos in this viewer and keeps
 * it told of the tiles (its badge shows the count, its popup lists them).
 * Returns a cleanup function.
 */
export function startExtensionBridge(): () => void {
  function onMessage(event: MessageEvent) {
    if (event.source !== window || event.origin !== window.location.origin) return;
    const message = parseExtensionMessage(event.data);
    if (!message) return;

    if (message.type === "ping") {
      post({ source: PAGE_SOURCE, type: "ready", ...tileState() });
      return;
    }
    if (message.type === "remove") {
      // The store change below reports the new tile list.
      useSessionStore.getState().removeSlot(message.tileId);
      return;
    }
    const result = addFromExtension(message.urls);
    post({ source: PAGE_SOURCE, type: "added", requestId: message.requestId, ...result });
  }

  window.addEventListener("message", onMessage);
  const unsubscribe = useSessionStore.subscribe((state, previous) => {
    if (haveTilesChanged(state.slots, previous.slots)) {
      post({ source: PAGE_SOURCE, type: "count", ...tileState() });
    }
  });
  post({ source: PAGE_SOURCE, type: "ready", ...tileState() });

  return () => {
    window.removeEventListener("message", onMessage);
    unsubscribe();
  };
}
