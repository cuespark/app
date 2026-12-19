import type { HandlerDefinitionProps, KeyValueEntry, PluginAppApi } from '@cuespark/plugin';

import { getFieldValue, resolveFieldText } from '../../get-field-value';
import { showAiErrorToast } from '../../lib/ai-error-toast';

const ALL_OUTPUT = 'aiExtracted';
const KEY_PATTERN = /^[a-zA-Z_][a-zA-Z0-9_]{0,49}$/;

/** Rows with a key that isn't a valid variable name are skipped, here and in `outputs`. */
function readFields(value: unknown): { key: string; description?: string }[] {
	if (!Array.isArray(value)) {
		return [];
	}

	const seen = new Set<string>([ALL_OUTPUT]);
	const fields: { key: string; description?: string }[] = [];
	for (const entry of value as KeyValueEntry[]) {
		const key = typeof entry?.key === 'string' ? entry.key.trim() : '';
		if (!KEY_PATTERN.test(key) || seen.has(key)) {
			continue;
		}
		seen.add(key);
		const description = typeof entry.value === 'string' ? entry.value.trim().slice(0, 300) : '';
		fields.push(description ? { key, description } : { key });
	}
	return fields.slice(0, 20);
}

export const createExtractHandler = (app: PluginAppApi) =>
	({
		name: 'Extract',
		fields: [
			{
				type: 'text',
				name: 'Text',
				placeholder: '{message}',
				defaultValue: '{message}',
				required: true
			},
			{
				type: 'key-value-list',
				name: 'Fields',
				keyPlaceholder: 'title',
				valuePlaceholder: 'The song title the viewer asks for',
				description:
					'Variable name and what to extract. Names use letters, digits and underscores. Up to 20.',
				variables: false,
				required: true
			},
			{
				type: 'text',
				name: 'Instructions',
				placeholder: 'A song request from a viewer',
				description: 'Optional context that helps the AI read the text.'
			}
		],
		outputs: ({ getFieldValue: getValue }) => [
			...readFields(getValue('fields')).map((field) => ({
				key: field.key,
				description: field.description ?? 'Extracted value'
			})),
			{ key: ALL_OUTPUT, description: 'All extracted values as JSON' }
		],
		timeout: 30_000,
		execute: async (_action, handler, context, next) => {
			const text = resolveFieldText(handler.fields, 'text', context)?.trim();
			const fields = readFields(getFieldValue(handler.fields, 'fields'));
			context.actionVariables ??= {};
			for (const field of fields) {
				context.actionVariables[field.key] = '';
			}
			context.actionVariables[ALL_OUTPUT] = '{}';

			if (!text || fields.length === 0) {
				next();
				return;
			}

			try {
				const { values } = await app.ai.extract({
					text: text.slice(0, 2000),
					fields,
					instructions:
						resolveFieldText(handler.fields, 'instructions', context)
							?.trim()
							.slice(0, 500) || undefined,
					signal: context.signal
				});

				for (const field of fields) {
					context.actionVariables[field.key] = String(values[field.key] ?? '');
				}
				context.actionVariables[ALL_OUTPUT] = JSON.stringify(values);
			} catch (error) {
				// Continue with empty values so an If → else branch can handle it.
				console.error('AI extract failed', error);
				showAiErrorToast(app, app.i18n.translate('AI could not extract the values'), error);
			}

			next();
		}
	}) satisfies HandlerDefinitionProps;
