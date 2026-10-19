import type { AiErrorCode, PluginAppApi } from '@stream-kit/plugin';

/** Show each kind of AI error at most once a minute, so a busy chat doesn't flood toasts. */
const TOAST_INTERVAL_MS = 60_000;

const lastShown = new Map<string, number>();

export function aiErrorCode(error: unknown): AiErrorCode | 'unknown' {
	const code = (error as { code?: unknown })?.code;
	return typeof code === 'string' ? (code as AiErrorCode) : 'unknown';
}

export function showAiErrorToast(app: PluginAppApi, title: string, error: unknown): void {
	const code = aiErrorCode(error);
	if (code === 'aborted') {
		return;
	}

	const key = `${title}:${code}`;
	const now = Date.now();
	if (now - (lastShown.get(key) ?? 0) < TOAST_INTERVAL_MS) {
		return;
	}
	lastShown.set(key, now);

	app.toast.create({
		title,
		description: error instanceof Error ? error.message : String(error),
		variant: code === 'quota-exceeded' || code === 'rate-limited' ? 'warning' : 'error'
	});
}
