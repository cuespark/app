/// <reference path="../pb_data/types.d.ts" />

/**
 * POST /api/ai/generate-script
 * Writes or changes the TypeScript of a "Run script" handler via Claude.
 * Spends the user's daily AI credits (see `shared/ai-core.js`).
 * The request to Anthropic is built server-side so this is never an open proxy.
 *
 * { prompt, typings, handlerContext?, triggerIds?, variables?, currentScript?,
 *   previousAttempt?, errors?, origin? } -> { script, notes, usage }
 */

routerAdd(
	'POST',
	'/api/ai/generate-script',
	(e) => {
		const core = require(`${__hooks}/shared/ai-core.js`);
		const scripts = require(`${__hooks}/shared/ai-scripts.js`);

		const body = e.requestInfo().body;
		const input = scripts.parseRequestBody(body);

		return core.runTask(e, {
			feature: 'generate-script',
			origin: core.parseOrigin(body.origin),
			timeoutSec: 120,
			fallback: true,
			failOnMaxTokens: true,
			maxTokensMessage: 'The script is too large. Try a smaller change.',
			buildBody: () => scripts.buildRequest(core.actionModel(), input),
			parse: (text) => scripts.parseResult(text)
		});
	},
	$apis.requireAuth()
);
