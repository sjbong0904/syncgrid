import Link from "next/link";
import { PrivacyChoicesLink } from "@/components/AdSense";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { localePath, type Locale } from "@/i18n/locales";

/** Header for content pages (landing, guides, privacy). Not used by the viewer. */
export function SiteHeader({ lang, labels }: { lang: Locale; labels: Dictionary["nav"] }) {
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 whitespace-nowrap px-4 py-4 sm:gap-4">
      <Link href={localePath(lang, "/")} className="text-base font-semibold tracking-tight text-zinc-50">
        SyncGrid
      </Link>
      <nav className="flex items-center gap-3 text-sm sm:gap-4">
        <Link href={localePath(lang, "/guides")} className="text-zinc-400 hover:text-zinc-100">
          {labels.guides}
        </Link>
        {/* Plain <a>: entering /watch must be a full page load (see AdSense.tsx). */}
        <a href="/watch" className="text-zinc-400 hover:text-zinc-100">
          {labels.openViewer}
        </a>
        <LanguageSwitcher label={labels.languages} />
      </nav>
    </header>
  );
}

export function SiteFooter({ lang, labels }: { lang: Locale; labels: Dictionary["nav"] }) {
  return (
    <footer className="border-t border-zinc-900">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-zinc-400 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-4">
          <span>© {new Date().getFullYear()} SyncGrid</span>
          <Link href={localePath(lang, "/guides")} className="hover:text-zinc-300">
            {labels.guides}
          </Link>
          <Link href="/privacy" className="hover:text-zinc-300">
            {labels.privacy}
          </Link>
          <PrivacyChoicesLink className="hover:text-zinc-300" />
        </div>
        <span>{labels.notAffiliated}</span>
      </div>
    </footer>
  );
}
