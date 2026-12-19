import { contextToVariables } from '@cuespark/core';
import type { HandlerTriggerContext, PluginAppApi } from '@cuespark/plugin';
import { transform } from 'sucrase';

export const SCRIPT_TEMPLATE = `export default defineScript(async ({ app, context }) => {
\tconst [{ trigger, data, actionVariables }] = context;
\t// app: full Cuespark API (toast, fs, plugins, actions, …)
\t// trigger: ID of the trigger that fired
\t// data: trigger payload (typed in the editor when triggers are configured)
\t// actionVariables: mutable action-scoped variables for this run
\t// return { key: value } to expose values as {key} for later handlers
});`;

/** Only when the handler has no abort signal; otherwise the handler timeout applies. */
const FALLBACK_TIMEOUT_MS = 60_000;
const TRIPLE_SLASH_REFERENCE = /^\/\/\/\s*<reference\s+path=(["'])[^"']+\1\s*\/>\s*\r?\n?/gm;

function stripTripleSlashReferences(source: string): string {
	return source.replace(TRIPLE_SLASH_REFERENCE, '');
}

function toRunnableJavaScript(source: string): string {
	const { code } = transform(stripTripleSlashReferences(source), {
		transforms: ['typescript', 'imports']
	});

	return code;
}

type ScriptHandler = (ctx: {
	app: PluginAppApi;
	context: HandlerTriggerContext[];
}) => unknown;

// Identity helper so `defineScript(...)` works at runtime; it only exists to
// provide contextual typing for `app`/`context` in the editor.
const defineScript = (handler: ScriptHandler): ScriptHandler => handler;

function compileScript(
	source: string
): (app: PluginAppApi, context: HandlerTriggerContext[]) => Promise<unknown> {
	const body = toRunnableJavaScript(source);

	// Use Function + Promise.resolve so async user scripts work without AsyncFunction,
	// which is unavailable in some plugin execution contexts. Sucrase's `imports`
	// transform emits `exports.default = …`, so we provide a local `exports` object.
	const runner = new Function(
		'app',
		'context',
		'defineScript',
		`const exports = {};
const module = { exports };
${body};
const __script = exports.default ?? module.exports.default ?? module.exports;
if (typeof __script !== 'function') {
	throw new Error('Script must export a default function');
}
return Promise.resolve(__script({ app, context }));`
	) as (
		app: PluginAppApi,
		context: HandlerTriggerContext[],
		define: typeof defineScript
	) => Promise<unknown>;

	return (app, context) => runner(app, context, defineScript);
}

function ensureActionVariables(context: HandlerTriggerContext): Record<string, string> {
	if (!context.actionVariables) {
		context.actionVariables = {};
	}

	return context.actionVariables;
}

function applyScriptReturn(context: HandlerTriggerContext[], result: unknown): void {
	if (!result || typeof result !== 'object' || Array.isArray(result)) {
		return;
	}

	const variables = contextToVariables(result);

	if (Object.keys(variables).length === 0) {
		return;
	}

	for (const entry of context) {
		Object.assign(ensureActionVariables(entry), variables);
	}
}

function diffVariables(
	before: Record<string, string>,
	after: Record<string, string>
): string[] {
	const changes: string[] = [];

	for (const [key, value] of Object.entries(after)) {
		if (before[key] !== value) {
			changes.push(`{${key}} = ${JSON.stringify(value)}`);
		}
	}

	for (const key of Object.keys(before)) {
		if (!(key in after)) {
			changes.push(`{${key}} removed`);
		}
	}

	return changes;
}

/**
 * Settles with the script, or rejects when the handler run is aborted (its timeout or the
 * action being stopped). Without a signal, falls back to a fixed time limit.
 */
function withAbort<T>(run: Promise<T>, signal: AbortSignal | undefined): Promise<T> {
	return new Promise((resolve, reject) => {
		const fail = () => reject(new Error('Script was stopped before it finished'));
		const timer = signal
			? undefined
			: setTimeout(
					() => reject(new Error(`Script exceeded the ${FALLBACK_TIMEOUT_MS}ms time limit`)),
					FALLBACK_TIMEOUT_MS
				);
		const cleanup = () => {
			clearTimeout(timer);
			signal?.removeEventListener('abort', fail);
		};

		if (signal?.aborted) {
			fail();
			return;
		}
		signal?.addEventListener('abort', fail, { once: true });

		run.then(
			(value) => {
				cleanup();
				resolve(value);
			},
			(error) => {
				cleanup();
				reject(error);
			}
		);
	});
}

/**
 * Run a user script against the live handler context. Scripts mutate `actionVariables`
 * in place (the same object later handlers read), or return `{ key: value }`.
 *
 * @returns Human-readable action variable changes, for the action log.
 */
export async function runUserScript(
	app: PluginAppApi,
	source: string,
	context: HandlerTriggerContext[]
): Promise<string[]> {
	for (const entry of context) {
		ensureActionVariables(entry);
	}

	const before = { ...context[0]?.actionVariables };

	try {
		const runnable = compileScript(source);
		const result = await withAbort(runnable(app, context), context[0]?.signal);
		applyScriptReturn(context, result);

		return diffVariables(before, context[0]?.actionVariables ?? {});
	} catch (error) {
		// The action already reports a handler timeout or stop; don't toast twice.
		if (context[0]?.signal?.aborted) {
			return [];
		}

		const message = error instanceof Error ? error.message : String(error);
		console.error('Script execution failed', error);
		app.toast.create({
			title: 'Script execution failed',
			description: message,
			variant: 'error'
		});

		return [];
	}
}
