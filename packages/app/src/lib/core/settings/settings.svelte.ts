import {
	clearPluginDevModes,
	getAiPluginAccess,
	getCheckAppUpdatesOnStartup,
	getCheckPluginUpdatesOnStartup,
	getDeveloperMode,
	getOfflineCloudFilesMirror,
	getOfflineCloudFilesMirrorUserId,
	getPluginDevModes,
	removePluginDevMode,
	saveCheckAppUpdatesOnStartup,
	saveCheckPluginUpdatesOnStartup,
	saveDeveloperMode,
	saveOfflineCloudFilesMirror,
	saveOfflineCloudFilesMirrorUserId,
	setAiPluginAccess,
	setPluginDevMode
} from './settings-store';

export class Settings {
	developerMode = $state(false);
	checkPluginUpdatesOnStartup = $state(true);
	checkAppUpdatesOnStartup = $state(true);
	/** Mirror cloud `user_files` to AppData and prefer local paths (device-local, default off). */
	offlineCloudFilesMirror = $state(false);
	/** Last account id used for the offline mirror (kept for logged-out local path reads). */
	offlineCloudFilesMirrorUserId = $state<string | null>(null);
	pluginDevModes = $state<Record<string, boolean>>({});
	/** Per-plugin AI permission (`true` allowed, `false` denied, missing = not asked yet). */
	aiPluginAccess = $state<Record<string, boolean>>({});
	private hasLoaded = false;

	async load(): Promise<void> {
		this.developerMode = await getDeveloperMode();
		this.checkPluginUpdatesOnStartup = await getCheckPluginUpdatesOnStartup();
		this.checkAppUpdatesOnStartup = await getCheckAppUpdatesOnStartup();
		this.offlineCloudFilesMirror = await getOfflineCloudFilesMirror();
		this.offlineCloudFilesMirrorUserId = await getOfflineCloudFilesMirrorUserId();
		this.pluginDevModes = await getPluginDevModes();
		this.aiPluginAccess = await getAiPluginAccess();
		this.hasLoaded = true;
	}

	async ensureLoaded(): Promise<void> {
		if (!this.hasLoaded) {
			await this.load();
		}
	}

	isPluginDevMode(pluginKey: string): boolean {
		return this.developerMode && (this.pluginDevModes[pluginKey] ?? false);
	}

	async setDeveloperMode(enabled: boolean): Promise<void> {
		this.developerMode = enabled;
		await saveDeveloperMode(enabled);

		if (!enabled) {
			this.pluginDevModes = {};
			await clearPluginDevModes();
		}
	}

	async setCheckPluginUpdatesOnStartup(enabled: boolean): Promise<void> {
		this.checkPluginUpdatesOnStartup = enabled;
		await saveCheckPluginUpdatesOnStartup(enabled);
	}

	async setCheckAppUpdatesOnStartup(enabled: boolean): Promise<void> {
		this.checkAppUpdatesOnStartup = enabled;
		await saveCheckAppUpdatesOnStartup(enabled);
	}

	async setOfflineCloudFilesMirror(enabled: boolean): Promise<void> {
		this.offlineCloudFilesMirror = enabled;
		await saveOfflineCloudFilesMirror(enabled);
	}

	async setOfflineCloudFilesMirrorUserId(userId: string | null): Promise<void> {
		this.offlineCloudFilesMirrorUserId = userId;
		await saveOfflineCloudFilesMirrorUserId(userId);
	}

	async setPluginDevMode(pluginKey: string, enabled: boolean): Promise<void> {
		this.pluginDevModes = await setPluginDevMode(pluginKey, enabled);
	}

	/** Allow (`true`) or deny (`false`) a plugin's AI calls, or forget the choice (`null`). */
	async setAiPluginAccess(pluginKey: string, allowed: boolean | null): Promise<void> {
		this.aiPluginAccess = await setAiPluginAccess(pluginKey, allowed);
	}

	async clearPluginDevMode(pluginKey: string): Promise<void> {
		const { [pluginKey]: _removed, ...remaining } = this.pluginDevModes;
		this.pluginDevModes = remaining;
		await removePluginDevMode(pluginKey);
	}
}
