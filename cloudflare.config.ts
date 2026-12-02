import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "syncgrid",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-11-28",
    // Served only on syncgrid.sinizlab.com (custom domain set in the dashboard); keep workers.dev and preview URLs off.
    workersDev: false,
    previewUrls: false,
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
    },
  }),
});
