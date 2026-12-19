import type { Auth } from '../auth';
import type {
	AiClassifyOptions,
	AiClassifyResult,
	AiErrorCode,
	AiExtractOptions,
	AiExtractResult,
	AiGenerateScriptOptions,
	AiGenerateScriptResult,
	AiGenerateTextOptions,
	AiGenerateTextResult,
	AiProvider,
	AiTranslateOptions,
	AiTranslateResult,
	AiUsage
} from './types';

import { createAiError } from './ai-error';

/** Status codes of the Cuespark cloud AI routes (`site/pb/pb_hooks/shared/ai-core.js`). */
function codeForStatus(status: number): AiErrorCode {
	switch (status) {
		case 400:
			return 'invalid-input';
		case 401:
			return 'unauthenticated';
		case 403:
			return 'subscription-required';
		case 422:
			return 'refused';
		case 429:
			return 'quota-exceeded';
		case 503:
			return 'busy';
		default:
			return 'failed';
	}
}

/** Runs AI tasks on the Cuespark cloud with the signed-in account's AI credits. */
export class CloudAiProvider implements AiProvider {
	readonly id = 'cuespark-cloud';
	readonly metered = true;

	#auth: Auth;

	constructor(auth: Auth) {
		this.#auth = auth;
	}

	isReady(): boolean {
		return this.#auth.isConfigured;
	}

	generateText({
		signal,
		...body
	}: AiGenerateTextOptions & { origin: string }): Promise<AiGenerateTextResult> {
		return this.#send('/api/ai/generate-text', 'POST', body, signal);
	}

	classify({
		signal,
		...body
	}: AiClassifyOptions & { origin: string }): Promise<AiClassifyResult> {
		return this.#send('/api/ai/classify', 'POST', body, signal);
	}

	extract({ signal, ...body }: AiExtractOptions & { origin: string }): Promise<AiExtractResult> {
		return this.#send('/api/ai/extract', 'POST', body, signal);
	}

	translate({
		signal,
		...body
	}: AiTranslateOptions & { origin: string }): Promise<AiTranslateResult> {
		return this.#send('/api/ai/translate', 'POST', body, signal);
	}

	generateScript({
		signal,
		...body
	}: AiGenerateScriptOptions & { origin: string }): Promise<AiGenerateScriptResult> {
		return this.#send('/api/ai/generate-script', 'POST', body, signal);
	}

	getUsage(signal?: AbortSignal): Promise<AiUsage> {
		return this.#send<AiUsage>('/api/ai/usage', 'GET', undefined, signal);
	}

	async #send<T>(
		path: string,
		method: 'GET' | 'POST',
		body: unknown,
		signal: AbortSignal | undefined
	): Promise<T> {
		try {
			return await this.#auth.send<T>(path, { method, body, signal });
		} catch (error) {
			if (signal?.aborted) {
				throw createAiError('aborted', undefined, error);
			}

			const status = (error as { status?: number }).status ?? 0;
			const code = codeForStatus(status);
			// Only input errors carry a message worth showing; the rest use translated defaults.
			const message =
				code === 'invalid-input' && error instanceof Error ? error.message : undefined;
			throw createAiError(code, message, error);
		}
	}
}
