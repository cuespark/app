export type SpeechState = 'stopped' | 'starting' | 'running' | 'error';

/** Current state of local speech recognition. */
export type SpeechStatus = {
	state: SpeechState;
	/** Continuous listening (captions, wake word) is on. */
	continuous: boolean;
	/** Push-to-talk is currently held. */
	pushToTalk: boolean;
	modelId: string | null;
	/** Microphone in use while running. */
	deviceName: string | null;
	error: string | null;
	/**
	 * - `mic-silent`: the microphone only delivers silence (often Windows privacy settings)
	 * - `device-fallback`: the chosen microphone wasn't found; the default one is used
	 * - `server-restarted`: the recognizer crashed and was restarted
	 */
	warning: 'mic-silent' | 'device-fallback' | 'server-restarted' | null;
};

export type SpeechRuntimeInfo = {
	installed: boolean;
	version: string;
	/** Visual C++ runtime DLLs that are missing; install them from `vcRedistUrl`. */
	missingDependencies: string[];
	vcRedistUrl: string;
};

export type SpeechModelInfo = {
	id: string;
	label: string;
	file: string;
	sizeBytes: number;
	/** `fastest` | `fast` | `balanced` | `accurate` */
	tier: string;
	/** Suggested for this PC (Small on 8+ cores, otherwise Base). */
	recommended: boolean;
	installed: boolean;
};

export type SpeechInputDevice = {
	id: string;
	name: string;
	isDefault: boolean;
};

export type SpeechConfig = {
	modelId: string;
	/** Microphone id from `listInputDevices`; empty or omitted uses the system default. */
	deviceId?: string | null;
	/** ISO 639-1 code such as `nl` or `en`, or `auto`. */
	language?: string;
	/** CPU threads for recognition; 0 or omitted picks half the cores (2–6). */
	threads?: number;
	/** How easily speech is detected in continuous mode. */
	vadSensitivity?: 'low' | 'medium' | 'high';
	/** Silence that ends an utterance, in ms (default 600). */
	silenceMs?: number;
	/** Longest continuous utterance before it is split, in ms (default 8000). */
	maxUtteranceMs?: number;
	/** Interim transcripts while speaking, back-to-back whenever the recognizer is free (costs CPU). */
	partials?: boolean;
	/** Words to recognize better, such as names and game titles. */
	prompt?: string;
	/**
	 * Prompt for push-to-talk, usually the expected command phrases. Makes short commands far
	 * more reliable; check `confidence` on the transcript, because silence or noise can come back
	 * as one of these phrases.
	 */
	pushToTalkPrompt?: string;
};

export type SpeechTranscript = {
	/** Utterance id; interim and final transcripts of one utterance share it. */
	id: string;
	text: string;
	final: boolean;
	source: 'continuous' | 'push-to-talk';
	/** Unix time in ms when the speech started. */
	startedAt: number;
	durationMs: number;
	inferenceMs: number;
	/** Detected language (ISO 639-1) when known. */
	language: string | null;
	/**
	 * Average word probability, 0–1. Real speech is usually above 0.85; noise that Whisper filled
	 * in with prompt phrases scores around 0.55.
	 */
	confidence: number | null;
};

export type SpeechLevel = {
	/** Average level, 0–1. */
	level: number;
	/** Peak level, 0–1. */
	peak: number;
	speaking: boolean;
};

export type SpeechDownloadProgress = {
	downloadId: string;
	phase: 'downloading' | 'verifying' | 'extracting' | 'done' | 'cancelled' | 'error';
	receivedBytes: number;
	totalBytes: number;
	error: string | null;
};

export type SpeechDownloadOptions = {
	onProgress?: (progress: SpeechDownloadProgress) => void;
	/** Aborting cancels the download; the promise then rejects with an `AbortError`. */
	signal?: AbortSignal;
};
