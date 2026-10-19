# @cuespark/plugin

Public TypeScript API for Cuespark plugin authors.

Types are extracted from the app source and bundled into a standalone declaration file. Runtime helpers are re-exported from `@cuespark/core`; filesystem enums ship from this package.

## When to use it

Use `@cuespark/plugin` for everything that defines or types your plugin:

```ts
import type {
	Plugin,
	PluginAppApi,
	HandlerDefinitionProps,
	TriggerDefinitionProps
} from '@cuespark/plugin';

import { getFieldValue, interpolateVariables } from '@cuespark/core';
import { BaseDirectory } from '@cuespark/plugin';
```

| Need | Package | Notes |
|------|---------|-------|
| Types (`Plugin`, `PluginAppApi`, definitions) | `@cuespark/plugin` | Use `import type` |
| Runtime helpers (`getFieldValue`, `parseCommand`, cron) | `@cuespark/core` | Preferred for helpers |
| `BaseDirectory`, `SeekMode` | `@cuespark/plugin` | Required for `app.fs` options |
| Svelte UI (custom views/widgets only) | `@cuespark/ui` | Dev dependency; externalize at build time |
| Platform features | `app` (`PluginAppApi`) | Filesystem, toast, process, hotkeys, audio, store |

Never import `@tauri-apps/*` in plugin code. Use `app.fs`, `app.process`, and other `PluginAppApi` surfaces instead.

## Installation

External plugins add this package as a dev dependency and externalize it at build time:

```bash
npm install --save-dev @cuespark/plugin @cuespark/core
```

For custom Svelte views or dashboard widgets (built-in-style plugins only), also add:

```bash
npm install --save-dev @cuespark/ui
```

At runtime the Cuespark app host resolves `@cuespark/plugin` from the plugin import map. **Do not bundle** `@cuespark/plugin`, `@cuespark/core`, or `@cuespark/ui` into your plugin entry.

The npm package ships `dist/index.js`, but Cuespark always loads the host bundle at runtime. Keep host modules externalized in your Vite or Rollup config.

## Plugin shape

```ts
import type { Plugin } from '@cuespark/plugin';

const plugin: Plugin = (app) => ({
	name: 'My Plugin',
	handlers: [],
	triggers: [],
	menuItems: []
});

export default plugin;
```

The app host dynamically imports your plugin entry from the installed manifest.

## What this package exports

### Plugin contract

- `Plugin`, `PluginRegistration` — entry function and return shape
- `PluginAppApi` — filesystem, audio, process, OAuth, toast, plugins, db, …
- `PluginStore` — per-plugin JSON persistence (`plugin.{key}.json`)
- `PluginPublicApi` — optional API surface for other plugins via `app.plugins.get(key)`

### Actions

- `Action`, `ActionHandler`, `ActionTrigger`
- `HandlerDefinitionProps`, `HandlerExecuteFn`, `HandlerNext`
- `TriggerDefinitionProps`, `TriggerTestFn`, `TriggerValidateFormFn`
- Handler field types (`HandlerFieldDefinition`, `HandlerFieldValue`, one-of variants, …)
- Condition tree types (`ConditionNode`, `Operator`, …)

### Settings and UI schema

- `PluginSettingsFieldDefinition`, `PluginSettingsFieldSectionDefinition`
- `PluginPageDefinition`, `PluginPageBlock`, form block types
- `PluginMenuItemDefinition`, `PluginWidgetDefinition`
- `PluginCustomViewProps` — for Svelte custom views registered by built-in npm plugins

Declarative menu pages are rendered by Cuespark with `@cuespark/ui`. Zip-distributed plugins must use page blocks only; do not pass Svelte components or raw HTML for menu pages.

### Platform types

- Filesystem: `BaseDirectory`, `SeekMode`, `FileHandle` (type), `ReadFileOptions`, `WatchEvent`, …
- Process: `RunProgramOptions`, `ProcessEventContext`
- Lifecycle: `AppLifecycleEvent`, `AppLifecycleContext`
- Core plugin API types: `CorePluginApi`, `VariableScope`, collection types
- Bot command types: `CommandRecord`, `CommandPermissions`, …
- TTS: `LocalTtsVoiceInfo`, `LocalTtsRuntimeInfo`

### Runtime re-exports from `@cuespark/core`

`getFieldValue`, `interpolateVariables`, cron helpers, command parsers, and related types are re-exported so plugin code can use a single import path when convenient.

## Subpath stubs

Type-only subpaths exist for tooling that expects separate entry points:

| Subpath | Purpose |
|---------|---------|
| `@cuespark/plugin/action` | Action-related type stubs |
| `@cuespark/plugin/utils` | Utility type stubs |

Runtime code should import helpers from `@cuespark/core` and `BaseDirectory` / `SeekMode` from `@cuespark/plugin`.

## IDE hover and autocomplete

JSDoc in the source types flows into `dist/index.d.ts` when this package is built. Hover on imports from `@cuespark/plugin` and `@cuespark/core`, and on `app.` methods in handler `execute` functions, to read parameter descriptions and examples without leaving the editor.

## Monorepo development

```bash
pnpm --filter @cuespark/plugin build
pnpm --filter @cuespark/plugin check
pnpm --filter @cuespark/plugin dev
```

When the app API changes, rebuild `@cuespark/plugin` before publishing to npm or syncing the [plugin-starter](https://github.com/cuespark/plugin-starter) template.

## Further reading

- [Plugin getting started](https://docs.cuespark.app/developers/plugin-getting-started)
- [Plugin Authoring API](https://docs.cuespark.app/developers/plugin-api)
- [plugin-starter template](https://github.com/cuespark/plugin-starter/generate) — recommended starting point for external authors
