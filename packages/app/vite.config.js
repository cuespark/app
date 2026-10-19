import path from 'node:path';
import { fileURLToPath } from 'node:url';

import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv } from 'vite';

const workspaceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const appRoot = path.dirname(fileURLToPath(import.meta.url));

const host = process.env.TAURI_DEV_HOST;
// Set by `scripts/tauri-dev.mjs` when 1420 is taken; Tauri's devUrl is overridden to match.
const devPort = Number(process.env.CUESPARK_DEV_PORT) || 1420;

const PRODUCTION_PUBLIC_ENV = {
	PUBLIC_POCKETBASE_URL: 'https://api.cuespark.app',
	PUBLIC_SITE_URL: 'https://cuespark.app'
};

/**
 * Release / `tauri build` must bake production hosts — never localhost from `.env`.
 * @param {string} mode
 * @param {'build' | 'serve'} command
 */
function assertProductionPublicEnv(mode, command) {
	if (command !== 'build' || mode !== 'production') {
		return;
	}

	const env = loadEnv(mode, appRoot, '');
	for (const [key, expected] of Object.entries(PRODUCTION_PUBLIC_ENV)) {
		const value = (env[key] ?? '').trim().replace(/\/$/, '');
		const expectedNormalized = expected.replace(/\/$/, '');
		if (value !== expectedNormalized) {
			throw new Error(
				`[vite] ${key} must be "${expected}" for production builds (got "${env[key] ?? ''}"). ` +
					`Check packages/app/.env.production — local .env localhost values must not ship in Tauri releases.`
			);
		}
	}
}

// https://vite.dev/config/
export default defineConfig(({ mode, command }) => {
	assertProductionPublicEnv(mode, command);

	return {
		plugins: [
			tailwindcss(),
			sveltekit({
				preprocess: vitePreprocess(),
				// Tauri doesn't have a Node.js server to do proper SSR
				// so we use adapter-static with a fallback to index.html to put the site in SPA mode
				// See: https://svelte.dev/docs/kit/single-page-apps
				// See: https://v2.tauri.app/start/frontend/sveltekit/ for more info
				adapter: adapter({ fallback: 'index.html' }),
				compilerOptions: { experimental: { async: true } }
			})
		],
		define: {
			'import.meta.env.VITE_CUESPARK_WORKSPACE_ROOT': JSON.stringify(workspaceRoot)
		},
		// Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
		//
		// 1. prevent Vite from obscuring rust errors
		clearScreen: false,

		// 2. tauri expects the port from devUrl, fail if that port is not available
		server: {
			port: devPort,
			strictPort: true,
			host: host || false,
			hmr: host ? { protocol: 'ws', host, port: devPort + 1 } : undefined,
			fs: {
				allow: [workspaceRoot]
			},
			watch: {
				// 3. tell Vite to ignore watching `src-tauri`
				ignored: ['**/src-tauri/**']
			}
		},
		optimizeDeps: {
			include: [
				'monaco-editor',
				'monaco-editor/editor/editor.worker',
				'monaco-editor/language/typescript/ts.worker',
				'monaco-editor/language/json/json.worker',
				'monaco-editor/language/css/css.worker',
				'monaco-editor/language/html/html.worker',
				'@dnd-kit-svelte/svelte',
				'@dnd-kit-svelte/svelte/sortable',
				'@dnd-kit/helpers',
				'@lezer/highlight',
				'@codemirror/lint',
				'codemirror-lang-svelte',
				'@codemirror/language',
				'prettier/standalone',
				'prettier/plugins/babel',
				'prettier/plugins/estree',
				'prettier/plugins/typescript',
				'prettier/plugins/html',
				'prettier/plugins/postcss',
				'prettier-plugin-svelte/browser',
				'highlight.js/lib/core',
				'highlight.js/lib/languages/javascript',
				'highlight.js/lib/languages/typescript',
				'highlight.js/lib/languages/json'
			],
			exclude: ['svelte-language-server-web']
		},
		worker: {
			format: 'es'
		},
		ssr: {
			noExternal: ['@cuespark/app', '@cuespark/ui', '@cuespark/script-api']
		}
	};
});
