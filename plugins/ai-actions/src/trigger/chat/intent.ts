import type { ChatIntentContext } from '../../contexts';
import type { IntentHubApi } from '../../lib/intent/types';
import type { TriggerDefinitionProps } from '@cuespark/plugin';

import {
	intentConditionDefinitions,
	validateIntentContext
} from '../../lib/intent/intent-conditions';
import { createTestChatIntentContext } from '../../lib/test-contexts';

/**
 * Fires when AI recognizes a Twitch or YouTube chat message as the configured intent.
 * The check runs in the intent hub (AI calls are async); `validate` only re-checks the filters.
 */
export const createChatIntentTrigger = (hub: IntentHubApi) =>
	({
		name: 'Chat message intent',
		conditions: intentConditionDefinitions,
		validate: (conditions, context) =>
			validateIntentContext(conditions, context as ChatIntentContext),
		activate: (action, trigger) => {
			hub.register('chat', action, trigger);
		},
		deactivate: (_action, trigger) => {
			hub.unregister(trigger);
		},
		onTest: () => createTestChatIntentContext()
	}) satisfies TriggerDefinitionProps<ChatIntentContext>;
