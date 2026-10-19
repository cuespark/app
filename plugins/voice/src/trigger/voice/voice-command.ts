import type { VoiceCommandContext } from '../../contexts';
import type { CommandHub } from '../../lib/command-hub';
import type { TriggerDefinitionProps } from '@stream-kit/plugin';

import { createTestVoiceCommandContext } from '../../lib/test-contexts';
import { validateVoiceContext, voiceCommandConditions } from '../../lib/trigger-conditions';

/** Fires when a push-to-talk or wake-word command contains one of the phrases. Free. */
export const createVoiceCommandTrigger = (hub: CommandHub) =>
	({
		name: 'Voice command',
		conditions: voiceCommandConditions,
		validate: (conditions, context) =>
			validateVoiceContext(conditions, context as VoiceCommandContext),
		activate: (action, trigger) => hub.register('command', action, trigger),
		deactivate: (_action, trigger) => hub.unregister(trigger),
		onTest: () => createTestVoiceCommandContext()
	}) satisfies TriggerDefinitionProps<VoiceCommandContext>;
