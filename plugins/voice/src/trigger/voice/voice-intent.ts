import type { VoiceIntentContext } from '../../contexts';
import type { VoiceIntents } from '../../lib/intent-source';
import type { TriggerDefinitionProps } from '@cuespark/plugin';

import { createTestVoiceIntentContext } from '../../lib/test-contexts';
import { validateVoiceContext, voiceIntentConditions } from '../../lib/trigger-conditions';

/**
 * Fires when AI recognizes a command as the intent, however it is worded. 1 credit per check.
 * The check runs in the AI plugin, shared with its other intent triggers.
 */
export const createVoiceIntentTrigger = (intents: VoiceIntents) =>
	({
		name: 'Voice intent',
		conditions: voiceIntentConditions,
		validate: (conditions, context) =>
			validateVoiceContext(conditions, context as VoiceIntentContext),
		activate: (action, trigger) => intents.register(action, trigger),
		deactivate: (_action, trigger) => intents.unregister(trigger),
		onTest: () => createTestVoiceIntentContext()
	}) satisfies TriggerDefinitionProps<VoiceIntentContext>;
