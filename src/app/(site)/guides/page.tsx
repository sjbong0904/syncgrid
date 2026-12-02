import type { Metadata } from "next";
import Link from "next/link";
import { AdSlot } from "@/components/AdSlot";
import { GUIDES } from "@/content/guides";
import { SITE_NAME } from "@/lib/share-summary";

export const metadata: Metadata = {
  title: `Guides | ${SITE_NAME}`,
  description:
    "How to watch several YouTube and Twitch videos at once, line them up to the same moment, and compare them side by side.",
};

export default function GuidesPage() {
  return (
    <>
      <main className="mx-auto max-w-3xl px-4 pb-16 pt-10">
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-50">Guides</h1>
        <p className="mt-3 text-zinc-400">
          Short how-tos for watching and comparing videos in sync.
        </p>
        <ul className="mt-8 flex flex-col gap-4">
          {GUIDES.map((guide) => (
            <li key={guide.slug}>
              <Link
                href={`/guides/${guide.slug}`}
                className="block rounded-xl border border-zinc-800 bg-zinc-900/50 p-5 hover:border-zinc-600"
              >
                <h2 className="text-lg font-semibold text-zinc-50">{guide.title}</h2>
                <p className="mt-2 text-sm leading-6 text-zinc-400">{guide.description}</p>
                <p className="mt-3 text-xs text-zinc-400">{guide.readMinutes} min read</p>
              </Link>
            </li>
          ))}
        </ul>
        <AdSlot name="guides-index" className="mt-10" />
      </main>
    </>
  );
}
