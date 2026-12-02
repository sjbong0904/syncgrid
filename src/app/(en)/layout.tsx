import type { Metadata } from "next";
import "../globals.css";
import { BODY_CLASS_NAME, HTML_CLASS_NAME, ROOT_METADATA } from "../fonts";

/** Root layout for English pages (no URL prefix) and the /watch viewer. */
export const metadata: Metadata = ROOT_METADATA;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={HTML_CLASS_NAME}>
      <body className={BODY_CLASS_NAME}>{children}</body>
    </html>
  );
}
