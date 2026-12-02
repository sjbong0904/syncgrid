import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "../../globals.css";
import { AdSenseScript } from "@/components/AdSense";
import { LanguageHint } from "@/components/LanguageHint";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { getDictionary } from "@/i18n/dictionary";
import { INTL_LOCALES, isLocale } from "@/i18n/locales";
import { BODY_CLASS_NAME, HTML_CLASS_NAME, ROOT_METADATA } from "../../fonts";

/**
 * Root layout for translated content pages (/ko, /ja). Like (en)/(site), it
 * carries the site header, footer and ad scripts. The viewer stays English
 * only, so there is no /ko/watch.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return INTL_LOCALES.map((lang) => ({ lang }));
}

export const metadata: Metadata = ROOT_METADATA;

export default async function IntlRootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang) || !INTL_LOCALES.includes(lang)) notFound();
  const labels = getDictionary(lang).nav;

  return (
    <html lang={lang} className={HTML_CLASS_NAME}>
      <body className={BODY_CLASS_NAME}>
        <div className="min-h-dvh bg-zinc-950 text-zinc-100">
          <SiteHeader lang={lang} labels={labels} />
          <LanguageHint />
          {children}
          <SiteFooter lang={lang} labels={labels} />
          <AdSenseScript />
        </div>
      </body>
    </html>
  );
}
