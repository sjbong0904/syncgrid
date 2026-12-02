import type { Metadata } from "next";
import Link from "next/link";
import { AdSlot } from "@/components/AdSlot";
import { HeroPreview } from "@/components/HeroPreview";
import { LandingStart } from "@/components/LandingStart";
import { GUIDES } from "@/content/guides";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/share-summary";

export const metadata: Metadata = {
  title: `${SITE_NAME} — Watch multiple YouTube & Twitch videos in sync`,
  description: SITE_DESCRIPTION,
};

const FEATURES = [
  {
    title: "Synced to the same moment",
    body: "One master timeline drives every video. Line each one up once and play, pause and seek them all together.",
  },
  {
    title: "Any layout you want",
    body: "Pick a preset, or drag and resize tiles on a grid. The videos sit edge to edge, like a wall of screens.",
  },
  {
    title: "YouTube and Twitch together",
    body: "Mix YouTube videos, Twitch VODs and Twitch live channels in the same screen.",
  },
  {
    title: "Share with a link",
    body: "The address bar always holds your setup: videos, offsets, layout and time. Copy it and send it.",
  },
];

const STEPS = [
  {
    title: "Paste your links",
    body: "Add up to 12 YouTube or Twitch URLs. A timestamp in the link (like ?t=90) is used as the starting point.",
  },
  {
    title: "Line them up",
    body: "Seek each video to the same moment, or nudge it with the buttons in its corner. For a big gap, type the offset, like 1:02:03.",
  },
  {
    title: "Play them together",
    body: "Press play or Space. If one video drifts during playback, SyncGrid pulls it back in line.",
  },
];

const USE_CASES = [
  "The same event from several cameras or streams",
  "Co-streams where each streamer has their own channel",
  "Comparing covers, performances or takes side by side",
  "Original video next to reactions or commentary",
  "Lectures, talks or tutorials alongside each other",
  "Sports, races and speedruns from different broadcasts",
];

const KEYCAP =
  "rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-xs text-zinc-200";

const FAQ = [
  {
    q: "Is it free?",
    a: "Yes. There is nothing to install and no account to create.",
  },
  {
    q: "Does SyncGrid download or re-host videos?",
    a: "No. Every video plays in the official YouTube or Twitch embedded player, straight from the platform.",
  },
  {
    q: "How does syncing work?",
    a: "Each video stores an offset from a shared master timeline. When you play or seek, every player is moved to master time plus its offset, and small drift is corrected while playing.",
  },
  {
    q: "Can I sync videos that start hours apart?",
    a: "Yes. Click a video's offset and type the gap, like 1:02:03 or -45:00. Offsets up to 48 hours work.",
  },
  {
    q: "Can I sync Twitch live channels?",
    a: "Live channels can't be seeked, so they play and pause together but aren't time-aligned. YouTube videos and Twitch VODs are fully synced.",
  },
  {
    q: "Why won't a video load?",
    a: "Some uploaders turn off embedding, and some videos are age- or region-restricted. Those can only be watched on the original site.",
  },
  {
    q: "Is my session saved?",
    a: "Yes, in your browser. Reopen the viewer and your videos, offsets and layout are still there.",
  },
];

export default function Home() {
  return (
    <main>
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-12 sm:pt-16 lg:grid-cols-2 lg:gap-16 lg:pt-20">
        <div>
          <h1 className="text-4xl font-semibold tracking-tight text-zinc-50 sm:text-5xl">
            Watch multiple videos in sync
          </h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-zinc-400">
            Put YouTube and Twitch videos side by side, line them up to the same
            moment, and control them all with one timeline.
          </p>
          <div className="mt-8">
            <LandingStart />
          </div>
        </div>
        <HeroPreview />
      </section>

      <section className="border-t border-zinc-900">
        <div className="mx-auto grid max-w-6xl gap-x-8 gap-y-10 px-4 py-16 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feature) => (
            <div key={feature.title}>
              <h2 className="text-base font-medium text-zinc-50">{feature.title}</h2>
              <p className="mt-2 text-sm leading-6 text-zinc-400">{feature.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-zinc-900">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-50">How it works</h2>
          <ol className="mt-8 grid gap-10 sm:grid-cols-3 sm:gap-8">
            {STEPS.map((step, index) => (
              <li key={step.title}>
                <span className="font-mono text-sm text-rose-400">0{index + 1}</span>
                <h3 className="mt-2 text-base font-medium text-zinc-50">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-zinc-400">{step.body}</p>
              </li>
            ))}
          </ol>
          <p className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-zinc-400">
            <span>
              <kbd className={KEYCAP}>Space</kbd> play or pause
            </span>
            <span>
              <kbd className={KEYCAP}>←</kbd> <kbd className={KEYCAP}>→</kbd> seek 5 s
            </span>
            <span>
              <kbd className={KEYCAP}>F</kbd> fullscreen
            </span>
          </p>
        </div>
      </section>

      <section className="border-t border-zinc-900">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-50">What you can use it for</h2>
          <ul className="mt-6 grid gap-x-8 sm:grid-cols-2">
            {USE_CASES.map((item) => (
              <li key={item} className="border-b border-zinc-900 py-3 text-sm text-zinc-300">
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4">
        <AdSlot name="home-middle" />
        <h2 className="mt-16 text-2xl font-semibold tracking-tight text-zinc-50">Guides</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-3">
          {GUIDES.map((guide) => (
            <li key={guide.slug}>
              <Link
                href={`/guides/${guide.slug}`}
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
        <h2 className="text-2xl font-semibold tracking-tight text-zinc-50">FAQ</h2>
        <div className="mt-6 divide-y divide-zinc-800 border-y border-zinc-800">
          {FAQ.map((item) => (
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
