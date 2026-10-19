import type { AiError, AiErrorCode } from './types';

import { translate } from '#lib/i18n.js';

function defaultMessage(code: AiErrorCode): string {
	switch (code) {
		case 'unavailable':
			return translate('AI is not available in this version of Stream Kit.');
		case 'unauthenticated':
			return translate('Sign in to your Stream Kit account to use AI.');
		case 'subscription-required':
			return translate('An active subscription is required to use AI.');
		case 'quota-exceeded':
			return translate('Out of AI credits for today.');
		case 'not-allowed':
			return translate(
				'This plugin is not allowed to use AI. You can allow it on the plugin page.'
			);
		case 'rate-limited':
			return translate('Too many AI requests. Try again in a moment.');
		case 'busy':
			return translate('The AI service is busy. Try again in a moment.');
		case 'invalid-input':
			return translate('The AI request is invalid.');
		case 'refused':
			return translate('The AI declined this request.');
		case 'aborted':
			return translate('The AI request was cancelled.');
		case 'failed':
			return translate('The AI request failed.');
	}
}

export function createAiError(code: AiErrorCode, message?: string, cause?: unknown): AiError {
	return Object.assign(new Error(message || defaultMessage(code), { cause }), { code });
}

export function isAiError(error: unknown): error is AiError {
	return error instanceof Error && typeof (error as Partial<AiError>).code === 'string';
}
