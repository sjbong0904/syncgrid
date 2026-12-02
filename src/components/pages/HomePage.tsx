import Link from "next/link";
import { AdSlot } from "@/components/AdSlot";
import { HeroPreview } from "@/components/HeroPreview";
import { LandingStart } from "@/components/LandingStart";
import { getGuides } from "@/content/localized-guides";
import { getDictionary } from "@/i18n/dictionary";
import { localePath, type Locale } from "@/i18n/locales";

const KEYCAP =
  "rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-xs text-zinc-200";

export function HomePage({ lang }: { lang: Locale }) {
  const dict = getDictionary(lang);
  const home = dict.home;
  const guides = getGuides(lang);

  return (
    <main>
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-12 sm:pt-16 lg:grid-cols-2 lg:gap-16 lg:pt-20">
        <div>
          <h1 className="text-4xl font-semibold tracking-tight text-zinc-50 sm:text-5xl">
            {home.h1}
          </h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-zinc-400">{home.lead}</p>
          <div className="mt-8">
            <LandingStart labels={dict.landing} />
          </div>
        </div>
        <HeroPreview labels={dict.hero} />
      </section>

      <section className="border-t border-zinc-900">
        <div className="mx-auto grid max-w-6xl gap-x-8 gap-y-10 px-4 py-16 sm:grid-cols-2 lg:grid-cols-4">
          {home.features.map((feature) => (
            <div key={feature.title}>
              <h2 className="text-base font-medium text-zinc-50">{feature.title}</h2>
              <p className="mt-2 text-sm leading-6 text-zinc-400">{feature.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-zinc-900">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-50">{home.howItWorks}</h2>
          <ol className="mt-8 grid gap-10 sm:grid-cols-3 sm:gap-8">
            {home.steps.map((step, index) => (
              <li key={step.title}>
                <span className="font-mono text-sm text-rose-400">0{index + 1}</span>
                <h3 className="mt-2 text-base font-medium text-zinc-50">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-zinc-400">{step.body}</p>
              </li>
            ))}
          </ol>
          <p className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-zinc-400">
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
        </div>
      </section>

      <section className="border-t border-zinc-900">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-50">{home.useCasesHeading}</h2>
          <ul className="mt-6 grid gap-x-8 sm:grid-cols-2">
            {home.useCases.map((item) => (
              <li key={item} className="border-b border-zinc-900 py-3 text-sm text-zinc-300">
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4">
        <AdSlot name="home-middle" />
        <h2 className="mt-16 text-2xl font-semibold tracking-tight text-zinc-50">{home.guidesHeading}</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-3">
          {guides.map((guide) => (
            <li key={guide.slug}>
              <Link
                href={localePath(lang, `/guides/${guide.slug}`)}
                className="block h-full rounded-xl border border-zinc-800 p-5 transition-colors hover:border-zinc-600"
              >
                <h3 className="text-base font-medium text-zinc-50">{guide.title}</h3>
                <p className="mt-2 text-sm leading-6 text-zinc-400">{guide.description}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-3xl px-4 py-16">
        <h2 className="text-2xl font-semibold tracking-tight text-zinc-50">{home.faqHeading}</h2>
        <div className="mt-6 divide-y divide-zinc-800 border-y border-zinc-800">
          {home.faq.map((item) => (
            <details key={item.q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium text-zinc-100">
                {item.q}
                <span className="text-zinc-500 transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2 text-sm leading-6 text-zinc-400">{item.a}</p>
            </details>
          ))}
        </div>
      </section>
    </main>
  );
}
