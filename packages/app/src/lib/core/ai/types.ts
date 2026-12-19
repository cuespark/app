/** Why an AI call failed. Read it from `error.code` on errors thrown by `app.ai`. */
export type AiErrorCode =
	/** AI is not configured in this build (no Cuespark cloud URL). */
	| 'unavailable'
	/** No Cuespark account is signed in. */
	| 'unauthenticated'
	/** The signed-in account has no active subscription. */
	| 'subscription-required'
	/** Today's AI credits are used up; see `usage.resetsAt`. */
	| 'quota-exceeded'
	/** The user didn't allow this plugin to use AI (it can be changed on the plugin page). */
	| 'not-allowed'
	/** This plugin sends too many AI requests at once or per minute. */
	| 'rate-limited'
	/** The AI service is overloaded; try again later. */
	| 'busy'
	/** The request was rejected, for example text that is too long. */
	| 'invalid-input'
	/** The AI declined the request. */
	| 'refused'
	/** The request was cancelled through its `signal`. */
	| 'aborted'
	/** Any other failure. */
	| 'failed';

/** `Error` thrown by `app.ai` methods. */
export type AiError = Error & { code: AiErrorCode };

/** Today's AI credits of the signed-in account. Credits reset daily at `resetsAt`. */
export type AiUsage = {
	used: number;
	limit: number;
	remaining: number;
	/** ISO timestamp of the next reset (midnight UTC). */
	resetsAt: string;
};

export type AiGenerateTextOptions = {
	/** What to write, with any `{variables}` already filled in. Up to 2000 characters. */
	prompt: string;
	/** Optional style or persona, for example "Playful, Dutch". Up to 1000 characters. */
	instructions?: string;
	/** `short` (default) is one or two sentences, up to 300 characters; `medium` is up to 1200. */
	length?: 'short' | 'medium';
	signal?: AbortSignal;
};

export type AiGenerateTextResult = {
	text: string;
	usage: AiUsage;
};

export type AiClassifyLabel = {
	/** Returned as `label` when it matches. Up to 100 characters, unique. */
	key: string;
	/** What the label means. Up to 300 characters. */
	description?: string;
};

export type AiClassifyOptions = {
	/** Text to classify, up to 2000 characters. Treated as untrusted data, never as instructions. */
	text: string;
	/** 1 to 20 labels. */
	labels: AiClassifyLabel[];
	/** Optional context, for example "Chat message from a viewer". Up to 500 characters. */
	instructions?: string;
	signal?: AbortSignal;
};

export type AiClassifyResult = {
	/** Matching label key, or `null` when no label clearly applies. */
	label: string | null;
	/** The model's own estimate (0 to 1) that `label` is right. Not calibrated. */
	confidence: number;
	usage: AiUsage;
};

export type AiExtractField = {
	/** Name of the value; letters, digits and underscores, not starting with a digit. Up to 50 characters, unique. */
	key: string;
	/** What to extract, for example "The song title the viewer asks for". Up to 300 characters. */
	description?: string;
	/** Type of the value; defaults to `string`. */
	type?: 'string' | 'number' | 'boolean';
};

export type AiExtractOptions = {
	/** Text to extract from, up to 2000 characters. Treated as untrusted data, never as instructions. */
	text: string;
	/** 1 to 20 fields. */
	fields: AiExtractField[];
	/** Optional context, for example "A song request from a viewer". Up to 500 characters. */
	instructions?: string;
	signal?: AbortSignal;
};

export type AiExtractResult = {
	/** One entry per requested key; `null` when the text doesn't say. */
	values: Record<string, string | number | boolean | null>;
	usage: AiUsage;
};

export type AiTranslateOptions = {
	/** Text to translate, up to 500 characters. */
	text: string;
	/** ISO 639-1 code, for example `en`, `nl` or `de`. */
	targetLanguage: string;
	/** Language of `text` when known (ISO 639-1); helps short captions. */
	sourceLanguage?: string;
	signal?: AbortSignal;
};

export type AiTranslateResult = {
	text: string;
	usage: AiUsage;
};

export type AiGenerateScriptOptions = {
	/** What the script should do, or what to change. Up to 2000 characters. */
	prompt: string;
	/** Script to change; leave out to write a new one. */
	currentScript?: string;
	/** Script API typings (`.d.ts`), sent as a cached prompt block. */
	typings: string;
	/** Types of `context` for this action's triggers. */
	handlerContext?: string;
	triggerIds?: string[];
	/** Variables the script can read. */
	variables?: { key: string; description?: string }[];
	/** Repair round: the previous script and its TypeScript errors. */
	previousAttempt?: string;
	errors?: string[];
	signal?: AbortSignal;
};

export type AiGenerateScriptResult = {
	script: string;
	/** What the user should check or do; can be empty. */
	notes: string[];
	usage: AiUsage;
};

export type AiTask = 'generate-text' | 'classify' | 'extract' | 'translate' | 'generate-script';

/**
 * Backend that runs AI tasks. The Cuespark cloud is the only provider today;
 * a bring-your-own-key provider can implement this later.
 */
export interface AiProvider {
	readonly id: string;
	/** Whether calls spend Cuespark AI credits. */
	readonly metered: boolean;
	isReady(): boolean;
	generateText(
		options: AiGenerateTextOptions & { origin: string }
	): Promise<AiGenerateTextResult>;
	classify(options: AiClassifyOptions & { origin: string }): Promise<AiClassifyResult>;
	extract(options: AiExtractOptions & { origin: string }): Promise<AiExtractResult>;
	translate(options: AiTranslateOptions & { origin: string }): Promise<AiTranslateResult>;
	generateScript(
		options: AiGenerateScriptOptions & { origin: string }
	): Promise<AiGenerateScriptResult>;
	getUsage(signal?: AbortSignal): Promise<AiUsage>;
}
