import type { PluginAppApi } from '@cuespark/plugin';
import type { TriggerDefinitionProps } from '@cuespark/plugin';

import { subscribeStreamOffline } from '../../lib/eventsub-setup';
import { disposeTriggerSubscription, setTriggerSubscription } from '../../lib/subscription';
import { createTestStreamContext } from '../../lib/test-contexts';
import { createOnTest } from '../../lib/trigger-helpers';

export const createStreamOfflineTrigger = (app: PluginAppApi) =>
	({
		name: 'Stream Offline',
		activate: (action, trigger) => {
			const unsubscribe = subscribeStreamOffline(app, (context) => {
				action.fire(trigger, context);
			});

			setTriggerSubscription(trigger, { dispose: unsubscribe });
		},
		onTest: createOnTest(() => createTestStreamContext(app)),
		deactivate: (_action, trigger) => {
			disposeTriggerSubscription(trigger);
		}
	}) satisfies TriggerDefinitionProps;
