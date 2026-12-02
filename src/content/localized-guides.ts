import { GUIDES, type Guide } from "@/content/guides";
import type { Locale } from "@/i18n/locales";

const GUIDES_BY_LOCALE: Record<Locale, Guide[]> = {
  en: GUIDES,
  ko: GUIDES,
  ja: GUIDES,
};

export function getGuides(lang: Locale): Guide[] {
  return GUIDES_BY_LOCALE[lang];
}

export function getGuide(lang: Locale, slug: string): Guide | undefined {
  return getGuides(lang).find((guide) => guide.slug === slug);
}
