/// <reference path="../pb_data/types.d.ts" />

/**
 * Generic AI tasks for `app.ai` in the desktop app. Each route has a fixed model, system
 * prompt and output cap (see `shared/ai-tasks.js`), so it is never an open proxy.
 * Every call spends the user's daily AI credits (see `shared/ai-core.js`).
 *
 * POST /api/ai/generate-text  { prompt, instructions?, length?, origin? } -> { text, usage }
 * POST /api/ai/classify       { text, labels, instructions?, origin? }    -> { label, confidence, usage }
 * POST /api/ai/extract        { text, fields, instructions?, origin? }    -> { values, usage }
 * POST /api/ai/translate      { text, targetLanguage, sourceLanguage?, origin? } -> { text, usage }
 * GET  /api/ai/usage                                                       -> { used, limit, remaining, resetsAt, costs }
 */

routerAdd(
	'POST',
	'/api/ai/generate-text',
	(e) => {
		const core = require(`${__hooks}/shared/ai-core.js`);
		const tasks = require(`${__hooks}/shared/ai-tasks.js`);

		const body = e.requestInfo().body;
		const input = tasks.parseGenerateTextBody(body);

		return core.runTask(e, {
			feature: 'generate-text',
			origin: core.parseOrigin(body.origin),
			timeoutSec: 30,
			buildBody: () => tasks.buildGenerateTextRequest(core.fastModel(), input),
			parse: (text) => ({ text: tasks.cleanGeneratedText(text, input.length) })
		});
	},
	$apis.requireAuth()
);

routerAdd(
	'POST',
	'/api/ai/classify',
	(e) => {
		const core = require(`${__hooks}/shared/ai-core.js`);
		const tasks = require(`${__hooks}/shared/ai-tasks.js`);

		const body = e.requestInfo().body;
		const input = tasks.parseClassifyBody(body);

		return core.runTask(e, {
			feature: 'classify',
			origin: core.parseOrigin(body.origin),
			timeoutSec: 20,
			buildBody: () => tasks.buildClassifyRequest(core.fastModel(), input),
			parse: (text) => tasks.parseClassifyResult(text, input)
		});
	},
	$apis.requireAuth()
);

routerAdd(
	'POST',
	'/api/ai/extract',
	(e) => {
		const core = require(`${__hooks}/shared/ai-core.js`);
		const tasks = require(`${__hooks}/shared/ai-tasks.js`);

		const body = e.requestInfo().body;
		const input = tasks.parseExtractBody(body);

		return core.runTask(e, {
			feature: 'extract',
			origin: core.parseOrigin(body.origin),
			timeoutSec: 20,
			buildBody: () => tasks.buildExtractRequest(core.fastModel(), input),
			parse: (text) => tasks.parseExtractResult(text, input)
		});
	},
	$apis.requireAuth()
);

routerAdd(
	'POST',
	'/api/ai/translate',
	(e) => {
		const core = require(`${__hooks}/shared/ai-core.js`);
		const tasks = require(`${__hooks}/shared/ai-tasks.js`);

		const body = e.requestInfo().body;
		const input = tasks.parseTranslateBody(body);

		return core.runTask(e, {
			feature: 'translate',
			origin: core.parseOrigin(body.origin),
			units: input.text.length,
			timeoutSec: 20,
			buildBody: () => tasks.buildTranslateRequest(core.fastModel(), input),
			parse: (text) => ({ text: tasks.cleanTranslation(text) })
		});
	},
	$apis.requireAuth()
);

routerAdd(
	'GET',
	'/api/ai/usage',
	(e) => {
		const core = require(`${__hooks}/shared/ai-core.js`);

		const access = core.requireAiAccess(e, { skipKeyCheck: true });
		const usage = core.currentUsage(e.app, access.auth.id, access.limit);
		usage.costs = core.CREDIT_COSTS;
		usage.unitCosts = core.UNIT_PRICING;
		return e.json(200, usage);
	},
	$apis.requireAuth()
);
