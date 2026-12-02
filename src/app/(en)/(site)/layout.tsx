import { AdSenseScript } from "@/components/AdSense";
import { LanguageHint } from "@/components/LanguageHint";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { getDictionary } from "@/i18n/dictionary";

/**
 * Content pages (home, guides, privacy). Ads and the consent message live
 * only here — never in /watch, which is mostly YouTube content.
 */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  const labels = getDictionary("en").nav;

  return (
    <div className="min-h-dvh bg-zinc-950 text-zinc-100">
      <SiteHeader lang="en" labels={labels} />
      <LanguageHint />
      {children}
      <SiteFooter lang="en" labels={labels} />
      <AdSenseScript />
    </div>
  );
}
