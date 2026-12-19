// Copies every built first-party plugin (workspace `plugins/*`) into `src-tauri/bundled-plugins`,
// which Tauri ships as a resource. On startup the app installs them into the user's plugin
// directory (see `install_bundled_plugins` in src-tauri/src/plugins.rs).
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const workspaceRoot = path.resolve(appRoot, '../..');
const pluginsDir = path.join(workspaceRoot, 'plugins');
const outDir = path.join(appRoot, 'src-tauri/bundled-plugins');

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
// Keeps the resource directory present for `tauri dev` and fresh checkouts.
writeFileSync(path.join(outDir, '.gitkeep'), '');

const bundled = [];

for (const entry of readdirSync(pluginsDir, { withFileTypes: true })) {
	if (!entry.isDirectory()) {
		continue;
	}

	const pluginRoot = path.join(pluginsDir, entry.name);
	const manifestPath = path.join(pluginRoot, 'manifest.json');

	if (!existsSync(manifestPath)) {
		continue;
	}

	const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
	const entryPath = path.join(pluginRoot, manifest.entry);

	if (!existsSync(entryPath)) {
		throw new Error(
			`First-party plugin "${manifest.key}" is not built (missing ${manifest.entry}). Run pnpm build:packages first.`
		);
	}

	const destination = path.join(outDir, manifest.key);
	mkdirSync(destination, { recursive: true });
	cpSync(manifestPath, path.join(destination, 'manifest.json'));

	const entryDir = path.dirname(manifest.entry);
	if (entryDir === '.') {
		cpSync(entryPath, path.join(destination, manifest.entry));
	} else {
		cpSync(path.join(pluginRoot, entryDir), path.join(destination, entryDir), { recursive: true });
	}

	bundled.push(`${manifest.key}@${manifest.version}`);
}

console.log(`Bundled ${bundled.length} first-party plugins → ${outDir}\n  ${bundled.join('\n  ')}`);
