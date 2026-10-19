import type { VoiceIntentContext } from '../../contexts';
import type { CommandHub } from '../../lib/command-hub';
import type { TriggerDefinitionProps } from '@stream-kit/plugin';

import { createTestVoiceIntentContext } from '../../lib/test-contexts';
import { validateVoiceContext, voiceIntentConditions } from '../../lib/trigger-conditions';

/** Fires when AI recognizes a command as the intent, however it is worded. 1 credit per check. */
export const createVoiceIntentTrigger = (hub: CommandHub) =>
	({
		name: 'Voice intent',
		conditions: voiceIntentConditions,
		validate: (conditions, context) =>
			validateVoiceContext(conditions, context as VoiceIntentContext),
		activate: (action, trigger) => hub.register('intent', action, trigger),
		deactivate: (_action, trigger) => hub.unregister(trigger),
		onTest: () => createTestVoiceIntentContext()
	}) satisfies TriggerDefinitionProps<VoiceIntentContext>;
