// Shared helpers for smoke tests. They hit a running server:
//   SMOKE_BASE_URL=http://localhost:3001 npm run test:smoke
export const BASE_URL = (process.env.SMOKE_BASE_URL ?? "http://localhost:3001").replace(/\/$/, "");

/** GET a path without following redirects. */
export async function get(path) {
  const res = await fetch(`${BASE_URL}${path}`, { redirect: "manual" });
  const html = await res.text();
  return { status: res.status, headers: res.headers, html };
}

/** The `lang` attribute of the <html> element, or null. */
export function htmlLang(html) {
  const match = html.match(/<html\b[^>]*\blang="([^"]*)"/i);
  return match ? match[1] : null;
}
