import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdSlot } from "@/components/AdSlot";
import { GUIDES, getGuide, type GuideBlock } from "@/content/guides";
import { SITE_NAME } from "@/lib/share-summary";

export const dynamicParams = false;

export function generateStaticParams() {
  return GUIDES.map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/guides/[slug]">): Promise<Metadata> {
  const guide = getGuide((await params).slug);
  if (!guide) return {};
  return {
    title: `${guide.title} | ${SITE_NAME}`,
    description: guide.description,
    openGraph: { type: "article", title: guide.title, description: guide.description },
  };
}

function Block({ block }: { block: GuideBlock }) {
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
          <strong className="text-rose-300">Tip: </strong>
          {block.text}
        </p>
      );
    default:
      return <p className="mt-4 text-zinc-300">{block.text}</p>;
  }
}

export default async function GuidePage({ params }: PageProps<"/guides/[slug]">) {
  const guide = getGuide((await params).slug);
  if (!guide) notFound();
  const others = GUIDES.filter((item) => item.slug !== guide.slug);

  return (
    <>
      <main className="mx-auto max-w-2xl px-4 pb-16 pt-8">
        <Link href="/guides" className="text-sm text-zinc-400 hover:text-zinc-300">
          ← All guides
        </Link>
        <article className="mt-4 leading-7">
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-50">{guide.title}</h1>
          <p className="mt-3 text-sm text-zinc-400">
            Updated {guide.updated} · {guide.readMinutes} min read
          </p>
          {guide.blocks.map((block, index) => (
            <Block key={index} block={block} />
          ))}
        </article>

        <div className="mt-12 rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
          <p className="font-semibold text-zinc-50">Try it now</p>
          <p className="mt-1 text-sm text-zinc-400">
            Paste your links to start. It&apos;s free and needs no account.
          </p>
          <Link
            href="/"
            className="mt-4 inline-block rounded-md bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500"
          >
            Start watching
          </Link>
        </div>

        <AdSlot name="guide-bottom" className="mt-10" />

        <h2 className="mt-12 text-sm font-medium text-zinc-400">
          More guides
        </h2>
        <ul className="mt-3 space-y-2">
          {others.map((item) => (
            <li key={item.slug}>
              <Link href={`/guides/${item.slug}`} className="text-zinc-300 hover:text-white">
                {item.title}
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
