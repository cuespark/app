import type { PluginAppApi } from '@cuespark/plugin';
import type { TriggerDefinitionProps } from '@cuespark/plugin';

import { subscribeGoalBegin } from '../../lib/eventsub-setup';
import { disposeTriggerSubscription, setTriggerSubscription } from '../../lib/subscription';
import { createTestGoalContext } from '../../lib/test-contexts';
import { createOnTest } from '../../lib/trigger-helpers';

export const createGoalBeginTrigger = (app: PluginAppApi) =>
	({
		name: 'Goal Begin',
		activate: (action, trigger) => {
			const unsubscribe = subscribeGoalBegin(app, (context) => {
				action.fire(trigger, context);
			});

			setTriggerSubscription(trigger, { dispose: unsubscribe });
		},
		onTest: createOnTest(() => createTestGoalContext(app)),
		deactivate: (_action, trigger) => {
			disposeTriggerSubscription(trigger);
		}
	}) satisfies TriggerDefinitionProps;
