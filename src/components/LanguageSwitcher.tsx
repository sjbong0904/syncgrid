"use client";

import { usePathname } from "next/navigation";
import { isTranslatedPath, LOCALE_INFO, LOCALES, localePath, stripLocale } from "@/i18n/locales";
import { rememberLanguageChoice } from "@/components/LanguageHint";

/**
 * EN · 한국어 · 日本語 links to the current page in each language, or to each
 * language's home on English-only pages (/privacy). Plain <a>: switching
 * language crosses root layouts, which is a full page load anyway.
 */
export function LanguageSwitcher({ label }: { label: string }) {
  const { lang, path } = stripLocale(usePathname());
  const target = isTranslatedPath(path) ? path : "/";

  return (
    <span role="group" aria-label={label} className="flex items-center gap-2 border-l border-zinc-800 pl-3 sm:gap-3 sm:pl-4">
      {LOCALES.map((l) => (
        <a
          key={l}
          href={localePath(l, target)}
          hrefLang={l}
          lang={l}
          title={LOCALE_INFO[l].name}
          aria-current={l === lang ? "true" : undefined}
          className={l === lang ? "text-zinc-100" : "text-zinc-400 hover:text-zinc-100"}
          onClick={rememberLanguageChoice}
        >
          {/* Short codes on phones so the header fits on one line. */}
          <span aria-hidden="true" className="sm:hidden">{l.toUpperCase()}</span>
          <span className="sr-only sm:not-sr-only">{LOCALE_INFO[l].name}</span>
        </a>
      ))}
    </span>
  );
}
