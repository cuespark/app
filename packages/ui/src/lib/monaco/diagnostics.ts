import type { MonacoExtraLib } from './types';
import type { MonacoTsDiagnostic } from './warmup-typescript';

import { configureMonacoTypescript } from './configure-types';
import { withMonacoProjectReference } from './script-reference';
import { ensureMonacoEnvironment } from './setup';
import { getTypeScriptWorkerClient } from './warmup-typescript';

/** TypeScript `DiagnosticCategory.Error`. */
const ERROR_CATEGORY = 1;

export type TypescriptDiagnostic = {
	/** 1-based line in `source`. */
	line: number;
	/** 1-based column. */
	column: number;
	message: string;
};

export type GetTypescriptDiagnosticsOptions = {
	/** Same libs as the editor, so the check sees the same types. */
	extraLibs: MonacoExtraLib[];
	/** Throwaway model URI; keep it under the script project root so its tsconfig applies. */
	modelUri: string;
};

function messageOf(diagnostic: MonacoTsDiagnostic): string {
	return typeof diagnostic.messageText === 'string'
		? diagnostic.messageText
		: diagnostic.messageText.messageText;
}

/**
 * Type-checks TypeScript source without an editor: creates a temporary model, asks the
 * TypeScript worker for syntax and type errors, and disposes the model again.
 */
export async function getTypescriptDiagnostics(
	source: string,
	{ extraLibs, modelUri }: GetTypescriptDiagnosticsOptions
): Promise<TypescriptDiagnostic[]> {
	ensureMonacoEnvironment();
	const monaco = await import('monaco-editor');
	await configureMonacoTypescript(extraLibs);

	const value = withMonacoProjectReference(source, modelUri);
	// The reference directive shifts every line of `source` down.
	const lineOffset = value.length - source.length > 0 ? 1 : 0;
	const uri = monaco.Uri.parse(modelUri);
	monaco.editor.getModel(uri)?.dispose();
	const model = monaco.editor.createModel(value, 'typescript', uri);

	try {
		const client = await getTypeScriptWorkerClient(monaco, uri);
		const [syntactic, semantic] = await Promise.all([
			client.getSyntacticDiagnostics(uri.toString()),
			client.getSemanticDiagnostics(uri.toString())
		]);

		return [...syntactic, ...semantic]
			.filter((diagnostic) => diagnostic.category === ERROR_CATEGORY)
			.map((diagnostic) => {
				const position = model.getPositionAt(diagnostic.start ?? 0);
				return {
					line: Math.max(1, position.lineNumber - lineOffset),
					column: position.column,
					message: messageOf(diagnostic)
				};
			});
	} finally {
		model.dispose();
	}
}
