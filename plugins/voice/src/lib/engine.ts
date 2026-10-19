import type { VoiceSettings } from './settings';
import type { PluginAppApi, SpeechStatus } from '@stream-kit/plugin';

import { currentSettings, toSpeechConfig } from './settings';

/**
 * Applies the Voice settings to `app.speech`: model, microphone, continuous listening and the
 * push-to-talk hotkey. Handlers can override listening and captions until the next restart.
 */
export class VoiceEngine {
	#app: PluginAppApi;
	#unregisterHotkey: (() => void) | null = null;
	#hotkey = '';
	#listeningOverride: boolean | null = null;
	#captionsOverride: boolean | null = null;
	#configured = false;
	#warnedNotListening = 0;
	#commandPhrases: () => string[] = () => [];
	#promptTimer: ReturnType<typeof setTimeout> | null = null;

	constructor(app: PluginAppApi) {
		this.#app = app;
	}

	/** Runtime and the selected model are installed (kept fresh by `refreshConfigured`). */
	get configured(): boolean {
		return this.#configured;
	}

	/** Where the expected command phrases come from (the command hub). */
	setCommandPhraseSource(source: () => string[]): void {
		this.#commandPhrases = source;
	}

	/** Voice command triggers changed: update the prompt without restarting (debounced). */
	refreshPrompts(): void {
		if (this.#promptTimer) clearTimeout(this.#promptTimer);
		this.#promptTimer = setTimeout(() => {
			this.#promptTimer = null;
			if (this.#app.speech.status.state !== 'running') return;
			const settings = currentSettings(this.#app);
			void this.#app.speech
				.configure(this.#config(settings))
				.catch((error) => console.error('Voice: could not update command phrases', error));
		}, 500);
	}

	#config(settings: VoiceSettings) {
		return toSpeechConfig(
			settings,
			this.captionsEnabled(settings) && settings.partialCaptions,
			this.#commandPhrases()
		);
	}

	captionsEnabled(settings: VoiceSettings = currentSettings(this.#app)): boolean {
		return this.#captionsOverride ?? settings.captions;
	}

	async refreshConfigured(
		settings: VoiceSettings = currentSettings(this.#app)
	): Promise<boolean> {
		try {
			const [runtime, models] = await Promise.all([
				this.#app.speech.getRuntimeInfo(),
				this.#app.speech.listModels()
			]);
			this.#configured =
				runtime.installed &&
				models.some((model) => model.id === settings.model && model.installed);
		} catch {
			this.#configured = false;
		}
		return this.#configured;
	}

	/** Brings the recognizer in line with the settings. Safe to call repeatedly. */
	async sync(settings: VoiceSettings = currentSettings(this.#app)): Promise<SpeechStatus> {
		this.#bindHotkey(settings.pushToTalkHotkey);

		const configured = await this.refreshConfigured(settings);
		const shouldListen = configured && (this.#listeningOverride ?? settings.listenOnStart);
		if (!shouldListen) {
			return this.#app.speech.status.state === 'stopped'
				? this.#app.speech.status
				: this.#app.speech.stop();
		}

		const captions = this.captionsEnabled(settings);
		await this.#app.speech.configure(this.#config(settings));
		const status = await this.#app.speech.start();
		await this.#app.speech.setContinuous(captions || settings.wakeWordEnabled);
		return status;
	}

	async startListening(): Promise<SpeechStatus> {
		this.#listeningOverride = true;
		return this.sync();
	}

	async stopListening(): Promise<SpeechStatus> {
		this.#listeningOverride = false;
		return this.sync();
	}

	async setCaptions(enabled: boolean): Promise<void> {
		this.#captionsOverride = enabled;
		await this.sync();
	}

	async beginPushToTalk(): Promise<void> {
		if (this.#app.speech.status.state !== 'running') {
			this.#notListening();
			return;
		}
		await this.#app.speech.beginPushToTalk().catch((error) => {
			console.error('Voice: push-to-talk failed', error);
		});
	}

	async endPushToTalk(): Promise<void> {
		if (this.#app.speech.status.state !== 'running') {
			return;
		}
		await this.#app.speech.endPushToTalk().catch((error) => {
			console.error('Voice: push-to-talk failed', error);
		});
	}

	#notListening(): void {
		const now = Date.now();
		if (now - this.#warnedNotListening < 30_000) {
			return;
		}
		this.#warnedNotListening = now;
		this.#app.toast.create({
			title: this.#app.i18n.translate('Voice is not listening'),
			description: this.#app.i18n.translate(
				'Choose a model on Voice → Settings and start listening to use push-to-talk.'
			),
			variant: 'warning'
		});
	}

	#bindHotkey(hotkey: string): void {
		if (hotkey === this.#hotkey && (this.#unregisterHotkey || !hotkey)) {
			return;
		}
		this.#unregisterHotkey?.();
		this.#unregisterHotkey = null;
		this.#hotkey = hotkey;
		if (!hotkey) {
			return;
		}
		this.#unregisterHotkey = this.#app.hotkeys.register(
			hotkey,
			() => void this.beginPushToTalk(),
			{ onRelease: () => void this.endPushToTalk() }
		);
	}

	async dispose(): Promise<void> {
		this.#unregisterHotkey?.();
		this.#unregisterHotkey = null;
		this.#hotkey = '';
		await this.endPushToTalk();
		await this.#app.speech.stop().catch(() => undefined);
	}
}
