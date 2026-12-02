import { AdSenseScript } from "@/components/AdSense";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";

/**
 * Content pages (home, guides, privacy). Ads and the consent message live
 * only here — never in /watch, which is mostly YouTube content.
 */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-dvh bg-zinc-950 text-zinc-100">
      <SiteHeader />
      {children}
      <SiteFooter />
      <AdSenseScript />
    </div>
  );
}
