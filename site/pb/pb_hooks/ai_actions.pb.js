/// <reference path="../pb_data/types.d.ts" />

/**
 * POST /api/ai/generate-action
 * Turns a natural language description into a draft action via Claude, or changes the
 * action in `currentAction` (edit mode, billed as `edit-action`).
 * Spends the user's daily AI credits (see `shared/ai-core.js`).
 * The request to Anthropic is built server-side so this is never an open proxy.
 */

routerAdd(
	'POST',
	'/api/ai/generate-action',
	(e) => {
		const core = require(`${__hooks}/shared/ai-core.js`);
		const ai = require(`${__hooks}/shared/ai-actions.js`);

		const input = ai.parseRequestBody(e.requestInfo().body);
		const feature = input.currentAction ? 'edit-action' : 'generate-action';

		return core.runTask(e, {
			feature,
			origin: 'ai-actions',
			timeoutSec: 120,
			fallback: true,
			failOnMaxTokens: true,
			maxTokensMessage: 'The described action is too large. Try splitting it up.',
			buildBody: () => ai.buildRequest(core.actionModel(), input),
			parse: (text, usage) => {
				let action;
				try {
					action = JSON.parse(text);
				} catch (_) {
					throw new InternalServerError('The AI returned an invalid result.');
				}

				// `remaining` counts generations left, for plugin builds that predate `usage`.
				return {
					action,
					raw: text,
					remaining: Math.floor(usage.remaining / core.CREDIT_COSTS[feature])
				};
			}
		});
	},
	$apis.requireAuth()
);
