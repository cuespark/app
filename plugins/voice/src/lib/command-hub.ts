import type { VoiceCommandContext } from '../contexts';
import type { Captions } from './captions';
import type { PhraseMatchMode } from './commands/match';
import type { VoiceEngine } from './engine';
import type { Action, ActionTrigger, PluginAppApi, SpeechTranscript } from '@stream-kit/plugin';

import { aiErrorCode, showAiErrorToast } from './ai-error-toast';
import { matchPhrase, splitPhrases } from './commands/match';
import { stripWakeWord } from './commands/wake-word';
import { findConditionValue } from './conditions';
import { currentSettings } from './settings';

const WAKE_FOLLOW_UP_MS = 6_000;
/**
 * Commands are recognized with their phrases as a hint, and then noise can come back as a phrase
 * with low word confidence (~0.55, real speech > 0.85). Below this, a command is ignored.
 */
const MIN_COMMAND_CONFIDENCE = 0.65;
const MAX_INTENTS = 20;
const CLASSIFY_TIMEOUT_MS = 15_000;
const BUSY_PAUSE_MS = 30_000;
const CLASSIFY_INSTRUCTIONS =
	'A spoken voice command from a live streamer to their streaming software. Each label describes what the streamer might want to happen.';

type Kind = 'command' | 'intent' | 'recognized';

/** What happened with one spoken command, for the Voice settings page. */
export type CommandOutcome = {
	utteranceId: string;
	text: string;
	source: VoiceCommandContext['source'];
	/** Names of the actions that fired. Empty when nothing matched. */
	actions: string[];
	/** Ignored because recognition wasn't sure enough (probably noise). */
	uncertain: boolean;
};

type Registration = {
	kind: Kind;
	action: Action;
	trigger: ActionTrigger;
	lastFired: number;
};

function readSeconds(value: unknown): number {
	const seconds = Number(typeof value === 'string' ? value.trim() : value);
	return Number.isFinite(seconds) && seconds > 0 ? seconds * 1_000 : 0;
}

function conditionText(trigger: ActionTrigger, key: string): string {
	const value = findConditionValue(trigger.conditions, key);
	return typeof value === 'string' ? value.trim() : '';
}

/**
 * Turns finished transcripts into captions, voice commands (push-to-talk or wake word) and
 * trigger fires. AI intents run once per command, only when no phrase matched.
 */
export class CommandHub {
	#app: PluginAppApi;
	#engine: VoiceEngine;
	#captions: Captions;
	#registrations = new Map<ActionTrigger, Registration>();
	#outcomeListeners = new Set<(outcome: CommandOutcome) => void>();
	#onPhrasesChange: (() => void) | null = null;
	#unsubscribe: (() => void) | null = null;
	#unsubscribeAuth: (() => void) | null = null;
	#wakeUntil = 0;
	#captionIds = new Set<string>();
	#recentChecks: number[] = [];
	#checking = false;
	#pausedUntil = 0;
	#pausedForAuth = false;

	constructor(app: PluginAppApi, engine: VoiceEngine, captions: Captions) {
		this.#app = app;
		this.#engine = engine;
		this.#captions = captions;
	}

	start(): void {
		this.#unsubscribe ??= this.#app.speech.onTranscript((transcript) =>
			this.#onTranscript(transcript)
		);
		this.#unsubscribeAuth ??= this.#app.auth.onChange(() => {
			this.#pausedForAuth = false;
		});
	}

	dispose(): void {
		this.#unsubscribe?.();
		this.#unsubscribe = null;
		this.#unsubscribeAuth?.();
		this.#unsubscribeAuth = null;
	}

	/** Called after every command with the actions it started. Returns an unsubscribe function. */
	onCommand(listener: (outcome: CommandOutcome) => void): () => void {
		this.#outcomeListeners.add(listener);
		return () => {
			this.#outcomeListeners.delete(listener);
		};
	}

	/** Called when Voice command triggers are added or removed. */
	onPhrasesChange(listener: () => void): void {
		this.#onPhrasesChange = listener;
	}

	/** Phrases of all active Voice command triggers, for the recognition prompt. */
	commandPhrases(): string[] {
		const phrases = new Set<string>();
		for (const registration of this.#registrations.values()) {
			if (registration.kind !== 'command') continue;
			for (const phrase of splitPhrases(
				findConditionValue(registration.trigger.conditions, 'phrases')
			)) {
				phrases.add(phrase);
			}
		}
		return [...phrases];
	}

	register(kind: Kind, action: Action, trigger: ActionTrigger): void {
		this.#registrations.set(trigger, { kind, action, trigger, lastFired: 0 });
		if (kind === 'command') this.#onPhrasesChange?.();
	}

	unregister(trigger: ActionTrigger): void {
		const registration = this.#registrations.get(trigger);
		this.#registrations.delete(trigger);
		if (registration?.kind === 'command') this.#onPhrasesChange?.();
	}

	#emit(outcome: CommandOutcome): void {
		for (const listener of this.#outcomeListeners) {
			listener(outcome);
		}
	}

	#onTranscript(transcript: SpeechTranscript): void {
		const settings = currentSettings(this.#app);
		const captionsOn = this.#engine.captionsEnabled(settings);

		if (!transcript.final) {
			// Push-to-talk never sends interim text; these are continuous captions.
			if (captionsOn && settings.partialCaptions) {
				this.#captionIds.add(transcript.id);
				this.#captions.show(transcript);
			}
			return;
		}

		this.#fireRecognized(transcript);

		const command = this.#commandFrom(transcript, settings.wakeWordEnabled, settings.wakeWord);
		if (command) {
			if (this.#captionIds.delete(transcript.id) && !settings.showCommandsInCaptions) {
				this.#captions.remove(transcript.id);
			}
			if (captionsOn && settings.showCommandsInCaptions) {
				this.#captions.show(transcript);
			}
			if (!command.text) {
				return;
			}
			if (transcript.confidence !== null && transcript.confidence < MIN_COMMAND_CONFIDENCE) {
				this.#emit({
					utteranceId: transcript.id,
					text: command.text,
					source: command.source,
					actions: [],
					uncertain: true
				});
				return;
			}
			void this.#handleCommand(transcript, command.text, command.source);
			return;
		}

		this.#captionIds.delete(transcript.id);
		if (captionsOn && transcript.source === 'continuous') {
			this.#captions.show(transcript);
		}
	}

	/** Push-to-talk is always a command; continuous speech only after the wake word. */
	#commandFrom(
		transcript: SpeechTranscript,
		wakeWordEnabled: boolean,
		wakeWord: string
	): { text: string; source: VoiceCommandContext['source'] } | null {
		if (transcript.source === 'push-to-talk') {
			return { text: transcript.text, source: 'push-to-talk' };
		}
		if (!wakeWordEnabled) {
			return null;
		}

		const rest = stripWakeWord(transcript.text, wakeWord);
		if (rest !== null) {
			if (!rest) {
				// "Kit…" on its own: the next sentence is the command.
				this.#wakeUntil = Date.now() + WAKE_FOLLOW_UP_MS;
				return { text: '', source: 'wake-word' };
			}
			this.#wakeUntil = 0;
			return { text: rest, source: 'wake-word' };
		}

		if (Date.now() < this.#wakeUntil) {
			this.#wakeUntil = 0;
			return { text: transcript.text, source: 'wake-word' };
		}
		return null;
	}

	#eligible(kind: Kind, source: string, now: number): Registration[] {
		return [...this.#registrations.values()].filter((registration) => {
			if (registration.kind !== kind) return false;
			const wanted = conditionText(registration.trigger, 'source');
			if (wanted && wanted !== 'any' && wanted !== source) return false;
			const cooldown = readSeconds(
				findConditionValue(registration.trigger.conditions, 'cooldown')
			);
			return !cooldown || now - registration.lastFired >= cooldown;
		});
	}

	#fireRecognized(transcript: SpeechTranscript): void {
		for (const registration of this.#eligible('recognized', transcript.source, Date.now())) {
			const contains = conditionText(registration.trigger, 'contains');
			if (contains && !matchPhrase(transcript.text, [contains], 'contains', false)) {
				continue;
			}
			registration.lastFired = Date.now();
			registration.action.fire(registration.trigger, {
				text: transcript.text,
				source: transcript.source,
				language: transcript.language ?? '',
				utteranceId: transcript.id,
				durationMs: transcript.durationMs
			});
		}
	}

	async #handleCommand(
		transcript: SpeechTranscript,
		text: string,
		source: VoiceCommandContext['source']
	): Promise<void> {
		const now = Date.now();
		const base = {
			text,
			transcript: transcript.text,
			source,
			language: transcript.language ?? '',
			utteranceId: transcript.id
		};

		const fired: string[] = [];
		for (const registration of this.#eligible('command', source, now)) {
			const mode = (conditionText(registration.trigger, 'match') ||
				'contains') as PhraseMatchMode;
			const fuzzy = findConditionValue(registration.trigger.conditions, 'fuzzy') !== false;
			const phrase = matchPhrase(
				text,
				splitPhrases(findConditionValue(registration.trigger.conditions, 'phrases')),
				mode,
				fuzzy
			);
			if (!phrase) continue;
			registration.lastFired = now;
			registration.action.fire(registration.trigger, { ...base, phrase });
			fired.push(registration.action.name);
		}

		if (fired.length === 0) {
			fired.push(...(await this.#checkIntents(base, source)));
		}

		this.#emit({ utteranceId: transcript.id, text, source, actions: fired, uncertain: false });
	}

	async #checkIntents(
		base: Omit<VoiceCommandContext, 'phrase'>,
		source: VoiceCommandContext['source']
	): Promise<string[]> {
		const now = Date.now();
		if (this.#checking || this.#pausedForAuth || now < this.#pausedUntil) {
			return [];
		}
		const eligible = this.#eligible('intent', source, now).filter(
			(registration) => conditionText(registration.trigger, 'intent') !== ''
		);
		if (eligible.length === 0) {
			return [];
		}

		this.#recentChecks = this.#recentChecks.filter((time) => now - time < 60_000);
		if (this.#recentChecks.length >= currentSettings(this.#app).maxIntentChecksPerMinute) {
			return [];
		}

		const keyByIntent = new Map<string, string>();
		const labels: { key: string; description: string }[] = [];
		for (const registration of eligible) {
			const intent = conditionText(registration.trigger, 'intent').slice(0, 300);
			const normalized = intent.toLowerCase().replace(/\s+/g, ' ');
			if (keyByIntent.has(normalized) || labels.length >= MAX_INTENTS) continue;
			const key = `i${labels.length + 1}`;
			keyByIntent.set(normalized, key);
			labels.push({ key, description: intent });
		}

		this.#checking = true;
		this.#recentChecks.push(now);
		let result: { label: string | null; confidence: number };
		try {
			result = await this.#app.ai.classify({
				text: base.text.slice(0, 2000),
				labels,
				instructions: CLASSIFY_INSTRUCTIONS,
				signal: AbortSignal.timeout(CLASSIFY_TIMEOUT_MS)
			});
		} catch (error) {
			this.#pause(error);
			console.error('Voice intent check failed', error);
			showAiErrorToast(this.#app, this.#app.i18n.translate('Voice intents paused'), error);
			return [];
		} finally {
			this.#checking = false;
		}

		if (!result.label) {
			return [];
		}

		const fired: string[] = [];
		const firedAt = Date.now();
		for (const registration of eligible) {
			const intent = conditionText(registration.trigger, 'intent').slice(0, 300);
			const minimum =
				Number(
					findConditionValue(registration.trigger.conditions, 'min-confidence') ?? 70
				) / 100;
			if (
				keyByIntent.get(intent.toLowerCase().replace(/\s+/g, ' ')) !== result.label ||
				result.confidence < minimum ||
				this.#registrations.get(registration.trigger) !== registration
			) {
				continue;
			}
			registration.lastFired = firedAt;
			registration.action.fire(registration.trigger, {
				...base,
				intent,
				confidence: result.confidence
			});
			fired.push(registration.action.name);
		}
		return fired;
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
				this.#pausedForAuth = true;
				break;
			case 'busy':
			case 'rate-limited':
				this.#pausedUntil = now + BUSY_PAUSE_MS;
				break;
		}
	}
}
