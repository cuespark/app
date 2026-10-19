import type { PluginAppApi } from '@cuespark/plugin';
import type { TriggerDefinitionProps } from '@cuespark/plugin';

import { subscribePredictionBegin } from '../../lib/eventsub-setup';
import { disposeTriggerSubscription, setTriggerSubscription } from '../../lib/subscription';
import { createTestPredictionContext } from '../../lib/test-contexts';
import { createOnTest } from '../../lib/trigger-helpers';

export const createPredictionBeginTrigger = (app: PluginAppApi) =>
	({
		name: 'Prediction Begin',
		activate: (action, trigger) => {
			const unsubscribe = subscribePredictionBegin(app, (context) => {
				action.fire(trigger, context);
			});

			setTriggerSubscription(trigger, { dispose: unsubscribe });
		},
		onTest: createOnTest(() => createTestPredictionContext(app)),
		deactivate: (_action, trigger) => {
			disposeTriggerSubscription(trigger);
		}
	}) satisfies TriggerDefinitionProps;
