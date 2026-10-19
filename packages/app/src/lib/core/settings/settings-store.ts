import { LazyStore } from '@tauri-apps/plugin-store';

const LOCALE_KEY = 'locale';
const THEME_KEY = 'theme';
const DEVELOPER_MODE_KEY = 'developerMode';
const PLUGIN_DEV_MODE_KEY = 'pluginDevMode';
const CHECK_PLUGIN_UPDATES_KEY = 'checkPluginUpdatesOnStartup';
const CHECK_APP_UPDATES_KEY = 'checkAppUpdatesOnStartup';
const OFFLINE_CLOUD_FILES_MIRROR_KEY = 'offlineCloudFilesMirror';
const OFFLINE_CLOUD_FILES_MIRROR_USER_KEY = 'offlineCloudFilesMirrorUserId';
const CONFIG_SYNC_OWNER_USER_KEY = 'configSyncOwnerUserId';
const AI_PLUGIN_ACCESS_KEY = 'aiPluginAccess';

const store = new LazyStore('app.settings.json');

export async function getSavedLocale(): Promise<string | undefined> {
	return store.get<string>(LOCALE_KEY);
}

export async function saveLocale(locale: string): Promise<void> {
	await store.set(LOCALE_KEY, locale);
}

export type ThemeMode = 'light' | 'dark';

export async function getSavedTheme(): Promise<ThemeMode | undefined> {
	const value = await store.get<string>(THEME_KEY);
	return value === 'light' || value === 'dark' ? value : undefined;
}

export async function saveTheme(mode: ThemeMode): Promise<void> {
	await store.set(THEME_KEY, mode);
}

export async function getDeveloperMode(): Promise<boolean> {
	return (await store.get<boolean>(DEVELOPER_MODE_KEY)) ?? false;
}

export async function saveDeveloperMode(enabled: boolean): Promise<void> {
	await store.set(DEVELOPER_MODE_KEY, enabled);
}

export async function getPluginDevModes(): Promise<Record<string, boolean>> {
	return (await store.get<Record<string, boolean>>(PLUGIN_DEV_MODE_KEY)) ?? {};
}

// LazyStore persists the whole map, so concurrent toggles would otherwise
// read-modify-write the same object and clobber each other. Serialize them.
let devModeWriteQueue: Promise<unknown> = Promise.resolve();

export async function setPluginDevMode(
	pluginKey: string,
	enabled: boolean
): Promise<Record<string, boolean>> {
	const run = devModeWriteQueue.then(async () => {
		const modes = await getPluginDevModes();

		if (enabled) {
			modes[pluginKey] = true;
		} else {
			delete modes[pluginKey];
		}

		await store.set(PLUGIN_DEV_MODE_KEY, modes);

		return modes;
	});

	devModeWriteQueue = run.catch(() => undefined);

	return run;
}

export async function clearPluginDevModes(): Promise<void> {
	await store.set(PLUGIN_DEV_MODE_KEY, {});
}

export async function removePluginDevMode(pluginKey: string): Promise<void> {
	await setPluginDevMode(pluginKey, false);
}

export async function getCheckPluginUpdatesOnStartup(): Promise<boolean> {
	return (await store.get<boolean>(CHECK_PLUGIN_UPDATES_KEY)) ?? true;
}

export async function saveCheckPluginUpdatesOnStartup(enabled: boolean): Promise<void> {
	await store.set(CHECK_PLUGIN_UPDATES_KEY, enabled);
}

export async function getCheckAppUpdatesOnStartup(): Promise<boolean> {
	return (await store.get<boolean>(CHECK_APP_UPDATES_KEY)) ?? true;
}

export async function saveCheckAppUpdatesOnStartup(enabled: boolean): Promise<void> {
	await store.set(CHECK_APP_UPDATES_KEY, enabled);
}

/** Device-local: mirror cloud media into AppData and prefer local paths at playback. Default off. */
export async function getOfflineCloudFilesMirror(): Promise<boolean> {
	return (await store.get<boolean>(OFFLINE_CLOUD_FILES_MIRROR_KEY)) ?? false;
}

export async function saveOfflineCloudFilesMirror(enabled: boolean): Promise<void> {
	await store.set(OFFLINE_CLOUD_FILES_MIRROR_KEY, enabled);
}

/** Last account whose offline cache should stay readable while signed out. */
export async function getOfflineCloudFilesMirrorUserId(): Promise<string | null> {
	const value = await store.get<string>(OFFLINE_CLOUD_FILES_MIRROR_USER_KEY);
	return typeof value === 'string' && value.trim() ? value.trim() : null;
}

export async function saveOfflineCloudFilesMirrorUserId(userId: string | null): Promise<void> {
	if (userId && userId.trim()) {
		await store.set(OFFLINE_CLOUD_FILES_MIRROR_USER_KEY, userId.trim());
		return;
	}
	await store.delete(OFFLINE_CLOUD_FILES_MIRROR_USER_KEY);
}

/** Account the local synced data belongs to; `null` until the first successful sync. */
export async function getConfigSyncOwnerUserId(): Promise<string | null> {
	const value = await store.get<string>(CONFIG_SYNC_OWNER_USER_KEY);
	return typeof value === 'string' && value ? value : null;
}

export async function saveConfigSyncOwnerUserId(userId: string): Promise<void> {
	await store.set(CONFIG_SYNC_OWNER_USER_KEY, userId);
}

/** Per-plugin AI permission: `true` allowed, `false` denied, missing = not asked yet. */
export async function getAiPluginAccess(): Promise<Record<string, boolean>> {
	return (await store.get<Record<string, boolean>>(AI_PLUGIN_ACCESS_KEY)) ?? {};
}

let aiAccessWriteQueue: Promise<unknown> = Promise.resolve();

/** Sets (`true`/`false`) or forgets (`null`) a plugin's AI permission. Writes are serialized. */
export async function setAiPluginAccess(
	pluginKey: string,
	allowed: boolean | null
): Promise<Record<string, boolean>> {
	const run = aiAccessWriteQueue.then(async () => {
		const access = await getAiPluginAccess();

		if (allowed === null) {
			delete access[pluginKey];
		} else {
			access[pluginKey] = allowed;
		}

		await store.set(AI_PLUGIN_ACCESS_KEY, access);

		return access;
	});

	aiAccessWriteQueue = run.catch(() => undefined);

	return run;
}
