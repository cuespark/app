# `@cuespark/site`

Marketing site and cloud overlay host for [cuespark.app](https://cuespark.app).

## Stack

- SvelteKit + Tailwind v4 + `@cuespark/ui`
- Cloudflare Workers (`@sveltejs/adapter-cloudflare`) with Durable Objects for overlay WebSockets
- PocketBase backend (separate; see `site/pb/`)

## Commands

```sh
pnpm --filter @cuespark/site dev:site   # Vite + local /ws hub
pnpm --filter @cuespark/site build      # production Worker bundle
pnpm --filter @cuespark/site preview    # wrangler dev after build
pnpm --filter @cuespark/site deploy     # wrangler deploy after build
```

From the monorepo root: `pnpm dev:site`, `pnpm build:site`, `pnpm preview:site`.

## Docs

See [contributing/site.mdx](../contributing/site.mdx) for PocketBase, overlays, and Cloudflare deploy details.
