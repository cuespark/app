import type { Action, ActionTrigger, TriggerDefinitionProps } from '@stream-kit/plugin';

import type { WebhookEventContext } from '../contexts';
import { createOnTest, evaluateWith } from '../lib/trigger-helpers';
import { disposeTriggerSubscription, setTriggerSubscription } from '../lib/subscription';
import { createTestWebhookContext } from '../lib/test-contexts';
import { findConditionSelectValue } from '../lib/trigger-condition';
import {
	evaluateWebhookJsonField,
	evaluateWebhookMethod,
	webhookJsonFieldCondition,
	webhookMethodCondition,
	webhookSelectCondition
} from '../lib/webhook-conditions';
import { webhookSelectItems } from '../lib/webhooks/select-items';
import type { Webhooks } from '../lib/webhooks/webhooks.svelte';

export function createWebhookTrigger(webhooks: Webhooks) {
	return {
		name: 'Webhook',
		conditions: [
			webhookSelectCondition(() => webhookSelectItems(webhooks)),
			webhookMethodCondition(),
			webhookJsonFieldCondition()
		],
		validate: (conditions, context) => {
			const ctx = context as WebhookEventContext;

			return evaluateWith(conditions, context, {
				webhook: (value) => typeof value !== 'string' || !value || value === ctx.webhookId,
				method: (value) => evaluateWebhookMethod(ctx.webhookMethod, value),
				'json-field': (value) => evaluateWebhookJsonField(ctx.webhookBody, value)
			});
		},
		activate: (action: Action, trigger: ActionTrigger) => {
			disposeTriggerSubscription(trigger);

			const webhookId = findConditionSelectValue(trigger.conditions, 'webhook');

			if (!webhookId) {
				return;
			}

			const unsubscribe = webhooks.subscribe(webhookId, (context) => {
				action.fire(trigger, context);
			});

			setTriggerSubscription(trigger, { dispose: unsubscribe });
		},
		deactivate: (_action: Action, trigger: ActionTrigger) => {
			disposeTriggerSubscription(trigger);
		},
		onTest: createOnTest(() => createTestWebhookContext())
	} satisfies TriggerDefinitionProps;
}
