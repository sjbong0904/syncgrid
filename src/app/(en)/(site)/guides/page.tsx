import type { Metadata } from "next";
import { GuidesIndexPage } from "@/components/pages/GuidesIndexPage";
import { getDictionary } from "@/i18n/dictionary";
import { localizedMetadata } from "@/i18n/metadata";

const meta = getDictionary("en").meta.guides;

export const metadata: Metadata = localizedMetadata("en", "/guides", {
  title: meta.title,
  description: meta.description,
});

export default function GuidesPage() {
  return <GuidesIndexPage lang="en" />;
}
