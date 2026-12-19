import type { Plugin, PluginPageDefinition } from '@cuespark/plugin';

import VoiceSettingsPage from './app/ui/voice-settings-page.svelte';
import {
	createClearCaptionsHandler,
	createSetCaptionsHandler,
	createSetCaptionTranslationHandler,
	createStartListeningHandler,
	createStartPushToTalkHandler,
	createStopListeningHandler,
	createStopPushToTalkHandler
} from './handler/voice/handlers';
import { createVoiceRuntime } from './lib/runtime';
import { createSettings, readSettings } from './lib/settings';
import { createSpeechRecognizedTrigger } from './trigger/voice/speech-recognized';
import { createVoiceCommandTrigger } from './trigger/voice/voice-command';
import { createVoiceIntentTrigger } from './trigger/voice/voice-intent';

export type { SpeechRecognizedContext, VoiceCommandContext, VoiceIntentContext } from './contexts';

const settingsPage = {
	customView: 'settings',
	title: 'Voice',
	description: 'Speech recognition, captions, voice commands and push-to-talk.'
} as unknown as PluginPageDefinition;

const plugin: Plugin = (app) => {
	const { engine, captions, hub, intents } = createVoiceRuntime(app);

	const sync = async (getValue: Parameters<typeof readSettings>[0]) => {
		hub.start();
		try {
			await engine.sync(readSettings(getValue));
		} catch (error) {
			console.error('Voice could not start', error);
			app.toast.create({
				title: app.i18n.translate('Voice could not start listening'),
				description: error instanceof Error ? error.message : String(error),
				variant: 'error'
			});
		}
	};

	return {
		name: 'Voice',
		description:
			'Voice commands, push-to-talk and live captions with local speech recognition.',
		icon: 'ri:mic-line',
		isConfigured: () => engine.configured,
		settings: createSettings(app),
		customViews: {
			settings: VoiceSettingsPage
		},
		menuItems: [
			{
				title: 'Voice',
				icon: 'ri:mic-line',
				children: [{ title: 'Settings', page: settingsPage }]
			}
		],
		triggers: [
			{
				name: 'Voice',
				children: [
					createVoiceCommandTrigger(hub),
					createVoiceIntentTrigger(intents),
					createSpeechRecognizedTrigger(hub)
				]
			}
		],
		handlers: [
			{
				name: 'Voice',
				children: [
					createStartListeningHandler(app, engine),
					createStopListeningHandler(app, engine),
					createStartPushToTalkHandler(engine),
					createStopPushToTalkHandler(engine),
					createSetCaptionsHandler(app, engine),
					createSetCaptionTranslationHandler(app),
					createClearCaptionsHandler(captions)
				]
			}
		],
		onLoad: async ({ getValue }) => {
			await engine.refreshConfigured(readSettings(getValue));
		},
		onReady: ({ getValue }) => sync(getValue),
		onSave: ({ getValue }) => sync(getValue),
		onDisable: async () => {
			hub.dispose();
			intents.dispose();
			captions.dispose();
			await engine.dispose();
		}
	};
};

export default plugin;
