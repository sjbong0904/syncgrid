import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuidesIndexPage } from "@/components/pages/GuidesIndexPage";
import { getDictionary } from "@/i18n/dictionary";
import { localizedMetadata } from "@/i18n/metadata";
import { isLocale } from "@/i18n/locales";

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/guides">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const meta = getDictionary(lang).meta.guides;
  return localizedMetadata(lang, "/guides", {
    title: meta.title,
    description: meta.description,
  });
}

export default async function Page({ params }: PageProps<"/[lang]/guides">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return <GuidesIndexPage lang={lang} />;
}
