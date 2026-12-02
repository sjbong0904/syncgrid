import type { Metadata } from "next";
import { GuidePage } from "@/components/pages/GuidePage";
import { GUIDE_SLUGS } from "@/content/guides";
import { getGuide } from "@/content/localized-guides";
import { getDictionary } from "@/i18n/dictionary";

export const dynamicParams = false;

export function generateStaticParams() {
  return GUIDE_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/guides/[slug]">): Promise<Metadata> {
  const guide = getGuide("en", (await params).slug);
  if (!guide) return {};
  return {
    title: getDictionary("en").meta.guide.title.replace("{title}", guide.title),
    description: guide.description,
    openGraph: { type: "article", title: guide.title, description: guide.description },
  };
}

export default async function Page({ params }: PageProps<"/guides/[slug]">) {
  return <GuidePage lang="en" slug={(await params).slug} />;
}
