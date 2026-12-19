import type { HandlerFieldInstance, HandlerTriggerContext } from '@cuespark/core';
import type { CorePluginApi, PluginAppApi } from '@cuespark/plugin';

import { getFieldValue as getFieldValueCore, interpolateVariables } from '@cuespark/core';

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

/** Replace `{variable}` placeholders in free text, for example key-value list values. */
export function interpolateText(value: string, context: HandlerTriggerContext): string {
	return interpolateVariables(value, resolveVariables(context));
}
