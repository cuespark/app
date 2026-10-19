import type { PluginAppApi, SpeechTranscript } from '@stream-kit/plugin';

import { aiErrorCode, showAiErrorToast } from './ai-error-toast';
import { currentSettings } from './settings';

const MAX_PENDING_TRANSLATIONS = 3;
const BUSY_PAUSE_MS = 30_000;

type PendingTranslation = { id: string; text: string; sourceLanguage?: string };

/** Sends captions (and translations) to the Captions overlays. */
export class Captions {
	#app: PluginAppApi;
	#queue: PendingTranslation[] = [];
	#translating = false;
	#pausedUntil = 0;
	#pausedForAuth = false;
	#unsubscribeAuth: (() => void) | null = null;

	constructor(app: PluginAppApi) {
		this.#app = app;
	}

	#targets(): string[] {
		const chosen = currentSettings(this.#app).captionsOverlay;
		return this.#app.overlay.items
			.filter((overlay) => overlay.expectedEvents.includes('caption'))
			.filter((overlay) => !chosen || overlay.id === chosen)
			.map((overlay) => overlay.id);
	}

	#broadcast(event: string, payload: Record<string, unknown>): void {
		for (const overlayId of this.#targets()) {
			void this.#app.overlay.broadcast(overlayId, event, payload).catch((error) => {
				console.error('Voice: could not update captions overlay', error);
			});
		}
	}

	show(transcript: SpeechTranscript): void {
		this.#broadcast('caption', {
			id: transcript.id,
			text: transcript.text,
			final: transcript.final,
			source: transcript.source
		});

		if (transcript.final) {
			this.#translate(transcript);
		}
	}

	/** Takes back a caption that turned out to be a voice command. */
	remove(id: string): void {
		this.#broadcast('caption-remove', { id });
	}

	clear(): void {
		this.#queue = [];
		this.#broadcast('clear', {});
	}

	#translate(transcript: SpeechTranscript): void {
		const settings = currentSettings(this.#app);
		const target = settings.translationLanguage;
		const source =
			transcript.language ?? (settings.language !== 'auto' ? settings.language : undefined);
		if (!target || source === target) {
			return;
		}

		this.#queue.push({
			id: transcript.id,
			text: transcript.text.slice(0, 500),
			sourceLanguage: source
		});
		while (this.#queue.length > MAX_PENDING_TRANSLATIONS) {
			this.#queue.shift();
		}
		void this.#drain(target);
	}

	async #drain(targetLanguage: string): Promise<void> {
		if (this.#translating) {
			return;
		}
		this.#translating = true;
		try {
			while (this.#queue.length > 0) {
				if (this.#pausedForAuth || Date.now() < this.#pausedUntil) {
					this.#queue = [];
					return;
				}
				const next = this.#queue.shift()!;
				try {
					const { text } = await this.#app.ai.translate({
						text: next.text,
						targetLanguage,
						sourceLanguage: next.sourceLanguage
					});
					this.#broadcast('caption-translation', { id: next.id, text });
				} catch (error) {
					this.#pause(error);
					showAiErrorToast(
						this.#app,
						this.#app.i18n.translate('Captions are not translated'),
						error
					);
				}
			}
		} finally {
			this.#translating = false;
		}
	}

	#pause(error: unknown): void {
		const now = Date.now();
		switch (aiErrorCode(error)) {
			case 'quota-exceeded': {
				const resetsAt = Date.parse(this.#app.ai.usage?.resetsAt ?? '');
				this.#pausedUntil = Number.isFinite(resetsAt) ? resetsAt : now + 10 * 60_000;
				break;
			}
			case 'unauthenticated':
			case 'subscription-required':
			case 'unavailable':
			case 'not-allowed':
				// Subscribe first: `onChange` fires immediately with the current user.
				this.#unsubscribeAuth ??= this.#app.auth.onChange(() => {
					this.#pausedForAuth = false;
				});
				this.#pausedForAuth = true;
				break;
			case 'busy':
			case 'rate-limited':
				this.#pausedUntil = now + BUSY_PAUSE_MS;
				break;
		}
	}

	dispose(): void {
		this.#queue = [];
		this.#unsubscribeAuth?.();
		this.#unsubscribeAuth = null;
	}
}
