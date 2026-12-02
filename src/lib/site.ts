/** Public site settings shared by content pages, sitemap and robots. */

const PRODUCTION_URL = "https://syncgrid.sinizlab.com";

/**
 * Canonical origin. NEXT_PUBLIC_SITE_URL overrides it (e.g. after moving to a
 * paid domain); otherwise production builds use the live domain and
 * development uses localhost.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.NODE_ENV === "production" ? PRODUCTION_URL : "http://localhost:3000")
).replace(/\/$/, "");

/** Contact address shown on the privacy policy. */
export const CONTACT_EMAIL =
  process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "sjbong0904@gmail.com";

/** AdSense publisher id ("ca-pub-…"). Ads and the consent message stay off while empty. */
export const ADSENSE_CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT ?? "";
