# SyncGrid

Play multiple YouTube and Twitch videos side by side, synced to the same moment. Copy the address bar URL to share a setup.

Live at <https://syncgrid.sinizlab.com>. Built with Next.js (App Router) and deployed to Cloudflare Workers with [vinext](https://github.com/cloudflare/vinext).

## Development

```bash
npm install
npm run dev:vinext   # http://localhost:3001 (same runtime as production)
npm run dev          # plain Next.js dev server, http://localhost:3000
```

Checks:

```bash
npx next typegen     # generates PageProps / LayoutProps types into .next/types
npx tsc --noEmit
npm run lint
npm run build:vinext
```

## Deployment

GitHub Actions ([.github/workflows/ci.yml](.github/workflows/ci.yml)):

- Every pull request runs typecheck, lint, tests and a production build.
- Every push to `main` runs the same checks, then deploys to Cloudflare Workers (`npm run deploy:vinext`).
- A deploy can also be started by hand from the Actions tab (`workflow_dispatch`, `main` only).

Repository settings it needs:

| Name | Kind | Value |
|---|---|---|
| `CLOUDFLARE_API_TOKEN` | Secret | API token with the "Edit Cloudflare Workers" permissions |
| `CLOUDFLARE_ACCOUNT_ID` | Secret | Cloudflare account ID |
| `NEXT_PUBLIC_ADSENSE_CLIENT` | Variable (optional) | AdSense publisher id (`ca-pub-…`). Ads and `/ads.txt` stay off while empty. |

`NEXT_PUBLIC_*` values are baked in at build time, so changing one needs a new deploy.
