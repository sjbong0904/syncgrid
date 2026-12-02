"use client";

import Script from "next/script";
import { ADSENSE_CLIENT } from "@/lib/site";

type GoogleFc = { callbackQueue: Array<() => void>; showRevocationMessage: () => void };

declare global {
  interface Window {
    googlefc?: GoogleFc;
  }
}

/**
 * Loads AdSense on content pages only (see app/(site)/layout.tsx).
 *
 * The same script also delivers Google's certified consent message
 * (AdSense → Privacy & messaging → European regulations), which Google
 * requires for ads in the EEA, UK and Switzerland. No custom banner needed.
 *
 * Links from content pages into /watch must be full page loads (<a>, not
 * <Link>): a script loaded here would otherwise stay alive in the viewer,
 * where ads are not allowed.
 */
export function AdSenseScript() {
  if (!ADSENSE_CLIENT) return null;
  return (
    <Script
      id="adsense"
      async
      strategy="afterInteractive"
      crossOrigin="anonymous"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`}
    />
  );
}

/** Footer link that reopens Google's consent choices (required for revocation). */
export function PrivacyChoicesLink({ className }: { className?: string }) {
  if (!ADSENSE_CLIENT) return null;
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        window.googlefc = window.googlefc ?? ({ callbackQueue: [] } as unknown as GoogleFc);
        window.googlefc.callbackQueue = window.googlefc.callbackQueue ?? [];
        window.googlefc.callbackQueue.push(() => window.googlefc?.showRevocationMessage());
      }}
    >
      Privacy choices
    </button>
  );
}
