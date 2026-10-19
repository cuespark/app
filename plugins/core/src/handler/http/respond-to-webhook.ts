import type { HandlerDefinitionProps, WebhookResponse } from '@stream-kit/plugin';

import { getFieldValue, resolveFieldText } from '../../get-field-value';
import type { CorePluginContext } from '../../lib/core-context';
import { resolveKeyValueField } from '../../lib/resolve-key-value-field';
import { webhookSelectItems } from '../../lib/webhooks/select-items';

function readStatus(value: string | undefined): number {
	const status = Number.parseInt(value?.trim() ?? '', 10);

	return status >= 100 && status <= 599 ? status : 200;
}

/** The request that started this action, when it came from the selected webhook. */
function getTriggerRespond(
	data: unknown,
	webhookId: string
): ((response: WebhookResponse) => void) | undefined {
	if (!data || typeof data !== 'object') {
		return undefined;
	}

	const { webhookId: sourceId, respond } = data as { webhookId?: unknown; respond?: unknown };

	return sourceId === webhookId && typeof respond === 'function'
		? (respond as (response: WebhookResponse) => void)
		: undefined;
}

export const createRespondToWebhookHandler = ({ variables, webhooks }: CorePluginContext) =>
	({
		name: 'Respond to webhook',
		fields: [
			{
				type: 'select',
				name: 'Webhook',
				placeholder: 'Select a webhook',
				description:
					'Answers the request that started this action, or else the oldest request still waiting on this webhook. Only webhooks set to wait for a response keep the caller waiting.',
				required: true,
				items: () => webhookSelectItems(webhooks)
			},
			{
				type: 'text',
				name: 'Status',
				placeholder: '200'
			},
			{
				type: 'key-value-list',
				name: 'Headers',
				keyPlaceholder: 'Content-Type',
				valuePlaceholder: 'application/json'
			},
			{
				type: 'json',
				name: 'Body',
				placeholder: '{"ok":true,"status":"{httpStatus}"}'
			}
		],
		execute: async (_action, handler, context, next) => {
			const webhookId = getFieldValue(handler.fields, 'webhook');

			if (typeof webhookId !== 'string' || !webhookId) {
				next();
				return;
			}

			const response: WebhookResponse = {
				status: readStatus(resolveFieldText(variables, handler.fields, 'status', context)),
				headers: resolveKeyValueField(variables, handler.fields, 'headers', context, {
					resolveValues: true
				}),
				body: resolveFieldText(variables, handler.fields, 'body', context) ?? ''
			};

			const respond = getTriggerRespond(context.data, webhookId);

			if (respond) {
				respond(response);
			} else if (!webhooks.respondToOldest(webhookId, response)) {
				console.warn('Respond to webhook: no request is waiting on this webhook.');
			}

			next();
		}
	}) satisfies HandlerDefinitionProps;
