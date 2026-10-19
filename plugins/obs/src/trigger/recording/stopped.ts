import type { PluginAppApi } from '@cuespark/plugin';
import type { TriggerDefinitionProps } from '@cuespark/plugin';

import type { OutputStateContext } from '../../contexts';
import { OBS_EVENTS } from '../../lib/event-hub';
import { createTestRecordingStoppedContext } from '../../lib/test-contexts';
import { createOnTest, createSimpleActivate, createDeactivate } from '../../lib/trigger-helpers';
import { subscribeObsEvent } from '../../lib/websocket-setup';

export const createRecordingStoppedTrigger = (_app: PluginAppApi) =>
	({
		name: 'Recording Stopped',
		activate: createSimpleActivate((handler) =>
			subscribeObsEvent<OutputStateContext>(OBS_EVENTS.RECORDING_STOPPED, handler)
		),
		onTest: createOnTest(() => createTestRecordingStoppedContext()),
		deactivate: createDeactivate()
	}) satisfies TriggerDefinitionProps;
