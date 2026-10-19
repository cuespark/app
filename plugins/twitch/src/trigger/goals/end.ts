import type { PluginAppApi } from '@cuespark/plugin';
import type { TriggerDefinitionProps } from '@cuespark/plugin';

import { subscribeGoalEnd } from '../../lib/eventsub-setup';
import { disposeTriggerSubscription, setTriggerSubscription } from '../../lib/subscription';
import { createTestGoalContext } from '../../lib/test-contexts';
import { createOnTest } from '../../lib/trigger-helpers';

export const createGoalEndTrigger = (app: PluginAppApi) =>
	({
		name: 'Goal End',
		activate: (action, trigger) => {
			const unsubscribe = subscribeGoalEnd(app, (context) => {
				action.fire(trigger, context);
			});

			setTriggerSubscription(trigger, { dispose: unsubscribe });
		},
		onTest: createOnTest(() => createTestGoalContext(app)),
		deactivate: (_action, trigger) => {
			disposeTriggerSubscription(trigger);
		}
	}) satisfies TriggerDefinitionProps;
