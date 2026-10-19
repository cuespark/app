import type { PluginAppApi } from '@cuespark/plugin';
import type { TriggerDefinitionProps } from '@cuespark/plugin';

import type { OutputStateContext } from '../../contexts';
import { OBS_EVENTS } from '../../lib/event-hub';
import { createTestOutputStateContext } from '../../lib/test-contexts';
import { createOnTest, createSimpleActivate, createDeactivate } from '../../lib/trigger-helpers';
import { subscribeObsEvent } from '../../lib/websocket-setup';

export const createStreamStoppedTrigger = (_app: PluginAppApi) =>
	({
		name: 'Stream Stopped',
		activate: createSimpleActivate((handler) =>
			subscribeObsEvent<OutputStateContext>(OBS_EVENTS.STREAM_STOPPED, handler)
		),
		onTest: createOnTest(() => createTestOutputStateContext()),
		deactivate: createDeactivate()
	}) satisfies TriggerDefinitionProps;
