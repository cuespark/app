import type { PluginAppApi } from '@cuespark/plugin';

import { getApp, tryGetApp } from '#lib/core/registry.js';

export function resolveApp(prop?: PluginAppApi): PluginAppApi {
	if (prop) {
		return prop;
	}

	const app = tryGetApp();

	if (app) {
		return app as unknown as PluginAppApi;
	}

	return getApp() as unknown as PluginAppApi;
}
