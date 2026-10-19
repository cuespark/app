import type { CorePluginApi, PluginAppApi } from '@cuespark/plugin';
import {
	getFieldValue as getFieldValueCore,
	interpolateVariables,
	resolveOneOfFieldText as resolveOneOfFieldTextCore,
	type HandlerFieldInstance,
	type HandlerTriggerContext
} from '@cuespark/core';

import { contextToVariables } from './lib/variables';

export const getFieldValue = getFieldValueCore;

let resolveVariables: (context: HandlerTriggerContext) => Record<string, string> = (context) =>
	contextToVariables(context.data);

export function configureFieldValueResolver(app: PluginAppApi): void {
	resolveVariables = (context) => {
		const core = app.plugins.tryGet<CorePluginApi>('core');

		return core?.variables.resolve(context) ?? contextToVariables(context.data);
	};
}

/** Trigger data plus global, user and action variables for `{variable}` interpolation. */
export function resolveContextVariables(context: HandlerTriggerContext): Record<string, string> {
	return resolveVariables(context);
}

export function resolveFieldText(
	fields: HandlerFieldInstance[],
	key: string,
	context: HandlerTriggerContext
): string | undefined {
	const value = getFieldValue(fields, key);

	if (typeof value !== 'string') {
		return undefined;
	}

	return interpolateVariables(value, resolveVariables(context));
}

export function resolveOneOfFieldText(
	fields: HandlerFieldInstance[],
	key: string,
	context: HandlerTriggerContext
): string | undefined {
	return resolveOneOfFieldTextCore(fields, key, context, resolveVariables);
}
