# Cuespark Plugin Template

Boilerplate for building installable Cuespark plugins.

## Quick start

1. Copy this folder to a new plugin project (or use it in-place inside the monorepo for Cuespark development).
2. **External authors:** use the public [plugin-starter](https://github.com/cuespark/plugin-starter/generate) GitHub template instead.
2. Start from [`src/minimal.ts`](src/minimal.ts) for a short reference plugin, or keep [`src/index.ts`](src/index.ts) as a full UI block showcase.
3. Update `manifest.json` and your plugin entry file.
4. Install dependencies from the monorepo root with `pnpm install`.
5. Develop with hot rebuild:

```bash
pnpm --filter @cuespark/plugin-template dev
```

6. Build a distributable zip:

```bash
pnpm --filter @cuespark/plugin-template package
```

The zip is written to `packages/plugin-template/dist/plugin.zip`.

**New to plugin development?** Start with [Plugin getting started](../../docs/plugins/getting-started.md) for the full author guide.

**External authors:** use the [plugin-starter](https://github.com/cuespark/plugin-starter/generate) GitHub template. This folder is the monorepo source; sync it with `pnpm sync:plugin-starter`.

## Zip layout

```text
plugin.zip
├── manifest.json
└── dist/
    └── index.js
```

## Authoring rules

| Import from | Use for |
|-------------|---------|
| `@cuespark/plugin` (type-only) | `Plugin`, `PluginAppApi`, handler/trigger definitions, settings schema |
| `@cuespark/plugin` (value) | `BaseDirectory`, `SeekMode` |
| `@cuespark/core` | Runtime helpers: `getFieldValue`, `interpolateVariables`, `parseCommand`, cron helpers |
| `@cuespark/ui` (optional) | Svelte components for custom views and dashboard widgets (built-in-style plugins only) |

- Never import `@tauri-apps/*` in plugin code. Use `app.fs`, `app.process`, and other `PluginAppApi` surfaces instead.
- Register plugin menu pages with declarative page definitions from `@cuespark/plugin`.
- Do not pass Svelte components, compiled HTML, raw HTML, or `{@html}` for **external zip** plugin menu pages.
- Built-in npm plugins may register `customViews` with Svelte components; zip plugins must stay blocks-only.
- Button blocks may define an `onClick` handler when they need plugin-owned behavior.
- Bundle all other runtime dependencies into `dist/index.js`.
- Externalize host modules (`@cuespark/plugin`, `@cuespark/core`, `svelte`, `@cuespark/ui`, …).
- Set a stable `key` in `manifest.json`. Cuespark uses that key for install paths, settings, and dependencies.

### Custom Svelte views (optional)

Zip plugins use declarative page blocks only. For **built-in-style** plugins with custom Svelte views or dashboard widgets, install `@cuespark/ui` as a dev dependency and externalize it at build time. At runtime the app provides UI through the plugin host import map — do not bundle `@cuespark/ui` into `dist/index.js`. Match the package version to the Cuespark app version you target.

## Reference files

| File | Purpose |
|------|---------|
| [`src/minimal.ts`](src/minimal.ts) | Minimal plugin: store, handler, `app.fs` + `BaseDirectory` |
| [`src/index.ts`](src/index.ts) | Full declarative page block showcase |
| [`src/handler/greet.ts`](src/handler/greet.ts) | Example handler using `getFieldValue` |

## Install in Cuespark

1. Open the Plugins page in the app.
2. Click **Install plugin** or, in developer mode, **Link dev plugin** and select `manifest.json`.
3. For zip distribution, select your `plugin.zip`.
4. Enable the plugin from the plugin card.
5. For local development, enable **Dev mode** on the plugin card after running the plugin's own `pnpm dev` command.

Installed plugins start disabled until you enable them manually.
