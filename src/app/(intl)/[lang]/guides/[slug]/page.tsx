import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuidePage } from "@/components/pages/GuidePage";
import { GUIDE_SLUGS } from "@/content/guides";
import { getGuide } from "@/content/localized-guides";
import { getDictionary } from "@/i18n/dictionary";
import { localizedMetadata } from "@/i18n/metadata";
import { isLocale } from "@/i18n/locales";

export const dynamicParams = false;

export function generateStaticParams() {
  return GUIDE_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/guides/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLocale(lang)) return {};
  const guide = getGuide(lang, slug);
  if (!guide) return {};
  const metadata = localizedMetadata(lang, `/guides/${slug}`, {
    title: getDictionary(lang).meta.guide.title.replace("{title}", guide.title),
    description: guide.description,
    type: "article",
  });
  if (metadata.openGraph) metadata.openGraph.title = guide.title;
  return metadata;
}

export default async function Page({ params }: PageProps<"/[lang]/guides/[slug]">) {
  const { lang, slug } = await params;
  if (!isLocale(lang)) notFound();
  return <GuidePage lang={lang} slug={slug} />;
}
