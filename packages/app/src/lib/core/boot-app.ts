import { initDb, runRegisteredPluginMigrations } from '#db';

import { app } from './app-init';
import { installDebugTrace, trace } from './debug-trace';
import { registerBuiltinDashboardWidgets } from './dashboard/register-builtin-widgets';
import { linkWorkspaceDevPlugins } from './plugins/plugin-dev-link';
import { initPluginDevWatcher, syncPluginDevWatchers } from './plugins/plugin-dev-watcher';
import { discoverAndLoadInstalledPlugins, installBundledPlugins } from './plugins/plugin-loader';

let bootPromise: Promise<void> | null = null;

export function bootApp(): Promise<void> {
	if (!bootPromise) {
		// Cache only a resolved boot so a failed boot can be retried instead of
		// permanently returning the same rejected promise.
		bootPromise = runBoot().catch((error) => {
			bootPromise = null;
			throw error;
		});
	}

	return bootPromise;
}

async function runBoot(): Promise<void> {
	installDebugTrace();
	await app.theme.load();
	await initDb();
	registerBuiltinDashboardWidgets();
	await app.auth.boot();

	if (import.meta.env.DEV) {
		await linkWorkspaceDevPlugins(import.meta.env.VITE_CUESPARK_WORKSPACE_ROOT);
	} else {
		await installBundledPlugins(app);
	}

	await discoverAndLoadInstalledPlugins(app);

	// Plugins register their migrations during `app.use`, so run them only after
	// every plugin has been loaded and before any plugin touches the database.
	await runRegisteredPluginMigrations();

	// Cloud restore must finish (or be skipped) before plugin onLoad awaits
	// waitForConfigSync — otherwise boot hangs forever on firstSyncComplete.
	app.configSync.start();
	await app.configSync.firstSyncComplete;

	await app.plugins.load(app);
	await app.dashboard.load();
	await app.boot();
	await app.overlay.init(app);
	await app.actionQueues.load();
	// TEMPORARY diagnostics: queue state every minute.
	setInterval(() => {
		for (const line of app.actionQueues.describeAll()) {
			trace('heartbeat', line);
		}
	}, 60_000);
	await app.actions.load();
	await app.plugins.ready(app);
	await app.apiServer.init(app);
	app.lifecycle.emitStarted();
	await app.settings.load();

	const { startCloudFileMigration } = await import('./user-files/cloud-file-migration');
	startCloudFileMigration(app);
	app.userFiles.cache.start();
	app.auth.onChange((user) => {
		if (!user) {
			app.userFiles.clearFileToken();
			return;
		}
		// Fresh session: drop any cached token or failure backoff from the previous one.
		app.userFiles.clearFileToken();
		void app.userFiles.ensureFileToken().catch(() => undefined);
		void app.userFiles.syncCache();
	});
	if (app.auth.isAuthenticated) {
		void app.userFiles.ensureFileToken().catch(() => undefined);
		void app.userFiles.syncCache();
	}

	if (app.settings.checkPluginUpdatesOnStartup) {
		const { pluginUpdates } = await import('./plugins/plugin-updates.svelte');
		void pluginUpdates.check(true);
	}

	await initPluginDevWatcher();
	await syncPluginDevWatchers(app);
}
