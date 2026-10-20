# Cuespark brand

- `icon.svg` — app icon source (dark tile, white mark). Regenerate platform icons with `pnpm --filter @cuespark/app tauri icon ../../brand/icon.svg`.
- `mark.svg` — mark only, white on a transparent background. Copied to `packages/app/static/logo.svg` and `docs-site/public/logo.svg`.
- `banner.svg` — README banner source; `banner.png` at the repo root is rendered from it.

The logo is monochrome: white on dark surfaces. Where it sits on a light surface (the light theme of the app and docs) it is rendered inline with `currentColor`, so it follows the foreground colour instead of disappearing. The `@cuespark/ui` `Logo` component and the boot screen do this already.

Tile colour is `#121214`. There is no accent colour in the logo.
