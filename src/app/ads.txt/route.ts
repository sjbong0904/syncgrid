import { ADSENSE_CLIENT } from "@/lib/site";

// Authorized Digital Sellers file for AdSense. Served only once a publisher
// id is configured; until then /ads.txt is a 404.
export function GET() {
  if (!ADSENSE_CLIENT) return new Response("Not found", { status: 404 });
  const publisher = ADSENSE_CLIENT.replace(/^ca-/, "");
  return new Response(`google.com, ${publisher}, DIRECT, f08c47fec0942fa0\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
