import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Links between the content pages and /watch are plain <a> on purpose:
      // a full page load keeps ad scripts out of the viewer (see AdSense.tsx).
      // The rule started firing once routes moved into the (en) group.
      "@next/next/no-html-link-for-pages": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // vinext / Cloudflare build output:
    "dist/**",
    ".vinext/**",
    ".cloudflare/**",
  ]),
]);

export default eslintConfig;
