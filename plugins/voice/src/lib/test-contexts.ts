import type { SpeechRecognizedContext, VoiceCommandContext, VoiceIntentContext } from '../contexts';

/** Samples for the trigger Test buttons; no speech recognition or AI involved. */
export function createTestVoiceCommandContext(): VoiceCommandContext {
	return {
		text: 'zet brb aan',
		transcript: 'Kit, zet BRB aan.',
		source: 'wake-word',
		phrase: 'zet brb aan',
		language: 'nl',
		utteranceId: 'u1'
	};
}

export function createTestVoiceIntentContext(): VoiceIntentContext {
	return {
		text: 'ik ben zo terug',
		transcript: 'Ik ben zo terug.',
		source: 'push-to-talk',
		language: 'nl',
		utteranceId: 'u2',
		intent: 'The streamer takes a short break',
		confidence: 0.91
	};
}

export function createTestSpeechRecognizedContext(): SpeechRecognizedContext {
	return {
		text: 'Welkom bij de stream!',
		source: 'continuous',
		language: 'nl',
		utteranceId: 'u3',
		durationMs: 1800
	};
}
