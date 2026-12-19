import type { AiActionsPluginApi } from './lib/plugin-api';
import type { Plugin, PluginPageDefinition } from '@cuespark/plugin';

import AiActionsPage from './app/ui/ai-actions-page.svelte';
import { configureFieldValueResolver } from './get-field-value';
import { createClassifyHandler } from './handler/ai/classify';
import { createExtractHandler } from './handler/ai/extract';
import { createGenerateTextHandler } from './handler/ai/generate-text';
import { registerEditWithAi } from './lib/edit-with-ai.svelte';
import { createIntentHub } from './lib/intent/intent-hub';
import { createChatIntentSource } from './lib/intent/sources/chat';
import { createChatIntentTrigger } from './trigger/chat/intent';
import AiCreditsWidget from './widgets/ai-credits-widget.svelte';

export type { ChatIntentContext } from './contexts';

const PLUGIN_KEY = 'ai-actions';

const aiActionsPage = {
	customView: 'ai-actions',
	title: 'Create action with AI',
	description: 'Describe an action in plain language and let AI build it.'
} as unknown as PluginPageDefinition;

const plugin: Plugin = (app) => {
	configureFieldValueResolver(app);

	// `app.ai` arrived after this plugin's first release; older app builds only get action generation.
	const hasAiApi = 'ai' in app;
	// `app.ai.extract` arrived later still.
	const hasExtract = hasAiApi && 'extract' in app.ai;
	const hub = createIntentHub(app);
	hub.registerSource(createChatIntentSource(app, PLUGIN_KEY));

	return {
		name: 'AI',
		description:
			'Build actions with AI, generate text, classify chat and react to chat intents.',
		icon: 'ri:sparkling-2-line',
		isConfigured: () => app.auth.user?.subscription?.aiEnabled === true,
		// The app removes the button when the plugin is disabled, so add it again on every enable.
		onReady: () => {
			registerEditWithAi(app);
			hub.resume();
		},
		onDisable: () => {
			hub.suspend();
		},
		// Other plugins (Voice) add their own text sources to the same intent checks.
		api: { intents: hub } satisfies AiActionsPluginApi,
		settings: [
			{
				type: 'text',
				name: 'Max chat intent checks per minute',
				description:
					'Each check spends 1 AI credit. Chat messages beyond this limit are skipped, not queued.',
				defaultValue: '20'
			}
		],
		customViews: {
			'ai-actions': AiActionsPage,
			'ai-credits-widget': AiCreditsWidget
		},
		handlers: hasAiApi
			? [
					{
						name: 'AI',
						children: [
							createGenerateTextHandler(app),
							createClassifyHandler(app),
							...(hasExtract ? [createExtractHandler(app)] : [])
						]
					}
				]
			: [],
		triggers: hasAiApi
			? [
					{
						name: 'AI',
						children: [{ name: 'Chat', children: [createChatIntentTrigger(hub)] }]
					}
				]
			: [],
		widgets: hasAiApi
			? [
					{
						key: 'credits',
						title: 'AI credits',
						icon: 'ri:sparkling-2-line',
						columns: 1,
						view: 'ai-credits-widget'
					}
				]
			: [],
		menuItems: [
			{
				title: 'AI',
				icon: 'ri:sparkling-2-line',
				children: [{ title: 'Create action with AI', page: aiActionsPage }]
			}
		]
	};
};

export default plugin;
