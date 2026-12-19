/// <reference path="../../pb_data/types.d.ts" />

/**
 * Prompt, output schema and request builder for the Run script generator route
 * (`ai_scripts.pb.js`). Credits and the Anthropic call live in `ai-core.js`.
 * Handlers run in isolated runtimes, so they must `require()` this module.
 */

const MAX_PROMPT_CHARS = 2000;
const MAX_SCRIPT_CHARS = 60000;
const MAX_TYPINGS_CHARS = 300000;
const MAX_HANDLER_CONTEXT_CHARS = 20000;
const MAX_TRIGGER_IDS = 20;
const MAX_VARIABLES = 200;
const MAX_VARIABLE_KEY_CHARS = 50;
const MAX_VARIABLE_DESCRIPTION_CHARS = 200;
const MAX_ERRORS = 50;

const SYSTEM_PROMPT = `You write TypeScript for the "Run script" handler of Cuespark, an event-driven automation app (trigger → conditions → handlers). The script runs inside an action, after the handlers before it and before the handlers after it.

Output a complete script file. Its only top-level statement is:

export default defineScript(async ({ app, context }) => {
	// ...
});

Runtime rules:
- No import or require statements, no external libraries, no top-level await. \`defineScript\`, \`app\` and \`context\` are provided.
- \`app\` is the Cuespark plugin API described by the typings below (\`PluginAppApi\`). Only use members that exist there. Other plugins' APIs come from \`app.plugins.tryGet('<key>')\`, typed in the typings; check for undefined.
- \`context\` is an array with one entry per trigger payload, usually one: \`const [{ trigger, data, actionVariables, signal }] = context;\`. \`data\` is the trigger payload, \`actionVariables\` the action's string variables so far.
- Return a plain object \`{ key: value }\` to set {key} variables for later handlers. Values become strings; objects become JSON. Keys use letters, digits and underscores.
- The script may await I/O. It is stopped when the action times out or is stopped; long waits should listen to \`signal\`.
- Show problems the user should see with \`app.toast.create({ title, description, variant: 'error' })\`. Throw only for unexpected failures.
- Never log or expose secrets.

Style: short functions, clear names, a few short comments in the language of the request. No placeholder code: if the request needs something the API does not offer, write what is possible and explain what is missing in "notes".

When a current script is given, change it as the request asks and keep everything else as it is.

"notes" lists anything the user must check or do (for example connect a plugin, or fill in an id). Use an empty list when there is nothing.`;

const OUTPUT_SCHEMA = {
	type: 'object',
	additionalProperties: false,
	required: ['script', 'notes'],
	properties: {
		script: { type: 'string' },
		notes: { type: 'array', items: { type: 'string' } }
	}
};

function optionalString(value, maxChars, message) {
	if (value == null || value === '') {
		return '';
	}
	if (typeof value !== 'string' || value.length > maxChars) {
		throw new BadRequestError(message);
	}
	return value;
}

function parseVariables(value) {
	if (!Array.isArray(value)) {
		return [];
	}

	return value
		.filter(
			(variable) =>
				variable &&
				typeof variable.key === 'string' &&
				variable.key.length > 0 &&
				variable.key.length <= MAX_VARIABLE_KEY_CHARS
		)
		.slice(0, MAX_VARIABLES)
		.map((variable) => ({
			key: variable.key,
			description:
				typeof variable.description === 'string'
					? variable.description.slice(0, MAX_VARIABLE_DESCRIPTION_CHARS)
					: ''
		}));
}

/**
 * Validates and normalizes the client payload. Throws `BadRequestError` on bad input.
 * @returns {{
 *   prompt: string,
 *   currentScript: string,
 *   typings: string,
 *   handlerContext: string,
 *   triggerIds: string[],
 *   variables: { key: string, description: string }[],
 *   previousAttempt: string | null,
 *   errors: string[]
 * }}
 */
function parseRequestBody(body) {
	if (!body || typeof body !== 'object') {
		throw new BadRequestError('Invalid request body.');
	}

	const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
	if (!prompt || prompt.length > MAX_PROMPT_CHARS) {
		throw new BadRequestError(
			`A description of 1 to ${MAX_PROMPT_CHARS} characters is required.`
		);
	}

	const typings = typeof body.typings === 'string' ? body.typings : '';
	if (!typings || typings.length > MAX_TYPINGS_CHARS) {
		throw new BadRequestError('Invalid typings.');
	}

	const triggerIds = Array.isArray(body.triggerIds)
		? body.triggerIds
				.filter((id) => typeof id === 'string' && id.length > 0 && id.length <= 200)
				.slice(0, MAX_TRIGGER_IDS)
		: [];

	let previousAttempt = null;
	if (body.previousAttempt != null) {
		if (
			typeof body.previousAttempt !== 'string' ||
			body.previousAttempt.length > MAX_SCRIPT_CHARS
		) {
			throw new BadRequestError('Invalid previous attempt.');
		}
		previousAttempt = body.previousAttempt;
	}

	const errors = Array.isArray(body.errors)
		? body.errors
				.filter((error) => typeof error === 'string')
				.slice(0, MAX_ERRORS)
				.map((error) => error.slice(0, 500))
		: [];

	return {
		prompt,
		currentScript: optionalString(
			body.currentScript,
			MAX_SCRIPT_CHARS,
			'The current script is too long.'
		),
		typings,
		handlerContext: optionalString(
			body.handlerContext,
			MAX_HANDLER_CONTEXT_CHARS,
			'Invalid handler context.'
		),
		triggerIds,
		variables: parseVariables(body.variables),
		previousAttempt,
		errors
	};
}

/** Per-action details go after the cached typings block, so the cache prefix stays the same. */
function actionBlock(input) {
	const parts = [
		'Triggers of this action: ' +
			(input.triggerIds.length ? input.triggerIds.join(', ') : 'none yet')
	];

	if (input.handlerContext) {
		parts.push('Types of `context` for this action:\n' + input.handlerContext);
	}

	if (input.variables.length) {
		const lines = input.variables.map(
			(variable) =>
				'- ' + variable.key + (variable.description ? ': ' + variable.description : '')
		);
		parts.push('Variables available to this script:\n' + lines.join('\n'));
	}

	if (input.currentScript) {
		parts.push('Current script:\n' + input.currentScript);
	}

	return parts.join('\n\n');
}

function buildMessages(input) {
	const messages = [{ role: 'user', content: input.prompt }];

	if (input.previousAttempt) {
		messages.push({ role: 'assistant', content: input.previousAttempt });
		messages.push({
			role: 'user',
			content:
				'The script above has TypeScript errors:\n- ' +
				input.errors.join('\n- ') +
				'\nReturn a corrected script.'
		});
	}

	return messages;
}

function buildRequest(model, input) {
	return {
		model,
		max_tokens: 8000,
		fallbacks: 'default',
		output_config: {
			effort: 'medium',
			format: { type: 'json_schema', schema: OUTPUT_SCHEMA }
		},
		system: [
			{ type: 'text', text: SYSTEM_PROMPT },
			{
				type: 'text',
				text: 'Typings of the script API:\n' + input.typings,
				cache_control: { type: 'ephemeral' }
			},
			{ type: 'text', text: actionBlock(input) }
		],
		messages: buildMessages(input)
	};
}

/** @returns {{ script: string, notes: string[] }} */
function parseResult(text) {
	let parsed;
	try {
		parsed = JSON.parse(text);
	} catch (_) {
		throw new InternalServerError('The AI returned an invalid result.');
	}

	const script = parsed && typeof parsed.script === 'string' ? parsed.script.trim() : '';
	if (!script) {
		throw new InternalServerError('The AI returned no script.');
	}

	const notes = Array.isArray(parsed.notes)
		? parsed.notes.filter((note) => typeof note === 'string' && note.trim()).slice(0, 20)
		: [];

	return { script: script.slice(0, MAX_SCRIPT_CHARS), notes };
}

module.exports = {
	parseRequestBody,
	buildRequest,
	parseResult
};
