import type { Metadata } from "next";
import { headers } from "next/headers";
import { Viewer } from "@/components/Viewer";
import { buildShareSearch } from "@/lib/share-url";
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  decodeFromRecord,
  shareDescription,
  shareTitle,
} from "@/lib/share-summary";

async function requestOrigin(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/$/, "");
  const list = await headers();
  const host = list.get("x-forwarded-host") ?? list.get("host") ?? "localhost:3000";
  const proto =
    list.get("x-forwarded-proto") ??
    (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

// Share links (?v=...) get a preview card describing the shared setup.
export async function generateMetadata({
  searchParams,
}: PageProps<"/watch">): Promise<Metadata> {
  const shared = decodeFromRecord(await searchParams);
  if (!shared) {
    return {
      title: `Viewer | ${SITE_NAME}`,
      description: SITE_DESCRIPTION,
      robots: { index: false, follow: true },
    };
  }

  const origin = await requestOrigin();
  // Re-encode the normalized state so junk params never reach the image URL.
  const search = buildShareSearch(shared);
  const title = `${shareTitle(shared)} · Synced playback`;
  const description = shareDescription(shared);
  const image = {
    url: `${origin}/og${search}`,
    width: 1200,
    height: 630,
    alt: `Preview of ${title}`,
  };

  return {
    title: `${title} | ${SITE_NAME}`,
    description,
    // Share links are endless variations of one app screen; keep them out of
    // search results while still allowing link previews.
    robots: { index: false, follow: true },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      description,
      url: `${origin}/watch${search}`,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image.url],
    },
  };
}

export default function WatchPage() {
  return <Viewer />;
}
