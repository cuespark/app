import { overlayTsContent, viteBuildConfig, viteWsProxyConfig } from './shared';

export function litScaffold(slug: string, overlayId: string) {
	const packageJson = JSON.stringify(
		{
			name: slug,
			private: true,
			version: '0.0.0',
			type: 'module',
			scripts: {
				dev: 'vite',
				build: 'vite build',
				preview: 'vite preview'
			},
			dependencies: {
				lit: '^3.3.3'
			},
			devDependencies: {
				typescript: '~6.0.3',
				vite: '^8.3.2'
			}
		},
		null,
		2
	);

	return [
		{ path: 'package.json', content: `${packageJson}\n` },
		{
			path: 'vite.config.ts',
			content: `import { defineConfig } from 'vite';

export default defineConfig({
	${viteBuildConfig()}
	server: {
${viteWsProxyConfig()}
	}
});
`
		},
		{
			path: 'tsconfig.json',
			content: `${JSON.stringify(
				{
					compilerOptions: {
						target: 'ESNext',
						module: 'ESNext',
						moduleResolution: 'bundler',
						experimentalDecorators: true,
						useDefineForClassFields: false,
						strict: true,
						skipLibCheck: true,
						noEmit: true,
						types: ['vite/client']
					},
					include: ['src']
				},
				null,
				2
			)}\n`
		},
		{
			path: 'index.html',
			content: `<!DOCTYPE html>
<html lang="en">
	<head>
		<meta charset="UTF-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1.0" />
		<title>Cuespark Overlay</title>
		<style>html, body { margin: 0; width: 100%; height: 100%; background: transparent; overflow: hidden; }</style>
	</head>
	<body>
		<cuespark-overlay></cuespark-overlay>
		<script type="module" src="/src/main.ts"></script>
	</body>
</html>
`
		},
		{
			path: 'src/overlay.ts',
			content: overlayTsContent(overlayId)
		},
		{
			path: 'src/main.ts',
			content: `import './overlay-app';
`
		},
		{
			path: 'src/overlay-app.ts',
			content: `import { css, html, LitElement } from 'lit';
import { customElement, state } from 'lit/decorators.js';

import { connectOverlay } from './overlay';

@customElement('cuespark-overlay')
export class CuesparkOverlay extends LitElement {
	@state()
	private lastEvent = 'Waiting for events…';

	connectedCallback(): void {
		super.connectedCallback();

		connectOverlay({
			event: (payload) => {
				this.lastEvent = JSON.stringify(payload);
			}
		});
	}

	render() {
		return html\`
			<main>
				<p>Overlay ready. Edit <code>src/overlay-app.ts</code> to customize.</p>
				<p>Overlay ID: ${overlayId}</p>
				<p>\${this.lastEvent}</p>
			</main>
		\`;
	}

	static styles = css\`
		:host {
			display: block;
			font-family: system-ui, sans-serif;
		}

		main {
			padding: 1rem;
		}

		code {
			font-family: ui-monospace, monospace;
		}
	\`;
}

declare global {
	interface HTMLElementTagNameMap {
		'cuespark-overlay': CuesparkOverlay;
	}
}
`
		}
	];
}
