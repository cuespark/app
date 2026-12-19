import type { App } from '../app.svelte';
import type { HandlerFieldVariable } from '@cuespark/ui/types';

import { getTypescriptDiagnostics, MONACO_SCRIPT_PROJECT_ROOT } from '@cuespark/ui/monaco';

import { buildScriptExtraLibs, buildScriptTypeDefinitionFiles } from './build-script-extra-libs';

const MAX_REPAIR_ERRORS = 50;
const REFERENCE_LINE = /^\/\/\/\s*<reference[^>]*\/>\s*$/gm;

export type GenerateScriptInput = {
	prompt: string;
	/** Script to change; empty or the template writes a new one. */
	currentScript?: string;
	actionTriggers: { id: string }[];
	handlerId?: string;
	variables?: HandlerFieldVariable[];
	signal?: AbortSignal;
};

export type GenerateScriptOutput = {
	script: string;
	/** AI notes plus TypeScript errors that the repair round didn't fix. */
	notes: string[];
	/** `false` when the script could not be type-checked (editor not loaded). */
	checked: boolean;
};

/** `line:column message` per TypeScript error, or `null` when the check itself failed. */
async function checkScript(
	script: string,
	actionTriggers: { id: string }[],
	handlerId: string | undefined
): Promise<string[] | null> {
	try {
		const diagnostics = await getTypescriptDiagnostics(script, {
			extraLibs: buildScriptExtraLibs({ actionTriggers, handlerId }),
			// Same depth as `src/handlers/<id>/handler.ts`, so the reference directive resolves.
			modelUri: `${MONACO_SCRIPT_PROJECT_ROOT}/src/ai-check/${crypto.randomUUID()}/handler.ts`
		});

		return diagnostics
			.slice(0, MAX_REPAIR_ERRORS)
			.map((diagnostic) => `${diagnostic.line}:${diagnostic.column} ${diagnostic.message}`);
	} catch (error) {
		console.warn('[script] Could not type-check the generated script', error);
		return null;
	}
}

/**
 * Writes or changes a Run script with AI: sends the script API typings for this action,
 * type-checks the result in the Monaco TypeScript worker and does one repair round when
 * it has errors. Rejects with an `AiError` when the AI call fails.
 */
export async function generateScript(
	app: App,
	{
		prompt,
		currentScript,
		actionTriggers,
		handlerId,
		variables = [],
		signal
	}: GenerateScriptInput
): Promise<GenerateScriptOutput> {
	const types = buildScriptTypeDefinitionFiles(actionTriggers.map((trigger) => trigger.id));
	const request = {
		prompt,
		currentScript: currentScript?.trim() ? currentScript : undefined,
		// Identical for every action on this app version, so the server can cache it.
		typings: [types.pluginAppApiDts, types.pluginApisDts, types.triggerDataDts]
			.join('\n\n')
			.replace(REFERENCE_LINE, ''),
		handlerContext: [types.handlerContextDts, types.indexDts]
			.join('\n\n')
			.replace(REFERENCE_LINE, '')
			.trim(),
		triggerIds: actionTriggers.map((trigger) => trigger.id),
		variables: variables.map((variable) => ({
			key: variable.key,
			description: variable.description ?? variable.label
		})),
		signal
	};

	let result = await app.ai.generateScript(request, 'app');
	let errors = await checkScript(result.script, actionTriggers, handlerId);

	if (errors && errors.length > 0) {
		result = await app.ai.generateScript(
			{ ...request, previousAttempt: result.script, errors },
			'app'
		);
		errors = await checkScript(result.script, actionTriggers, handlerId);
	}

	return {
		script: result.script,
		notes: [...result.notes, ...(errors ?? [])],
		checked: errors !== null
	};
}
