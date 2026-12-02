"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { isLocale, isTranslatedPath, localePath, stripLocale, type Locale } from "@/i18n/locales";

/**
 * "Also available in your language" bar (ported from sinizlab-home's lang.js).
 * Never redirects: crawlers and visitors keep the page they asked for. Shows
 * when the visitor's first supported browser language differs from the page,
 * and the page exists in that language. Closing it, or picking a language,
 * hides it for good.
 */
const MESSAGES: Record<Locale, { text: string; go: string; close: string }> = {
  ko: { text: "이 페이지는 한국어로도 볼 수 있어요.", go: "한국어로 보기", close: "닫기" },
  en: { text: "This page is also available in English.", go: "View in English", close: "Close" },
  ja: { text: "このページは日本語でもご覧いただけます。", go: "日本語で見る", close: "閉じる" },
};

const STORAGE_KEY = "lang-hint";
const listeners = new Set<() => void>();
let dismissed = false;

function seen(): boolean {
  if (dismissed) return true;
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

/** Hide the bar from now on (also called by the language switcher). */
export function rememberLanguageChoice(): void {
  dismissed = true;
  try {
    localStorage.setItem(STORAGE_KEY, "1");
  } catch {
    // Storage blocked: stays hidden for this page view only.
  }
  listeners.forEach((listener) => listener());
}

/** The visitor's preferred supported language, or null if they already chose. */
function preferredLanguage(): Locale | null {
  if (seen()) return null;
  const prefs = navigator.languages?.length ? navigator.languages : [navigator.language ?? ""];
  for (const pref of prefs) {
    const base = String(pref).toLowerCase().split("-")[0];
    if (isLocale(base)) return base;
  }
  return null;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function LanguageHint() {
  const { lang: here, path } = stripLocale(usePathname());
  const want = useSyncExternalStore(subscribe, preferredLanguage, () => null);
  if (!want || want === here || !isTranslatedPath(path)) return null;

  const message = MESSAGES[want];
  return (
    <div lang={want} className="border-b border-zinc-900 bg-zinc-900/40">
      <div className="mx-auto flex max-w-6xl items-center justify-center gap-3 px-4 py-2 text-sm text-zinc-300">
        <span>
          {message.text}{" "}
          <a
            href={localePath(want, path)}
            hrefLang={want}
            onClick={rememberLanguageChoice}
            className="text-rose-300 underline-offset-4 hover:underline"
          >
            {message.go}
          </a>
        </span>
        <button
          type="button"
          aria-label={message.close}
          onClick={rememberLanguageChoice}
          className="rounded px-1.5 text-zinc-500 hover:text-zinc-200"
        >
          ×
        </button>
      </div>
    </div>
  );
}
