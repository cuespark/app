import type { StreamElementsVoice } from './types';
import type { PluginAppApi, PluginStore } from '@cuespark/plugin';

import { MAX_TTS_VOLUME, TtsPlayer } from '../player';
import { TTS_SESSION_IDS } from '../session-ids';
import { fetchStreamElementsSpeech, fetchStreamElementsVoices } from './api';

const VOICE_CACHE_TTL_MS = 5 * 60 * 1000;

export class StreamElementsService {
	public isConfigured = false;
	public apiKey: string | undefined;
	public defaultVoice: string | undefined;
	public volume = 1;

	private store?: PluginStore;
	private player = new TtsPlayer();
	private voicesCache: StreamElementsVoice[] | undefined;
	private voicesCacheExpiry = 0;

	async boot(app: PluginAppApi, store: PluginStore): Promise<void> {
		this.store = store;
		this.player.setPlayback(
			(blob, volume) =>
				app.audio.play(blob, volume, { sessionId: TTS_SESSION_IDS.streamelements }),
			{
				sessionId: TTS_SESSION_IDS.streamelements,
				stopPlayback: (sessionId) => app.audio.stop(sessionId)
			}
		);
		await this.syncFromStore();
	}

	async syncFromStore(): Promise<void> {
		if (!this.store) {
			return;
		}

		this.apiKey = await this.store.get<string>('apiKey');
		this.defaultVoice = await this.store.get<string>('defaultVoice');
		this.volume = ((await this.store.get<number>('volume')) ?? 100) / 100;
		this.isConfigured = Boolean(this.apiKey?.trim());
		this.invalidateVoiceCache();
	}

	async setApiKey(apiKey: string): Promise<void> {
		if (!this.store) {
			return;
		}

		const trimmed = apiKey.trim();

		if (trimmed) {
			await this.store.set('apiKey', trimmed);
		} else {
			await this.store.delete('apiKey');
		}

		this.apiKey = trimmed || undefined;
		this.isConfigured = Boolean(trimmed);
		this.invalidateVoiceCache();
	}

	async setDefaultVoice(voiceId: string | undefined): Promise<void> {
		if (!this.store) {
			return;
		}

		if (voiceId?.trim()) {
			await this.store.set('defaultVoice', voiceId.trim());
			this.defaultVoice = voiceId.trim();
		} else {
			await this.store.delete('defaultVoice');
			this.defaultVoice = undefined;
		}
	}

	async setVolume(volume: number): Promise<void> {
		if (!this.store) {
			return;
		}

		const clamped = Math.min(MAX_TTS_VOLUME, Math.max(0, volume));
		await this.store.set('volume', Math.round(clamped * 100));
		this.volume = clamped;
	}

	async testConnection(apiKey: string): Promise<number> {
		const voices = await fetchStreamElementsVoices(apiKey.trim());
		this.invalidateVoiceCache();

		return voices.length;
	}

	async fetchVoices(force = false): Promise<StreamElementsVoice[]> {
		if (!this.apiKey) {
			return [];
		}

		const now = Date.now();

		if (!force && this.voicesCache && now < this.voicesCacheExpiry) {
			return this.voicesCache;
		}

		const voices = await fetchStreamElementsVoices(this.apiKey);
		this.voicesCache = voices;
		this.voicesCacheExpiry = now + VOICE_CACHE_TTL_MS;

		return voices;
	}

	async speak(text: string, voiceId: string, volume?: number): Promise<void> {
		if (!this.apiKey) {
			throw new Error('StreamElements is not configured');
		}

		const generation = this.player.getSpeakGeneration();
		const blob = await fetchStreamElementsSpeech(this.apiKey, voiceId, text);

		if (generation !== this.player.getSpeakGeneration()) {
			return;
		}

		await this.player.enqueue(blob, volume ?? this.volume);
	}

	skip(): void {
		this.player.skip();
	}

	private invalidateVoiceCache(): void {
		this.voicesCache = undefined;
		this.voicesCacheExpiry = 0;
	}
}

export const streamelements = new StreamElementsService();
