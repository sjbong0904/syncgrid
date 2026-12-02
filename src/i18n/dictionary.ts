import { en, type Dictionary } from "@/i18n/dictionaries/en";
import { ja } from "@/i18n/dictionaries/ja";
import { ko } from "@/i18n/dictionaries/ko";
import type { Locale } from "@/i18n/locales";

// Server-only by convention: client components get their strings as props.
const DICTIONARIES: Record<Locale, Dictionary> = { en, ko, ja };

export function getDictionary(lang: Locale): Dictionary {
  return DICTIONARIES[lang];
}
