/// <reference path="../../pb_data/types.d.ts" />

/**
 * Shared plumbing for the AI routes (`ai_actions.pb.js`, `ai_tasks.pb.js`): access checks,
 * daily credits in `ai_usage`, and the Anthropic call. Handlers run in isolated runtimes,
 * so they must `require()` this module.
 *
 * Status contract for every AI route:
 * 401 signed out · 403 no subscription or plan without AI · 429 out of credits · 503 AI service busy ·
 * 400 invalid input · 422 the AI declined · 500 anything else.
 */

const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_VERSION = '2023-06-01';
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

/** Credits per request, by feature. */
const CREDIT_COSTS = {
	classify: 1,
	extract: 1,
	'generate-text': 2,
	'generate-action': 10,
	'edit-action': 10,
	'generate-script': 10
};

/**
 * Features charged by size instead of per request: a running per-day unit count, with one
 * credit each time it crosses a multiple of `unitsPerCredit` (translation ≈ 1 credit per
 * 1000 characters, so continuous captions stay affordable).
 */
const UNIT_PRICING = {
	translate: { unit: 'characters', unitsPerCredit: 1000 }
};

/** Daily credits when the plan has no `aiDailyCredits` (or it is 0). */
const DEFAULT_DAILY_CREDITS = 500;

function envInt(name, fallback) {
	const value = parseInt($os.getenv(name), 10);
	return isFinite(value) && value > 0 ? value : fallback;
}

/** Model for action and script generation. `AI_MODEL` is the older name of `AI_ACTION_MODEL`. */
function actionModel() {
	return $os.getenv('AI_ACTION_MODEL') || $os.getenv('AI_MODEL') || 'claude-opus-5-5';
}

/** Model for short, high-volume tasks (generate text, classify, extract). */
function fastModel() {
	return $os.getenv('AI_FAST_MODEL') || 'claude-haiku-5-5';
}

function usageDay(nowMs) {
	return new Date(nowMs || Date.now()).toISOString().slice(0, 10);
}

/** Next UTC midnight, when the daily credits reset. */
function resetsAt(nowMs) {
	const now = new Date(nowMs || Date.now());
	return new Date(
		Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)
	).toISOString();
}

/** AI settings of the membership's plan: `aiDisabled` turns AI off, `aiDailyCredits` 0 uses the default. */
function planAi(app, membership) {
	const fallback = envInt('AI_DAILY_CREDITS', DEFAULT_DAILY_CREDITS);
	const planId = membership.get('subscription');
	if (!planId) {
		return { disabled: false, limit: fallback };
	}
	try {
		const plan = app.findRecordById('subscriptions', planId);
		return {
			disabled: plan.getBool('aiDisabled'),
			limit: plan.getInt('aiDailyCredits') || fallback
		};
	} catch (_) {
		return { disabled: false, limit: fallback };
	}
}

/**
 * Checks sign-in, subscription and server config before any credits are spent.
 * @returns {{ auth: core.Record, limit: number }}
 */
function requireAiAccess(e, options) {
	const entitlement = require(`${__hooks}/shared/entitlement.js`);

	const auth = entitlement.requestAuth(e);
	if (!auth) {
		throw new UnauthorizedError('You must be signed in to use AI.');
	}

	const membership = entitlement.findEntitledMembership(e.app, auth.id);
	if (!membership) {
		throw new ForbiddenError('An active subscription is required to use AI.');
	}

	const plan = planAi(e.app, membership);
	if (plan.disabled) {
		throw new ForbiddenError('Your plan does not include AI.');
	}

	if (!(options && options.skipKeyCheck) && !$os.getenv('ANTHROPIC_API_KEY')) {
		throw new InternalServerError('AI is not configured.');
	}

	return { auth, limit: plan.limit };
}

function findUsage(app, userId, day) {
	try {
		return app.findFirstRecordByFilter('ai_usage', 'user = {:user} && day = {:day}', {
			user: userId,
			day
		});
	} catch (_) {
		return null;
	}
}

function readJsonMap(row, field) {
	try {
		const parsed = JSON.parse(row.getString(field) || '{}');
		return parsed && typeof parsed === 'object' ? parsed : {};
	} catch (_) {
		return {};
	}
}

function featureEntry(byFeature, feature) {
	const entry = byFeature[feature] || {};
	return {
		requests: entry.requests || 0,
		credits: entry.credits || 0,
		inputTokens: entry.inputTokens || 0,
		outputTokens: entry.outputTokens || 0,
		units: entry.units || 0
	};
}

/** Adds `requests` and `credits` to the plugin that made the call (`byOrigin`). */
function addOriginUsage(row, origin, requests, credits) {
	const byOrigin = readJsonMap(row, 'byOrigin');
	const entry = byOrigin[origin] || {};
	byOrigin[origin] = {
		requests: Math.max(0, (entry.requests || 0) + requests),
		credits: Math.max(0, (entry.credits || 0) + credits)
	};
	row.set('byOrigin', byOrigin);
}

function usageSnapshot(used, limit, nowMs) {
	return {
		used,
		limit,
		remaining: Math.max(0, limit - used),
		resetsAt: resetsAt(nowMs)
	};
}

/** Today's usage for a user, without spending credits. */
function currentUsage(app, userId, limit) {
	const row = findUsage(app, userId, usageDay());
	return usageSnapshot(row ? row.getInt('credits') : 0, limit);
}

/**
 * Spends `cost` credits before the AI call. Write transactions run one at a time,
 * so parallel requests can't all pass the limit check before any of them counts.
 * Throws 429 when the daily budget would be exceeded.
 * `origin` is the calling plugin key, kept per day in `byOrigin` (client-claimed, informational).
 * `units` is the size of a unit-priced request (see `UNIT_PRICING`).
 */
function reserveCredits(app, userId, feature, limit, origin, units) {
	origin = origin || 'unknown';
	units = units || 0;
	const pricing = UNIT_PRICING[feature];
	let cost = 0;
	const nowMs = Date.now();
	const day = usageDay(nowMs);
	let used = 0;
	let exceeded = false;

	app.runInTransaction((txApp) => {
		let row = findUsage(txApp, userId, day);
		if (!row) {
			row = new Record(txApp.findCollectionByNameOrId('ai_usage'));
			row.set('user', userId);
			row.set('day', day);
			row.set('count', 0);
			row.set('credits', 0);
			row.set('inputTokens', 0);
			row.set('outputTokens', 0);
		}

		const credits = row.getInt('credits');
		const byFeature = readJsonMap(row, 'byFeature');
		const entry = featureEntry(byFeature, feature);
		cost = pricing
			? Math.floor((entry.units + units) / pricing.unitsPerCredit) -
				Math.floor(entry.units / pricing.unitsPerCredit)
			: CREDIT_COSTS[feature] || 1;

		// Unit-priced requests are often free; they still stop once the budget is gone.
		if (credits + cost > limit || (pricing && credits >= limit)) {
			exceeded = true;
			used = credits;
			return;
		}

		entry.requests += 1;
		entry.credits += cost;
		entry.units += units;
		byFeature[feature] = entry;

		row.set('count', row.getInt('count') + 1);
		row.set('credits', credits + cost);
		row.set('byFeature', byFeature);
		addOriginUsage(row, origin, 1, cost);
		txApp.save(row);
		used = credits + cost;
	});

	if (exceeded) {
		throw new TooManyRequestsError('Out of AI credits for today. They reset at midnight UTC.');
	}

	return { userId, day, feature, origin, cost, units, usage: usageSnapshot(used, limit, nowMs) };
}

/** Gives reserved credits back when the AI call failed and wasn't billed. */
function releaseCredits(app, reservation) {
	app.runInTransaction((txApp) => {
		const row = findUsage(txApp, reservation.userId, reservation.day);
		if (!row) {
			return;
		}

		const byFeature = readJsonMap(row, 'byFeature');
		const entry = featureEntry(byFeature, reservation.feature);
		entry.requests = Math.max(0, entry.requests - 1);
		entry.credits = Math.max(0, entry.credits - reservation.cost);
		entry.units = Math.max(0, entry.units - (reservation.units || 0));
		byFeature[reservation.feature] = entry;

		row.set('count', Math.max(0, row.getInt('count') - 1));
		row.set('credits', Math.max(0, row.getInt('credits') - reservation.cost));
		row.set('byFeature', byFeature);
		addOriginUsage(row, reservation.origin, -1, -reservation.cost);
		txApp.save(row);
	});
	reservation.usage.used = Math.max(0, reservation.usage.used - reservation.cost);
	reservation.usage.remaining = Math.max(0, reservation.usage.limit - reservation.usage.used);
}

function recordTokens(app, reservation, tokens) {
	const input =
		(tokens.input_tokens || 0) +
		(tokens.cache_read_input_tokens || 0) +
		(tokens.cache_creation_input_tokens || 0);
	const output = tokens.output_tokens || 0;

	app.runInTransaction((txApp) => {
		const row = findUsage(txApp, reservation.userId, reservation.day);
		if (!row) {
			return;
		}

		const byFeature = readJsonMap(row, 'byFeature');
		const entry = featureEntry(byFeature, reservation.feature);
		entry.inputTokens += input;
		entry.outputTokens += output;
		byFeature[reservation.feature] = entry;

		row.set('inputTokens', row.getInt('inputTokens') + input);
		row.set('outputTokens', row.getInt('outputTokens') + output);
		row.set('byFeature', byFeature);
		txApp.save(row);
	});
}

/** Last text block of a Messages API response, or `null`. */
function responseText(json) {
	const content = json && Array.isArray(json.content) ? json.content : [];
	for (let i = content.length - 1; i >= 0; i--) {
		if (content[i] && content[i].type === 'text' && typeof content[i].text === 'string') {
			return content[i].text;
		}
	}
	return null;
}

/** Client-supplied plugin key, for logs and `byOrigin` only (never trusted for billing). */
function parseOrigin(value) {
	return typeof value === 'string' && /^[a-z0-9:_-]{1,64}$/i.test(value) ? value : '';
}

/**
 * Runs one AI task: access check, credit reservation, Anthropic call, token accounting.
 * Failed calls give their credits back; refusals and cut-off answers were billed, so they keep them.
 *
 * @param {core.RequestEvent} e
 * @param {{
 *   feature: string,
 *   origin?: string,
 *   units?: number,
 *   timeoutSec: number,
 *   fallback?: boolean,
 *   failOnMaxTokens?: boolean,
 *   maxTokensMessage?: string,
 *   refusalMessage?: string,
 *   buildBody: () => object,
 *   parse: (text: string, usage: object) => object
 * }} task
 */
function runTask(e, task) {
	const access = requireAiAccess(e);
	const reservation = reserveCredits(
		e.app,
		access.auth.id,
		task.feature,
		access.limit,
		task.origin,
		task.units
	);

	const headers = {
		'content-type': 'application/json',
		'x-api-key': $os.getenv('ANTHROPIC_API_KEY'),
		'anthropic-version': ANTHROPIC_VERSION
	};
	if (task.fallback) {
		headers['anthropic-beta'] = FALLBACK_BETA;
	}

	// Required for API keys that are not scoped to a single workspace.
	const workspaceId = $os.getenv('ANTHROPIC_WORKSPACE_ID');
	if (workspaceId) {
		headers['anthropic-workspace-id'] = workspaceId;
	}

	let res;
	try {
		res = $http.send({
			url: ANTHROPIC_URL,
			method: 'POST',
			timeout: task.timeoutSec,
			headers,
			body: JSON.stringify(task.buildBody())
		});
	} catch (error) {
		releaseCredits(e.app, reservation);
		throw error;
	}

	if (res.statusCode === 429 || res.statusCode === 529) {
		releaseCredits(e.app, reservation);
		throw new ApiError(503, 'The AI service is busy. Try again in a moment.');
	}

	if (res.statusCode < 200 || res.statusCode >= 300) {
		releaseCredits(e.app, reservation);
		e.app
			.logger()
			.error(
				'AI request failed',
				'feature',
				task.feature,
				'origin',
				task.origin || '',
				'status',
				res.statusCode,
				'body',
				res.json
			);
		throw new InternalServerError('The AI request failed.');
	}

	const json = res.json || {};
	recordTokens(e.app, reservation, json.usage || {});

	if (json.stop_reason === 'refusal') {
		throw new ApiError(422, task.refusalMessage || 'The AI declined this request.');
	}

	const text = responseText(json);
	if (json.stop_reason === 'max_tokens' && (task.failOnMaxTokens || !text)) {
		throw new BadRequestError(
			task.maxTokensMessage || 'The AI answer was cut off. Try a shorter request.'
		);
	}

	if (!text) {
		throw new InternalServerError('The AI returned no result.');
	}

	const result = task.parse(text, reservation.usage);
	result.usage = reservation.usage;
	return e.json(200, result);
}

module.exports = {
	CREDIT_COSTS,
	UNIT_PRICING,
	DEFAULT_DAILY_CREDITS,
	actionModel,
	fastModel,
	usageDay,
	resetsAt,
	requireAiAccess,
	currentUsage,
	reserveCredits,
	releaseCredits,
	recordTokens,
	responseText,
	parseOrigin,
	runTask
};
