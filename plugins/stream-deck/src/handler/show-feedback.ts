import { withActionVariables } from '@cuespark/core';
import type { HandlerDefinitionProps, PluginAppApi } from '@cuespark/plugin';

import { emitFeedback } from '../lib/api-bridge';
import { resolveFieldText } from '../lib/get-field-value';
import { streamDeck } from '../lib/instances';
import { aliasField } from './shared';

export function createShowOkHandler(app: PluginAppApi) {
	return {
		name: 'Show OK',
		fields: [aliasField()],
		execute: async (_action, handler, context, next) => {
			const alias = resolveFieldText(handler.fields, 'alias', withActionVariables(context)).trim();
			const payload = streamDeck.buildFeedbackPayload(alias || undefined, {});
			await emitFeedback(app, 'showOk', payload);
			next();
		}
	} satisfies HandlerDefinitionProps;
}

export function createShowAlertHandler(app: PluginAppApi) {
	return {
		name: 'Show Alert',
		fields: [aliasField()],
		execute: async (_action, handler, context, next) => {
			const alias = resolveFieldText(handler.fields, 'alias', withActionVariables(context)).trim();
			const payload = streamDeck.buildFeedbackPayload(alias || undefined, {});
			await emitFeedback(app, 'showAlert', payload);
			next();
		}
	} satisfies HandlerDefinitionProps;
}
