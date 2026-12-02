/**
 * Supported languages and URL helpers.
 *
 * English is the default and has no URL prefix ("/guides"); the other
 * languages live under their code ("/ja/guides").
 *
 * Self-contained on purpose (no "@/" imports): unit tests import this file
 * directly with Node's type stripping.
 */

export const LOCALES = ["en", "ko", "ja"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";

/** Languages served under a "/<code>" prefix. */
export const INTL_LOCALES: readonly Locale[] = LOCALES.filter((l) => l !== DEFAULT_LOCALE);

export const LOCALE_INFO: Record<Locale, { name: string; ogLocale: string; dateLocale: string }> = {
  en: { name: "English", ogLocale: "en_US", dateLocale: "en-US" },
  ko: { name: "한국어", ogLocale: "ko_KR", dateLocale: "ko-KR" },
  ja: { name: "日本語", ogLocale: "ja_JP", dateLocale: "ja-JP" },
};

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

/** `path` is the language-neutral path: "/", "/guides", "/guides/<slug>". */
export function localePath(lang: Locale, path: string): string {
  if (lang === DEFAULT_LOCALE) return path;
  return path === "/" ? `/${lang}` : `/${lang}${path}`;
}

/** Splits a pathname into its language and the language-neutral path. */
export function stripLocale(pathname: string): { lang: Locale; path: string } {
  const [, first = "", ...rest] = pathname.split("/");
  if (isLocale(first) && first !== DEFAULT_LOCALE) {
    return { lang: first, path: rest.length ? `/${rest.join("/")}` : "/" };
  }
  return { lang: DEFAULT_LOCALE, path: pathname };
}

export function isTranslatedPath(path: string): boolean {
  return path === "/" || path === "/guides" || /^\/guides\/[^/]+$/.test(path);
}
