import type { SpeechRecognizedContext } from '../../contexts';
import type { CommandHub } from '../../lib/command-hub';
import type { TriggerDefinitionProps } from '@stream-kit/plugin';

import { createTestSpeechRecognizedContext } from '../../lib/test-contexts';
import { speechRecognizedConditions, validateVoiceContext } from '../../lib/trigger-conditions';

/** Fires for every finished sentence, captions and commands alike. Free. */
export const createSpeechRecognizedTrigger = (hub: CommandHub) =>
	({
		name: 'Speech recognized',
		conditions: speechRecognizedConditions,
		validate: (conditions, context) =>
			validateVoiceContext(conditions, context as SpeechRecognizedContext),
		activate: (action, trigger) => hub.register('recognized', action, trigger),
		deactivate: (_action, trigger) => hub.unregister(trigger),
		onTest: () => createTestSpeechRecognizedContext()
	}) satisfies TriggerDefinitionProps<SpeechRecognizedContext>;
