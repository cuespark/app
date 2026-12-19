import type { PluginAppApi } from '@cuespark/plugin';

/**
 * Message for a failed `generate-action` request. That route is called through
 * `app.auth.send`, not `app.ai`, so its errors carry an HTTP status instead of an AI code.
 */
export function generateErrorMessage(app: PluginAppApi, cause: unknown, fallback: string): string {
	const t = app.i18n.translate;
	const status = (cause as { status?: number }).status;

	if (status === 401) {
		return t('Sign in to your Cuespark account to use AI actions.');
	}

	if (status === 403) {
		return app.auth.user?.subscription != null
			? t('Your Cuespark plan does not include AI.')
			: t('AI actions require an active Cuespark subscription.');
	}

	if (status === 429) {
		return t('Out of AI credits for today.');
	}

	if (status === 503) {
		return t('The AI service is busy. Try again in a moment.');
	}

	return cause instanceof Error && cause.message ? cause.message : fallback;
}
