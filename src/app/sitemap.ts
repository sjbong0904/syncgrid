import type { MetadataRoute } from "next";
import { GUIDES } from "@/content/guides";
import { alternatesFor } from "@/i18n/metadata";
import { LOCALES } from "@/i18n/locales";
import { SITE_URL } from "@/lib/site";

const pages: {
  path: string;
  changeFrequency: "weekly" | "monthly";
  priority: number;
  lastModified?: string;
}[] = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/guides", changeFrequency: "weekly", priority: 0.8 },
  ...GUIDES.map((guide) => ({
    path: `/guides/${guide.slug}`,
    changeFrequency: "monthly" as const,
    priority: 0.7,
    lastModified: guide.updated,
  })),
];

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...LOCALES.flatMap((lang) =>
      pages.map((page) => {
        const languages = alternatesFor(page.path);
        return {
          url: languages[lang],
          ...(page.lastModified ? { lastModified: page.lastModified } : {}),
          changeFrequency: page.changeFrequency,
          priority: page.priority,
          alternates: { languages },
        };
      }),
    ),
    { url: `${SITE_URL}/privacy`, changeFrequency: "yearly", priority: 0.2 },
  ];
}
