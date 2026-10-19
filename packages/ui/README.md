# @cuespark/ui

Shared Svelte 5 UI primitives for Cuespark.

The app uses this package to render first-party screens and declarative plugin menu pages. Plugin menu page authors should define page schemas from `@cuespark/plugin`; Cuespark renders those schemas with these components.

## Installation (plugin authors)

Add as a **dev dependency** when you build custom Svelte views or dashboard widgets. Zip plugins that use declarative page blocks only do not need this package.

```bash
npm install --save-dev @cuespark/ui @cuespark/plugin @cuespark/core
```

At runtime Cuespark resolves `@cuespark/ui` from the plugin host import map (`/plugin-host/@cuespark/ui/*`). **Do not bundle** `@cuespark/ui` into your plugin entry. Externalize it in your Vite or Rollup config alongside `svelte`, `@cuespark/plugin`, and `@cuespark/core`.

Match the npm version to the Cuespark app version you target so types align with the host bundles.

## App Usage

```svelte
<script lang="ts">
	import { Button, Container, Heading, tooltip, tooltipSnippet } from '@cuespark/ui';
</script>

<Container size="md" class="py-8">
	<Heading level={1} subTitle="Rendered by Cuespark">
		Hello
	</Heading>

	<Button {@attach tooltip('App-owned UI')}>Click me</Button>
	<Button {@attach tooltip(() => tooltipSnippet(details, item))}>Details</Button>
</Container>
```

## Plugin Page Usage

Plugins do not pass Svelte components or HTML for menu pages. They provide declarative page definitions:

```ts
import type { Plugin } from '@cuespark/plugin';

const plugin: Plugin = (app) => ({
	name: 'Hello World',
	menuItems: [
		{
			title: 'Hello World',
			icon: 'ri:hand-heart-line',
			page: {
				title: 'Hello World',
				blocks: [{ type: 'text', text: 'Rendered by Cuespark.' }]
			}
		}
	]
});

export default plugin;
```

## Plugin custom views

Built-in-style plugins with `customViews` or dashboard widgets can import Svelte components:

```svelte
<script lang="ts">
	import { Button } from '@cuespark/ui/button';
	import { Container } from '@cuespark/ui/container';
	import type { PluginCustomViewProps } from '@cuespark/plugin';

	let { app }: PluginCustomViewProps = $props();
</script>

<Container size="md" class="px-6 py-6">
	<Button onclick={() => app.toast.create({ title: 'Hello' })}>Click me</Button>
</Container>
```

External zip plugins cannot register `customViews`; they use declarative page blocks instead.

## Notes

- Components assume the Cuespark Tailwind theme is present in the host app.
- This package must not import from `@cuespark/app`, `#lib`, SvelteKit routes, app stores, app i18n, or Tauri APIs.
- Plugin menu pages must not use raw HTML, `{@html}`, or plugin-provided Svelte components.
- Page block types and the generic `PageBlocks` renderer live in `@cuespark/ui/blocks`.
- Button blocks may define an `onClick` handler; the plugin controls that callback.
