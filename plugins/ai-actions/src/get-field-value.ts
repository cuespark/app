import type { HandlerFieldInstance, HandlerTriggerContext } from '@stream-kit/core';
import type { CorePluginApi, PluginAppApi } from '@stream-kit/plugin';

import {
	contextToVariables,
	getFieldValue as getFieldValueCore,
	interpolateVariables
} from '@stream-kit/core';

export const getFieldValue = getFieldValueCore;

let resolveVariables: (context: HandlerTriggerContext) => Record<string, string> = (context) => ({
	...contextToVariables(context.data),
	...context.actionVariables
});

export function configureFieldValueResolver(app: PluginAppApi): void {
	resolveVariables = (context) => {
		const core = app.plugins.tryGet<CorePluginApi>('core');

		return (
			core?.variables.resolve(context) ?? {
				...contextToVariables(context.data),
				...context.actionVariables
			}
		);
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
