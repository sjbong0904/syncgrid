import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/share-summary";

/**
 * Shared by the two root layouts: (en)/layout.tsx and (intl)/[lang]/layout.tsx.
 * Japanese and Korean text falls back to system fonts (see globals.css); no
 * CJK web font is loaded.
 */
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const HTML_CLASS_NAME = `dark ${geistSans.variable} ${geistMono.variable} h-full antialiased`;
export const BODY_CLASS_NAME = "min-h-full bg-zinc-950 text-zinc-100";

export const ROOT_METADATA: Metadata = {
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  verification: {
    other: {
      "naver-site-verification": "79a7b57f776637f95a94e33333b23a938ec7aacf",
    },
  },
};
