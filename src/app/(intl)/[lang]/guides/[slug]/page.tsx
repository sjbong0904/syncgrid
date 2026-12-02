import { GUIDES } from "@/content/guides";

// Temporary: renders the English guide until plan Task 2.
export { default, generateMetadata } from "../../../../(en)/(site)/guides/[slug]/page";

export const dynamicParams = false;

export function generateStaticParams() {
  return GUIDES.map((guide) => ({ slug: guide.slug }));
}
