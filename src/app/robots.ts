import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // Don't block /watch or /og here: link-preview bots (e.g. X) obey
    // robots.txt and would stop showing share cards. /watch opts out of
    // search results with a noindex meta tag instead.
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
