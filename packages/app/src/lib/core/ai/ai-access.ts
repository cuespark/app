import type { App } from '../app.svelte';

import { translate } from '#lib/i18n.js';

/**
 * Callers that may use AI without asking: the app itself (no plugin scope), user scripts
 * (`core`) and the first-party AI and Voice plugins. Like `AUTH_ROUTE_GRANTS`, this trusts the plugin key.
 */
const TRUSTED_ORIGINS = new Set(['app', 'core', 'ai-actions', 'voice']);

/** One open question per plugin; other plugins wait so dialogs don't replace each other. */
const pending = new Map<string, Promise<boolean>>();
let dialogQueue: Promise<unknown> = Promise.resolve();

export function isTrustedAiOrigin(origin: string): boolean {
	return TRUSTED_ORIGINS.has(origin);
}

async function askUser(app: App, origin: string): Promise<boolean> {
	const saved = app.settings.aiPluginAccess[origin];
	if (saved !== undefined) {
		return saved;
	}

	const name = app.plugins.find(origin)?.name ?? origin;
	const allowed = await app.confirm.ask({
		title: translate('Allow {name} to use AI?', { name }),
		description: translate(
			'Every AI request from this plugin spends your daily AI credits. You can change this later on the plugin page.'
		),
		confirmLabel: translate('Allow'),
		cancelLabel: translate("Don't allow")
	});

	await app.settings.setAiPluginAccess(origin, allowed);
	return allowed;
}

/**
 * Whether `origin` (a plugin key) may spend the user's AI credits. Asks once per plugin
 * and remembers the answer in app settings; the plugin page can change it later.
 */
export async function requestAiAccess(app: App, origin: string): Promise<boolean> {
	if (isTrustedAiOrigin(origin)) {
		return true;
	}

	await app.settings.ensureLoaded();
	const saved = app.settings.aiPluginAccess[origin];
	if (saved !== undefined) {
		return saved;
	}

	let request = pending.get(origin);
	if (!request) {
		request = dialogQueue.then(() => askUser(app, origin));
		dialogQueue = request.catch(() => undefined);
		pending.set(origin, request);
		void request.finally(() => pending.delete(origin)).catch(() => undefined);
	}
	return request;
}
