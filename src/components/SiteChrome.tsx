import Link from "next/link";
import { PrivacyChoicesLink } from "@/components/AdSense";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { SyncGridMark } from "@/components/SyncGridMark";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { localePath, type Locale } from "@/i18n/locales";

/** SiNiz Lab "S" mark, small variant (stroke + amber end point) from the brand guide. */
function SiNizMark() {
  return (
    <span
      className="grid h-[18px] w-[18px] place-items-center rounded-[4px] bg-[#11141B] ring-1 ring-zinc-700/70"
      aria-label="SiNiz Lab"
      role="img"
    >
      <svg width="13" height="13" viewBox="0 0 64 64" aria-hidden="true" className="overflow-visible">
        <path
          d="M48 15H16L48 49H16"
          fill="none"
          stroke="#F4F5F7"
          strokeWidth="9"
          strokeLinecap="square"
          strokeLinejoin="bevel"
        />
        <circle cx="16" cy="49" r="8" fill="#F2A42E" />
      </svg>
    </span>
  );
}

/** Header for content pages (landing, guides, privacy). Not used by the viewer. */
export function SiteHeader({ lang, labels }: { lang: Locale; labels: Dictionary["nav"] }) {
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 whitespace-nowrap px-4 py-4 sm:gap-4">
      <div className="flex items-center gap-2.5">
        <Link
          href={localePath(lang, "/")}
          className="flex items-center gap-1.5 text-base font-semibold tracking-tight text-zinc-50"
        >
          <SyncGridMark />
          SyncGrid
        </Link>
        <a
          href="https://sinizlab.com"
          target="_blank"
          rel="noopener"
          title="SiNiz Lab"
          className="flex items-center gap-1.5 text-xs font-light text-zinc-500 transition-colors hover:text-zinc-300"
        >
          <span className="hidden sm:inline">by</span>
          <SiNizMark />
          <span className="hidden sm:inline">SiNiz Lab</span>
        </a>
      </div>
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
