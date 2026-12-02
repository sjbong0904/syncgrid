import { en, type Dictionary } from "@/i18n/dictionaries/en";
import type { Locale } from "@/i18n/locales";

const DICTIONARIES: Record<Locale, Dictionary> = {
  en,
  ko: en,
  ja: en,
};

export function getDictionary(lang: Locale): Dictionary {
  return DICTIONARIES[lang];
}
