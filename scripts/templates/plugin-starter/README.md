# Cuespark Plugin Starter

Starter project for building installable [Cuespark](https://cuespark.app) plugins.

## Quick start

1. Install dependencies:

```bash
pnpm install
```

2. Update `manifest.json` with your plugin `key`, `name`, and `version`.

3. Start from [`src/minimal.ts`](src/minimal.ts) for a short reference plugin, or keep [`src/index.ts`](src/index.ts) for the full declarative page block showcase.

4. Develop with hot rebuild:

```bash
pnpm dev
```

5. Link the plugin in Cuespark:

   - Open **Plugins**, enable **Developer mode**
   - Click **Link dev plugin** and select this folder's `manifest.json`
   - Enable the plugin and turn on **Dev mode** on the plugin card

6. Build a distributable zip:

```bash
pnpm package
```

The zip is written to `dist/plugin.zip`.

## Documentation

- [Plugin getting started](https://docs.cuespark.app/developers/plugin-getting-started)
- [Plugin authoring API](https://docs.cuespark.app/developers/plugin-api)
- [Installing plugins](https://docs.cuespark.app/developers/installing-plugins)

## Authoring rules

| Import from | Use for |
|-------------|---------|
| `@cuespark/plugin` (type-only) | `Plugin`, `PluginAppApi`, handler/trigger definitions, settings schema |
| `@cuespark/plugin` (value) | `BaseDirectory`, `SeekMode` |
| `@cuespark/core` | Runtime helpers: `getFieldValue`, `interpolateVariables`, `parseCommand`, cron helpers |
| `@cuespark/ui` (optional) | Svelte components for custom views and dashboard widgets (built-in-style plugins only) |

- Never import `@tauri-apps/*` in plugin code. Use `app.fs`, `app.process`, and other `PluginAppApi` surfaces instead.
- Register plugin menu pages with declarative page definitions from `@cuespark/plugin`.
- External zip plugins must use declarative blocks only (no custom Svelte views).
- Bundle all other runtime dependencies into `dist/index.js`.
- Externalize host modules (`@cuespark/plugin`, `@cuespark/core`, `svelte`, `@cuespark/ui`, …).

### Custom Svelte views (optional)

Zip plugins use declarative page blocks only. If you build a **built-in-style** plugin with custom Svelte views or dashboard widgets, add the UI package as a dev dependency:

```bash
pnpm add -D @cuespark/ui@^{{SDK_UI_VERSION}}
```

At runtime Cuespark resolves `@cuespark/ui` from the plugin host import map. **Do not bundle** it into `dist/index.js`. Match the UI package version to the Cuespark app version you target.

## Zip layout

```text
plugin.zip
├── manifest.json
└── dist/
    └── index.js
```

## License

MIT — see [LICENSE](LICENSE).
