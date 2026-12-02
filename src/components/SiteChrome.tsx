import Link from "next/link";
import { PrivacyChoicesLink } from "@/components/AdSense";

/** Header for content pages (landing, guides, privacy). Not used by the viewer. */
export function SiteHeader() {
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
      <Link href="/" className="text-base font-semibold tracking-tight text-zinc-50">
        SyncGrid
      </Link>
      <nav className="flex items-center gap-4 text-sm">
        <Link href="/guides" className="text-zinc-400 hover:text-zinc-100">
          Guides
        </Link>
        {/* Plain <a>: entering /watch must be a full page load (see AdSense.tsx). */}
        <a
          href="/watch"
          className="text-zinc-400 hover:text-zinc-100"
        >
          Open viewer
        </a>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-zinc-900">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-zinc-400 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-4">
          <span>© {new Date().getFullYear()} SyncGrid</span>
          <Link href="/guides" className="hover:text-zinc-300">
            Guides
          </Link>
          <Link href="/privacy" className="hover:text-zinc-300">
            Privacy
          </Link>
          <PrivacyChoicesLink className="hover:text-zinc-300" />
        </div>
        <span>
          Not affiliated with YouTube or Twitch. Videos play in their official
          embedded players.
        </span>
      </div>
    </footer>
  );
}
