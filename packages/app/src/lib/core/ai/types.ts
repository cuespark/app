/** Why an AI call failed. Read it from `error.code` on errors thrown by `app.ai`. */
export type AiErrorCode =
	/** AI is not configured in this build (no Stream Kit cloud URL). */
	| 'unavailable'
	/** No Stream Kit account is signed in. */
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

export type AiTask = 'generate-text' | 'classify' | 'translate';

/**
 * Backend that runs AI tasks. The Stream Kit cloud is the only provider today;
 * a bring-your-own-key provider can implement this later.
 */
export interface AiProvider {
	readonly id: string;
	/** Whether calls spend Stream Kit AI credits. */
	readonly metered: boolean;
	isReady(): boolean;
	generateText(
		options: AiGenerateTextOptions & { origin: string }
	): Promise<AiGenerateTextResult>;
	classify(options: AiClassifyOptions & { origin: string }): Promise<AiClassifyResult>;
	translate(options: AiTranslateOptions & { origin: string }): Promise<AiTranslateResult>;
	getUsage(signal?: AbortSignal): Promise<AiUsage>;
}
