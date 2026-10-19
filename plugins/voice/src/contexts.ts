/** Trigger data for "Voice command": a spoken command that matched one of the phrases. */
export type VoiceCommandContext = {
	/** The command, without the wake word. */
	text: string;
	/** Everything that was recognized, including the wake word. */
	transcript: string;
	/** How the command was given. */
	source: 'push-to-talk' | 'wake-word';
	/** The configured phrase that matched. */
	phrase: string;
	/** Detected language (ISO 639-1) when known. */
	language: string;
	utteranceId: string;
};

/** Trigger data for "Voice intent": a spoken command the AI recognized as the intent. */
export type VoiceIntentContext = {
	text: string;
	transcript: string;
	source: 'push-to-talk' | 'wake-word';
	language: string;
	utteranceId: string;
	/** The intent text configured on the trigger that matched. */
	intent: string;
	/** How sure the AI is that the command matches the intent, from 0 to 1. */
	confidence: number;
};

/** Trigger data for "Speech recognized": every finished sentence. */
export type SpeechRecognizedContext = {
	text: string;
	source: 'continuous' | 'push-to-talk';
	language: string;
	utteranceId: string;
	durationMs: number;
};
