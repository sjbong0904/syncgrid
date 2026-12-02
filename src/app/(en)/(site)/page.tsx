import type { Metadata } from "next";
import { HomePage } from "@/components/pages/HomePage";
import { getDictionary } from "@/i18n/dictionary";
import { localizedMetadata } from "@/i18n/metadata";

const meta = getDictionary("en").meta.home;

export const metadata: Metadata = localizedMetadata("en", "/", {
  title: meta.title,
  description: meta.description,
});

export default function Home() {
  return <HomePage lang="en" />;
}
