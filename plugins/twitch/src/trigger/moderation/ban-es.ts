import type { PluginAppApi } from '@cuespark/plugin';
import type { TriggerDefinitionProps } from '@cuespark/plugin';

import type { EventSubModerationContext } from '../../contexts';
import { evaluateUserMatch, userMatchCondition } from '../../lib/conditions';
import { subscribeChannelBan } from '../../lib/eventsub-setup';
import { disposeTriggerSubscription, setTriggerSubscription } from '../../lib/subscription';
import { createOnTest, evaluateWith } from '../../lib/trigger-helpers';
import { createTestEventSubModerationContext } from '../../lib/test-contexts';

export const createChannelBanTrigger = (app: PluginAppApi) =>
	({
		name: 'User Banned (EventSub)',
		conditions: [userMatchCondition()],
		validate: (conditions, context) => {
			const { user } = context as EventSubModerationContext;

			return evaluateWith(conditions, context, {
				user: (value) => evaluateUserMatch(user, value)
			});
		},
		activate: (action, trigger) => {
			const unsubscribe = subscribeChannelBan(app, (context) => {
				action.fire(trigger, context);
			});

			setTriggerSubscription(trigger, { dispose: unsubscribe });
		},
		onTest: createOnTest(() => createTestEventSubModerationContext(app)),
		deactivate: (_action, trigger) => {
			disposeTriggerSubscription(trigger);
		}
	}) satisfies TriggerDefinitionProps;
