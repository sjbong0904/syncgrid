import { GUIDES, type Guide, type GuideSlug, type GuideText } from "@/content/guides";
import { GUIDES_JA } from "@/content/guides.ja";
import { GUIDES_KO } from "@/content/guides.ko";
import type { Locale } from "@/i18n/locales";

/**
 * Translations carry only the text (title, description, blocks); slug, date
 * and reading time come from the English guide. Record<GuideSlug, …> makes a
 * missing translation a type error.
 */
function localize(texts: Record<GuideSlug, GuideText>): Guide[] {
  return GUIDES.map((guide) => ({ ...guide, ...texts[guide.slug] }));
}

const GUIDES_BY_LOCALE: Record<Locale, Guide[]> = {
  en: GUIDES,
  ko: localize(GUIDES_KO),
  ja: localize(GUIDES_JA),
};

export function getGuides(lang: Locale): Guide[] {
  return GUIDES_BY_LOCALE[lang];
}

export function getGuide(lang: Locale, slug: string): Guide | undefined {
  return getGuides(lang).find((guide) => guide.slug === slug);
}
