import Link from "next/link";
import { notFound } from "next/navigation";
import { AdSlot } from "@/components/AdSlot";
import { type GuideBlock } from "@/content/guides";
import { getGuide, getGuides } from "@/content/localized-guides";
import { getDictionary } from "@/i18n/dictionary";
import { LOCALE_INFO, localePath, type Locale } from "@/i18n/locales";

function Block({ block, tip }: { block: GuideBlock; tip: string }) {
  switch (block.type) {
    case "h2":
      return <h2 className="mt-10 text-xl font-semibold text-zinc-50">{block.text}</h2>;
    case "ul":
      return (
        <ul className="mt-4 list-disc space-y-2 pl-5 text-zinc-300 marker:text-zinc-600">
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      );
    case "ol":
      return (
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-zinc-300 marker:text-rose-400">
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      );
    case "tip":
      return (
        <p className="mt-6 rounded-lg border border-rose-500/30 bg-rose-500/5 px-4 py-3 text-sm leading-6 text-zinc-300">
          <strong className="text-rose-300">{tip}</strong>
          {block.text}
        </p>
      );
    default:
      return <p className="mt-4 text-zinc-300">{block.text}</p>;
  }
}

export function GuidePage({ lang, slug }: { lang: Locale; slug: string }) {
  const guide = getGuide(lang, slug);
  if (!guide) notFound();
  const copy = getDictionary(lang).guide;
  const others = getGuides(lang).filter((item) => item.slug !== guide.slug);
  const updated = new Intl.DateTimeFormat(LOCALE_INFO[lang].dateLocale, {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(guide.updated + "T00:00:00Z"));

  return (
    <>
      <main className="mx-auto max-w-2xl px-4 pb-16 pt-8">
        <Link href={localePath(lang, "/guides")} className="text-sm text-zinc-400 hover:text-zinc-300">
          {copy.back}
        </Link>
        <article className="mt-4 leading-7">
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-50">{guide.title}</h1>
          <p className="mt-3 text-sm text-zinc-400">
            {copy.updated.replace("{date}", updated)} · {copy.minRead.replace("{n}", String(guide.readMinutes))}
          </p>
          {guide.blocks.map((block, index) => (
            <Block key={index} block={block} tip={copy.tip} />
          ))}
        </article>

        <div className="mt-12 rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
          <p className="font-semibold text-zinc-50">{copy.tryItNow}</p>
          <p className="mt-1 text-sm text-zinc-400">{copy.guidance}</p>
          <Link
            href={localePath(lang, "/")}
            className="mt-4 inline-block rounded-md bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500"
          >
            {copy.startWatching}
          </Link>
        </div>

        <AdSlot name="guide-bottom" className="mt-10" />

        <h2 className="mt-12 text-sm font-medium text-zinc-400">{copy.moreGuides}</h2>
        <ul className="mt-3 space-y-2">
          {others.map((item) => (
            <li key={item.slug}>
              <Link href={localePath(lang, `/guides/${item.slug}`)} className="text-zinc-300 hover:text-white">
                {item.title}
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
