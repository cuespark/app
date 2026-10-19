/** `immediate` answers 202 right away; `wait` holds the caller until Respond to webhook runs. */
export type WebhookResponseMode = 'immediate' | 'wait';

export type WebhookRecord = {
	id: string;
	name: string;
	/** Path below `/webhook/`, lowercase, without leading/trailing slashes. */
	path: string;
	/** Callers send this as `Authorization: Bearer`, `X-Webhook-Secret` or `?secret=`. */
	secret: string;
	responseMode: WebhookResponseMode;
	/** How long a waiting caller is held before it gets 504. */
	responseTimeoutSeconds: number;
	createdAt: string;
	updatedAt: string;
};

export const DEFAULT_RESPONSE_TIMEOUT_SECONDS = 10;
export const MAX_RESPONSE_TIMEOUT_SECONDS = 30;

export function createWebhookId(): string {
	return crypto.randomUUID().replaceAll('-', '').slice(0, 15);
}

export function createWebhookSecret(): string {
	const bytes = new Uint8Array(24);
	crypto.getRandomValues(bytes);
	return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Lowercase path segments of letters, digits, `-` and `_`, joined by `/`. */
export function normalizeWebhookPath(path: string): string {
	return path
		.trim()
		.toLowerCase()
		.split('/')
		.map((segment) => segment.replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, ''))
		.filter(Boolean)
		.join('/');
}

export function clampResponseTimeout(seconds: number): number {
	if (!Number.isFinite(seconds) || seconds <= 0) {
		return DEFAULT_RESPONSE_TIMEOUT_SECONDS;
	}

	return Math.min(Math.round(seconds), MAX_RESPONSE_TIMEOUT_SECONDS);
}
