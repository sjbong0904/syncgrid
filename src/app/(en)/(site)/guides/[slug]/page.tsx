import type { Metadata } from "next";
import { GuidePage } from "@/components/pages/GuidePage";
import { GUIDE_SLUGS } from "@/content/guides";
import { getGuide } from "@/content/localized-guides";
import { getDictionary } from "@/i18n/dictionary";
import { localizedMetadata } from "@/i18n/metadata";

export const dynamicParams = false;

export function generateStaticParams() {
  return GUIDE_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/guides/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuide("en", slug);
  if (!guide) return {};
  const metadata = localizedMetadata("en", `/guides/${slug}`, {
    title: getDictionary("en").meta.guide.title.replace("{title}", guide.title),
    description: guide.description,
    type: "article",
  });
  if (metadata.openGraph) metadata.openGraph.title = guide.title;
  return metadata;
}

export default async function Page({ params }: PageProps<"/guides/[slug]">) {
  return <GuidePage lang="en" slug={(await params).slug} />;
}
