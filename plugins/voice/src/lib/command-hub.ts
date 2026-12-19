import type { VoiceCommandContext } from '../contexts';
import type { Captions } from './captions';
import type { PhraseMatchMode } from './commands/match';
import type { VoiceEngine } from './engine';
import type { Action, ActionTrigger, PluginAppApi, SpeechTranscript } from '@cuespark/plugin';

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

type Kind = 'command' | 'recognized';

/** Checks a command against the Voice intent triggers; resolves with the actions that fired. */
export type IntentChecker = (command: Omit<VoiceCommandContext, 'phrase'>) => Promise<string[]>;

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
	#checkIntents: IntentChecker | null = null;
	#wakeUntil = 0;
	#captionIds = new Set<string>();

	constructor(app: PluginAppApi, engine: VoiceEngine, captions: Captions) {
		this.#app = app;
		this.#engine = engine;
		this.#captions = captions;
	}

	start(): void {
		this.#unsubscribe ??= this.#app.speech.onTranscript((transcript) =>
			this.#onTranscript(transcript)
		);
	}

	dispose(): void {
		this.#unsubscribe?.();
		this.#unsubscribe = null;
	}

	/** Where commands go when no phrase matched (the AI plugin's intent checks). */
	setIntentChecker(checker: IntentChecker | null): void {
		this.#checkIntents = checker;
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

		if (fired.length === 0 && this.#checkIntents) {
			fired.push(...(await this.#checkIntents(base)));
		}

		this.#emit({ utteranceId: transcript.id, text, source, actions: fired, uncertain: false });
	}
}
