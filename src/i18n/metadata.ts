import type { Metadata } from "next";
import { LOCALES, LOCALE_INFO, localePath, type Locale } from "@/i18n/locales";
import { SITE_URL } from "@/lib/site";

function absoluteUrl(lang: Locale, path: string): string {
  if (path === "/" && lang === "en") return `${SITE_URL}/`;
  return `${SITE_URL}${localePath(lang, path)}`;
}

export function alternatesFor(path: string): Record<Locale | "x-default", string> {
  const en = absoluteUrl("en", path);
  return {
    en,
    ko: absoluteUrl("ko", path),
    ja: absoluteUrl("ja", path),
    "x-default": en,
  };
}

export function localizedMetadata(
  lang: Locale,
  path: string,
  meta: { title: string; description: string; type?: "website" | "article" },
): Metadata {
  const languages = alternatesFor(path);
  const canonical = languages[lang];
  return {
    title: meta.title,
    description: meta.description,
    alternates: {
      canonical,
      languages,
    },
    openGraph: {
      type: meta.type ?? "website",
      title: meta.title,
      description: meta.description,
      url: canonical,
      locale: LOCALE_INFO[lang].ogLocale,
      alternateLocale: LOCALES.filter((locale) => locale !== lang).map(
        (locale) => LOCALE_INFO[locale].ogLocale,
      ),
    },
  };
}
