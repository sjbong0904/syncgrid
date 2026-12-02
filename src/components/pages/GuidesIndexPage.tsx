import Link from "next/link";
import { AdSlot } from "@/components/AdSlot";
import { getGuides } from "@/content/localized-guides";
import { getDictionary } from "@/i18n/dictionary";
import { localePath, type Locale } from "@/i18n/locales";

export function GuidesIndexPage({ lang }: { lang: Locale }) {
  const copy = getDictionary(lang).guidesIndex;
  const guides = getGuides(lang);

  return (
    <>
      <main className="mx-auto max-w-3xl px-4 pb-16 pt-10">
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-50">{copy.h1}</h1>
        <p className="mt-3 text-zinc-400">{copy.lead}</p>
        <ul className="mt-8 flex flex-col gap-4">
          {guides.map((guide) => (
            <li key={guide.slug}>
              <Link
                href={localePath(lang, `/guides/${guide.slug}`)}
                className="block rounded-xl border border-zinc-800 bg-zinc-900/50 p-5 hover:border-zinc-600"
              >
                <h2 className="text-lg font-semibold text-zinc-50">{guide.title}</h2>
                <p className="mt-2 text-sm leading-6 text-zinc-400">{guide.description}</p>
                <p className="mt-3 text-xs text-zinc-400">
                  {copy.minRead.replace("{n}", String(guide.readMinutes))}
                </p>
              </Link>
            </li>
          ))}
        </ul>
        <AdSlot name="guides-index" className="mt-10" />
      </main>
    </>
  );
}
