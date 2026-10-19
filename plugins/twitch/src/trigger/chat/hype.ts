import type { PluginAppApi } from '@cuespark/plugin';
import type { TriggerDefinitionProps } from '@cuespark/plugin';

import type { HypeChatContext } from '../../contexts';
import { evaluateMinNumber, minNumberCondition } from '../../lib/conditions';
import { subscribeMessages } from '../../lib/irc-setup';
import { disposeTriggerSubscription, setTriggerSubscription } from '../../lib/subscription';
import { createOnTest, evaluateWith } from '../../lib/trigger-helpers';
import { createTestHypeChatContext } from '../../lib/test-contexts';

export const createHypeChatTrigger = (app: PluginAppApi) =>
	({
		name: 'Hype Chat',
		conditions: [minNumberCondition('minAmount', 'Minimum Amount')],
		validate: (conditions, context) => {
			const { amount } = context as HypeChatContext;

			return evaluateWith(conditions, context, {
				minAmount: (value) => evaluateMinNumber(amount, value)
			});
		},
		activate: (action, trigger) => {
			const unsubscribe = subscribeMessages(
				app,
				(context) => context.msg.isHypeChat,
				(context) => {
					action.fire(trigger, {
						...context,
						amount: context.msg.hypeChatLocalizedAmount ?? 0
					});
				}
			);

			setTriggerSubscription(trigger, { dispose: unsubscribe });
		},
		onTest: createOnTest(() => createTestHypeChatContext(app)),
		deactivate: (_action, trigger) => {
			disposeTriggerSubscription(trigger);
		}
	}) satisfies TriggerDefinitionProps;
