/**
 * Messages between the viewer page and the SyncGrid browser extension.
 * The extension's content script runs in an isolated world, so the two sides
 * talk through window.postMessage on the page's own origin.
 * The extension (extension/content-site.js) mirrors these shapes in plain JS.
 * Keep this file free of "@/" imports so unit tests can load it directly.
 */

export const EXTENSION_SOURCE = "syncgrid-extension";
export const PAGE_SOURCE = "syncgrid-page";

export const MAX_URLS_PER_MESSAGE = 50;

export type ExtensionMessage =
  | { source: typeof EXTENSION_SOURCE; type: "ping" }
  | {
      source: typeof EXTENSION_SOURCE;
      type: "add";
      requestId: string;
      urls: string[];
    };

export type AddResult = {
  added: number;
  duplicate: number;
  invalid: number;
  full: number;
  count: number;
};

export type PageMessage =
  | { source: typeof PAGE_SOURCE; type: "ready"; count: number }
  | { source: typeof PAGE_SOURCE; type: "count"; count: number }
  | ({ source: typeof PAGE_SOURCE; type: "added"; requestId: string } & AddResult);

export function parseExtensionMessage(data: unknown): ExtensionMessage | null {
  if (!data || typeof data !== "object") return null;
  const message = data as Record<string, unknown>;
  if (message.source !== EXTENSION_SOURCE) return null;

  if (message.type === "ping") {
    return { source: EXTENSION_SOURCE, type: "ping" };
  }
  if (message.type !== "add") return null;
  if (typeof message.requestId !== "string" || !Array.isArray(message.urls)) {
    return null;
  }
  const urls = message.urls
    .filter((url): url is string => typeof url === "string" && url.trim() !== "")
    .slice(0, MAX_URLS_PER_MESSAGE);
  return { source: EXTENSION_SOURCE, type: "add", requestId: message.requestId, urls };
}

/** Sorts parsed sources into new, already on the grid, and over capacity. */
export function planAdd<T extends { sourceKey: string }>(
  parsed: T[],
  existingKeys: Iterable<string>,
  capacity: number,
): { accepted: T[]; duplicate: number; full: number } {
  const seen = new Set(existingKeys);
  const accepted: T[] = [];
  let duplicate = 0;
  let full = 0;
  for (const item of parsed) {
    if (seen.has(item.sourceKey)) {
      duplicate += 1;
      continue;
    }
    if (accepted.length >= capacity) {
      full += 1;
      continue;
    }
    seen.add(item.sourceKey);
    accepted.push(item);
  }
  return { accepted, duplicate, full };
}
