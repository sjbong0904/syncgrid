import type { Metadata } from "next";
import { HomePage } from "@/components/pages/HomePage";
import { getDictionary } from "@/i18n/dictionary";

const meta = getDictionary("en").meta.home;

export const metadata: Metadata = {
  title: meta.title,
  description: meta.description,
};

export default function Home() {
  return <HomePage lang="en" />;
}
