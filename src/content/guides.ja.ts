import { GUIDES, type GuideSlug, type GuideText } from "@/content/guides";

// PLACEHOLDER: English copy until the ja translation lands (plan Task 3/4).
export const GUIDES_JA = Object.fromEntries(
  GUIDES.map(({ slug, title, description, blocks }) => [slug, { title, description, blocks }]),
) as Record<GuideSlug, GuideText>;
