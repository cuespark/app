import type { PluginAppApi } from '@cuespark/plugin';
import type { TriggerDefinitionProps } from '@cuespark/plugin';

import type { OutputStateContext } from '../../contexts';
import { OBS_EVENTS } from '../../lib/event-hub';
import { createTestOutputStateContext } from '../../lib/test-contexts';
import { createOnTest, createSimpleActivate, createDeactivate } from '../../lib/trigger-helpers';
import { subscribeObsEvent } from '../../lib/websocket-setup';

export const createReplayBufferStartedTrigger = (_app: PluginAppApi) =>
	({
		name: 'Replay Buffer Started',
		activate: createSimpleActivate((handler) =>
			subscribeObsEvent<OutputStateContext>(OBS_EVENTS.REPLAY_BUFFER_STARTED, handler)
		),
		onTest: createOnTest(() => createTestOutputStateContext()),
		deactivate: createDeactivate()
	}) satisfies TriggerDefinitionProps;

export const createReplayBufferStoppedTrigger = (_app: PluginAppApi) =>
	({
		name: 'Replay Buffer Stopped',
		activate: createSimpleActivate((handler) =>
			subscribeObsEvent<OutputStateContext>(OBS_EVENTS.REPLAY_BUFFER_STOPPED, handler)
		),
		onTest: createOnTest(() => createTestOutputStateContext()),
		deactivate: createDeactivate()
	}) satisfies TriggerDefinitionProps;

export const createReplayBufferSavedTrigger = (_app: PluginAppApi) =>
	({
		name: 'Replay Saved',
		activate: createSimpleActivate((handler) =>
			subscribeObsEvent<OutputStateContext>(OBS_EVENTS.REPLAY_BUFFER_SAVED, handler)
		),
		onTest: createOnTest(() => createTestOutputStateContext()),
		deactivate: createDeactivate()
	}) satisfies TriggerDefinitionProps;
