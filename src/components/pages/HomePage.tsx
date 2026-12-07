import Link from "next/link";
import { AdSlot } from "@/components/AdSlot";
import { HeroPreview } from "@/components/HeroPreview";
import { LandingStart } from "@/components/LandingStart";
import { getGuides } from "@/content/localized-guides";
import { getDictionary } from "@/i18n/dictionary";
import { localePath, type Locale } from "@/i18n/locales";
import { MAX_SLOTS } from "@/store/session";

const KEYCAP =
  "rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-xs text-zinc-200";
// Cells share one 1px zinc line: the grid's background shows through the gap.
const CELL_GRID = "grid gap-px border-y border-zinc-900 bg-zinc-900";
const CELL = "bg-zinc-950";
const SECTION_HEADING = "px-6 pb-8 pt-16 text-3xl font-medium tracking-tight text-zinc-50 sm:px-10 sm:pt-20";
const EYEBROW = "font-mono text-xs uppercase tracking-wide text-rose-400";
const FEATURE_TAGS = ["Sync", "Layout", "Sources", "Share"];

export function HomePage({ lang }: { lang: Locale }) {
  const dict = getDictionary(lang);
  const home = dict.home;
  const guides = getGuides(lang);

  return (
    <main className="mx-auto max-w-6xl break-keep border-x border-zinc-900">
      <section id="start" className="scroll-mt-4 px-6 pb-16 pt-16 text-center sm:px-10 sm:pb-20 sm:pt-24">
        <p className={EYEBROW}>{home.eyebrow.replace("{n}", String(MAX_SLOTS))}</p>
        <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-medium tracking-tight text-zinc-50 sm:text-6xl sm:leading-[1.1]">
          {home.h1}
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-base leading-7 text-zinc-400 sm:text-lg">{home.lead}</p>
        <div className="mx-auto mt-10 max-w-2xl">
          <LandingStart labels={dict.landing} />
        </div>
      </section>

      <section className="rose-surface border-y border-zinc-900 px-4 py-10 sm:px-10 sm:py-14">
        <div className="mx-auto max-w-4xl">
          <HeroPreview labels={dict.hero} />
        </div>
      </section>

      <section className="px-6 py-20 text-center sm:px-10 sm:py-28">
        <h2 className="mx-auto max-w-3xl text-3xl font-medium tracking-tight text-zinc-50 sm:text-5xl sm:leading-[1.15]">
          {home.statement}
        </h2>
      </section>

      <section className={`${CELL_GRID} sm:grid-cols-2 lg:grid-cols-4`}>
        {home.features.map((feature, index) => (
          <div key={feature.title} className={`${CELL} p-6 sm:p-10`}>
            <p className={EYEBROW}>{FEATURE_TAGS[index]}</p>
            <h2 className="mt-3 text-xl font-medium text-zinc-50">{feature.title}</h2>
            <p className="mt-3 text-sm leading-6 text-zinc-400">{feature.body}</p>
          </div>
        ))}
      </section>

      <section>
        <h2 className={SECTION_HEADING}>{home.howItWorks}</h2>
        <ol className={`${CELL_GRID} sm:grid-cols-3`}>
          {home.steps.map((step, index) => (
            <li key={step.title} className={`${CELL} p-6 sm:px-10 sm:py-9`}>
              <span className="font-mono text-sm text-rose-400">0{index + 1}</span>
              <h3 className="mt-2 text-lg font-medium text-zinc-50">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 text-zinc-400">{step.body}</p>
            </li>
          ))}
        </ol>
        <p className="flex flex-wrap items-center gap-x-6 gap-y-2 px-6 py-6 text-sm text-zinc-400 sm:px-10">
          <span>
            <kbd className={KEYCAP}>Space</kbd> {home.shortcuts.playPause}
          </span>
          <span>
            <kbd className={KEYCAP}>←</kbd> <kbd className={KEYCAP}>→</kbd> {home.shortcuts.seek}
          </span>
          <span>
            <kbd className={KEYCAP}>F</kbd> {home.shortcuts.fullscreen}
          </span>
        </p>
      </section>

      <section className="border-t border-zinc-900">
        <h2 className={SECTION_HEADING}>{home.useCasesHeading}</h2>
        <ul className={`${CELL_GRID} sm:grid-cols-2 lg:grid-cols-3`}>
          {home.useCases.map((item) => (
            <li key={item} className={`${CELL} px-6 py-5 text-sm text-zinc-300 sm:px-10`}>
              {item}
            </li>
          ))}
        </ul>
      </section>

      <div className="px-6 sm:px-10">
        <AdSlot name="home-middle" className="my-8" />
      </div>

      <section className="border-t border-zinc-900">
        <h2 className={SECTION_HEADING}>{home.guidesHeading}</h2>
        <ul className={`${CELL_GRID} sm:grid-cols-3`}>
          {guides.map((guide) => (
            <li key={guide.slug} className={CELL}>
              <Link
                href={localePath(lang, `/guides/${guide.slug}`)}
                className="group block h-full p-6 transition-colors hover:bg-zinc-900/60 sm:px-10 sm:py-9"
              >
                <h3 className="text-base font-medium leading-7 text-zinc-50">{guide.title}</h3>
                <p className="mt-2 text-sm leading-6 text-zinc-400">{guide.description}</p>
                <span className="mt-4 inline-block text-sm text-rose-300 group-hover:text-rose-200">
                  {home.readGuide}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <h2 className="px-6 pb-6 pt-16 text-3xl font-medium tracking-tight text-zinc-50 sm:px-10 md:border-r md:border-zinc-900 md:py-20">
          {home.faqHeading}
        </h2>
        <div className="divide-y divide-zinc-900 border-t border-zinc-900 md:border-t-0">
          {home.faq.map((item) => (
            <details key={item.q} className="group px-6 py-5 sm:px-10">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-medium text-zinc-100">
                {item.q}
                <span className="text-zinc-500 transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2 text-sm leading-6 text-zinc-400">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="rose-surface px-6 py-20 text-center sm:px-10 sm:py-28">
        <h2 className="mx-auto max-w-2xl text-3xl font-medium tracking-tight text-white sm:text-5xl">
          {home.ctaHeading}
        </h2>
        <p className="mx-auto mt-4 max-w-lg text-base leading-7 text-rose-50 sm:text-lg">{home.ctaBody}</p>
        <a
          href="#start"
          className="mt-8 inline-block border-b border-white/60 pb-0.5 text-base font-medium text-white hover:border-white"
        >
          {home.ctaLink}
        </a>
      </section>
    </main>
  );
}
