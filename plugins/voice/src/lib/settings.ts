import type {
	PluginAppApi,
	PluginSettingsFieldItem,
	SettingsFieldValue,
	SpeechConfig
} from '@stream-kit/plugin';

export const PLUGIN_KEY = 'voice';

export const LANGUAGE_ITEMS = [
	{ value: 'auto', label: 'Detect automatically' },
	{ value: 'nl', label: 'Dutch' },
	{ value: 'en', label: 'English' },
	{ value: 'de', label: 'German' },
	{ value: 'fr', label: 'French' },
	{ value: 'es', label: 'Spanish' },
	{ value: 'it', label: 'Italian' },
	{ value: 'pt', label: 'Portuguese' },
	{ value: 'pl', label: 'Polish' },
	{ value: 'tr', label: 'Turkish' }
];

export const TRANSLATION_ITEMS = [
	{ value: '', label: 'Off' },
	{ value: 'en', label: 'English' },
	{ value: 'nl', label: 'Dutch' },
	{ value: 'de', label: 'German' },
	{ value: 'fr', label: 'French' },
	{ value: 'es', label: 'Spanish' },
	{ value: 'it', label: 'Italian' },
	{ value: 'pt', label: 'Portuguese' },
	{ value: 'pl', label: 'Polish' },
	{ value: 'tr', label: 'Turkish' },
	{ value: 'ja', label: 'Japanese' },
	{ value: 'ko', label: 'Korean' },
	{ value: 'zh', label: 'Chinese' }
];

export type VoiceSettings = {
	microphone: string;
	model: string;
	language: string;
	listenOnStart: boolean;
	captions: boolean;
	partialCaptions: boolean;
	captionsOverlay: string;
	translationLanguage: string;
	showCommandsInCaptions: boolean;
	wakeWordEnabled: boolean;
	wakeWord: string;
	pushToTalkHotkey: string;
	maxIntentChecksPerMinute: number;
	vadSensitivity: 'low' | 'medium' | 'high';
	cpuThreads: number;
	vocabulary: string;
};

type GetValue = (key: string) => SettingsFieldValue | undefined;

const text = (value: SettingsFieldValue | undefined, fallback = '') =>
	typeof value === 'string' ? value.trim() : fallback;
const flag = (value: SettingsFieldValue | undefined, fallback: boolean) =>
	typeof value === 'boolean' ? value : fallback;

export function readSettings(getValue: GetValue): VoiceSettings {
	const sensitivity = text(getValue('vad-sensitivity'), 'medium');
	const checks = Number(getValue('max-intent-checks-per-minute'));
	return {
		microphone: text(getValue('microphone')),
		model: text(getValue('model')),
		language: text(getValue('language'), 'nl') || 'nl',
		listenOnStart: flag(getValue('listen-on-start'), true),
		captions: flag(getValue('captions'), false),
		partialCaptions: flag(getValue('partial-captions'), true),
		captionsOverlay: text(getValue('captions-overlay')),
		translationLanguage: text(getValue('translation-language')),
		showCommandsInCaptions: flag(getValue('show-commands-in-captions'), false),
		wakeWordEnabled: flag(getValue('wake-word-enabled'), false),
		wakeWord: text(getValue('wake-word'), 'Kit') || 'Kit',
		pushToTalkHotkey: text(getValue('push-to-talk-hotkey')),
		maxIntentChecksPerMinute: Number.isFinite(checks) && checks > 0 ? checks : 10,
		vadSensitivity: sensitivity === 'low' || sensitivity === 'high' ? sensitivity : 'medium',
		cpuThreads: Math.max(0, Number(getValue('cpu-threads')) || 0),
		vocabulary: text(getValue('vocabulary'))
	};
}

/** Current settings outside lifecycle hooks. */
export function currentSettings(app: PluginAppApi): VoiceSettings {
	return readSettings((key) => app.plugins.getSettingValue(PLUGIN_KEY, key));
}

/** "change scene to ingame" → "Change scene to ingame." */
function sentence(phrase: string): string {
	const text = phrase.trim();
	return text.charAt(0).toUpperCase() + text.slice(1) + (/[.!?]$/.test(text) ? '' : '.');
}

/**
 * Whisper hears short commands much better when it knows what to expect, so the phrases of the
 * active Voice command triggers go into the prompt (measured: 15/18 → 18/18 on quiet speech).
 * Continuous speech only gets them when the wake word is on; captions stay unbiased otherwise.
 */
export function toSpeechConfig(
	settings: VoiceSettings,
	partials: boolean,
	commandPhrases: string[] = []
): SpeechConfig {
	const commands = commandPhrases.map(sentence).join(' ');
	const join = (...parts: string[]) => parts.filter(Boolean).join(' ') || undefined;
	return {
		modelId: settings.model,
		deviceId: settings.microphone || null,
		language: settings.language,
		threads: settings.cpuThreads,
		vadSensitivity: settings.vadSensitivity,
		partials,
		prompt: join(
			settings.vocabulary,
			settings.wakeWordEnabled ? `${settings.wakeWord}, ${commands}` : ''
		),
		pushToTalkPrompt: join(settings.vocabulary, commands)
	};
}

/**
 * Registered for storage, defaults and account sync. Users edit them on Voice → Settings
 * (together with downloads and the microphone), so the plugin configure form only points there.
 */
export function createSettings(app: PluginAppApi): PluginSettingsFieldItem[] {
	const hidden = () => false;
	return [
		{
			type: 'alert',
			name: 'Voice settings',
			description:
				'All Voice settings, downloads and the microphone test are on the Voice → Settings page in the sidebar.',
			variant: 'default'
		},
		...settingsFields(app).map(
			(item) => ({ ...item, visible: hidden }) as PluginSettingsFieldItem
		)
	];
}

function settingsFields(app: PluginAppApi): PluginSettingsFieldItem[] {
	return [
		{
			type: 'section',
			title: 'Listening',
			fields: [
				{
					type: 'select',
					key: 'microphone',
					name: 'Microphone',
					sync: 'device',
					defaultValue: '',
					items: async () => {
						const devices = await app.speech.listInputDevices().catch(() => []);
						return [
							{ value: '', label: 'System default' },
							...devices.map((device) => ({ value: device.id, label: device.name }))
						];
					}
				},
				{
					type: 'select',
					key: 'model',
					name: 'Model',
					sync: 'device',
					placeholder: 'Download a model on Voice → Settings',
					items: async () => {
						const models = await app.speech.listModels().catch(() => []);
						return models
							.filter((model) => model.installed)
							.map((model) => ({ value: model.id, label: model.label }));
					}
				},
				{
					type: 'select',
					key: 'language',
					name: 'Language',
					defaultValue: 'nl',
					items: LANGUAGE_ITEMS
				},
				{
					type: 'switch',
					key: 'listen-on-start',
					name: 'Start listening when Stream Kit starts',
					defaultValue: true
				}
			]
		},
		{
			type: 'section',
			title: 'Captions',
			fields: [
				{
					type: 'switch',
					key: 'captions',
					name: 'Live captions',
					defaultValue: false
				},
				{
					type: 'select',
					key: 'captions-overlay',
					name: 'Captions overlay',
					defaultValue: '',
					items: () => [
						{ value: '', label: 'All Captions overlays' },
						...app.overlay.items
							.filter((overlay) => overlay.expectedEvents.includes('caption'))
							.map((overlay) => ({ value: overlay.id, label: overlay.name }))
					]
				},
				{
					type: 'switch',
					key: 'partial-captions',
					name: 'Show text while speaking (uses more CPU)',
					defaultValue: true
				},
				{
					type: 'select',
					key: 'translation-language',
					name: 'Translate captions to',
					defaultValue: '',
					items: TRANSLATION_ITEMS
				},
				{
					type: 'switch',
					key: 'show-commands-in-captions',
					name: 'Show voice commands in captions',
					defaultValue: false
				}
			]
		},
		{
			type: 'section',
			title: 'Voice commands',
			fields: [
				{
					type: 'hotkey',
					key: 'push-to-talk-hotkey',
					name: 'Push-to-talk hotkey',
					sync: 'device'
				},
				{
					type: 'switch',
					key: 'wake-word-enabled',
					name: 'Wake word',
					defaultValue: false
				},
				{
					type: 'text',
					key: 'wake-word',
					name: 'Wake word',
					defaultValue: 'Kit',
					visible: (context) => context.getValue('wake-word-enabled') === true
				},
				{
					type: 'text',
					key: 'max-intent-checks-per-minute',
					name: 'Max AI intent checks per minute',
					defaultValue: '10'
				}
			]
		},
		{
			type: 'section',
			title: 'Advanced',
			collapsible: true,
			fields: [
				{
					type: 'select',
					key: 'vad-sensitivity',
					name: 'Speech detection sensitivity',
					defaultValue: 'medium',
					items: [
						{ value: 'low', label: 'Low (noisy room)' },
						{ value: 'medium', label: 'Medium' },
						{ value: 'high', label: 'High (quiet voice)' }
					]
				},
				{
					type: 'slider',
					key: 'cpu-threads',
					name: 'CPU threads (0 = automatic)',
					sync: 'device',
					min: 0,
					max: 16,
					step: 1,
					defaultValue: 0,
					unit: ''
				},
				{
					type: 'text',
					key: 'vocabulary',
					name: 'Words to recognize better',
					placeholder: 'Names, game titles, channel name'
				}
			]
		}
	];
}
