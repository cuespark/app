import type { GitHubClient } from './api-client';
import type { HandlerFieldInstance, HandlerTriggerContext, PluginAppApi } from '@cuespark/plugin';

import { resolveFieldText } from '../get-field-value';
import { tryGetGitHub } from './plugin-api';

/** The GitHub client, or `undefined` after telling the user GitHub isn't connected. */
export function requireClient(app: PluginAppApi): GitHubClient | undefined {
	const client = tryGetGitHub(app)?.client;

	if (!client) {
		app.toast.create({
			id: 'github-not-connected',
			title: app.i18n.translate('GitHub is not connected'),
			description: app.i18n.translate(
				'Connect your GitHub account in the GitHub plugin settings.'
			),
			variant: 'warning'
		});
	}

	return client;
}

export function reportHandlerError(app: PluginAppApi, title: string, error: unknown): void {
	console.error(`[github] ${title}`, error);
	app.toast.create({
		title: app.i18n.translate('GitHub: {action} failed', { action: title }),
		description: error instanceof Error ? error.message : String(error),
		variant: 'error'
	});
}

export function resolveText(
	fields: HandlerFieldInstance[],
	key: string,
	context: HandlerTriggerContext
): string {
	return resolveFieldText(fields, key, context)?.trim() ?? '';
}

/** `owner/name`, with a leading `https://github.com/` removed. */
export function resolveRepository(
	fields: HandlerFieldInstance[],
	context: HandlerTriggerContext
): string {
	return resolveText(fields, 'repository', context)
		.replace(/^https:\/\/github\.com\//i, '')
		.replace(/\/+$/, '');
}

/** Issue or pull request number; accepts `42`, `#42` or a GitHub URL. */
export function resolveNumber(
	fields: HandlerFieldInstance[],
	key: string,
	context: HandlerTriggerContext
): number | undefined {
	const match = resolveText(fields, key, context).match(/(\d+)\/?$/);
	const value = match ? Number(match[1]) : NaN;

	return Number.isInteger(value) && value > 0 ? value : undefined;
}

/** Comma- or newline-separated list, without empty entries. */
export function resolveList(
	fields: HandlerFieldInstance[],
	key: string,
	context: HandlerTriggerContext
): string[] {
	return resolveText(fields, key, context)
		.split(/[,\n]/)
		.map((entry) => entry.trim().replace(/^@/, ''))
		.filter(Boolean);
}

export function setOutputs(context: HandlerTriggerContext, outputs: Record<string, unknown>): void {
	context.actionVariables ??= {};

	for (const [key, value] of Object.entries(outputs)) {
		context.actionVariables[key] = value == null ? '' : String(value);
	}
}
