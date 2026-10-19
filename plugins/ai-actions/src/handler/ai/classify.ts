import type { HandlerDefinitionProps, KeyValueEntry, PluginAppApi } from '@stream-kit/plugin';

import { getFieldValue, resolveFieldText } from '../../get-field-value';
import { showAiErrorToast } from '../../lib/ai-error-toast';

const CONFIDENCE_ITEMS = [50, 60, 70, 80, 90].map((percent) => ({
	value: String(percent),
	label: `${percent}%`
}));

function readLabels(value: unknown): { key: string; description?: string }[] {
	if (!Array.isArray(value)) {
		return [];
	}

	const seen = new Set<string>();
	const labels: { key: string; description?: string }[] = [];
	for (const entry of value as KeyValueEntry[]) {
		const key = typeof entry?.key === 'string' ? entry.key.trim() : '';
		if (!key || seen.has(key)) {
			continue;
		}
		seen.add(key);
		const description = typeof entry.value === 'string' ? entry.value.trim() : '';
		labels.push(description ? { key, description } : { key });
	}
	return labels.slice(0, 20);
}

export const createClassifyHandler = (app: PluginAppApi) =>
	({
		name: 'Classify',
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
				name: 'Labels',
				keyPlaceholder: 'schedule',
				valuePlaceholder: 'Viewer asks when the next stream is',
				variables: false,
				required: true
			},
			{
				type: 'select',
				name: 'Minimum confidence',
				items: CONFIDENCE_ITEMS,
				defaultValue: '60',
				description: 'Below this, aiLabel stays empty.'
			}
		],
		outputs: [
			{ key: 'aiLabel', description: 'Matching label, or empty when no label applies' },
			{ key: 'aiConfidence', description: 'How sure the AI is, from 0 to 1' }
		],
		timeout: 30_000,
		execute: async (_action, handler, context, next) => {
			const text = resolveFieldText(handler.fields, 'text', context)?.trim();
			const labels = readLabels(getFieldValue(handler.fields, 'labels'));
			context.actionVariables ??= {};
			context.actionVariables.aiLabel = '';
			context.actionVariables.aiConfidence = '0';

			if (!text || labels.length === 0) {
				next();
				return;
			}

			try {
				const minimum =
					Number(getFieldValue(handler.fields, 'minimum-confidence') ?? 60) / 100;
				const result = await app.ai.classify({
					text: text.slice(0, 2000),
					labels,
					signal: context.signal
				});

				if (result.label && result.confidence >= minimum) {
					context.actionVariables.aiLabel = result.label;
				}
				context.actionVariables.aiConfidence = String(result.confidence);
			} catch (error) {
				// Continue with an empty label so an If → else branch can handle it.
				console.error('AI classify failed', error);
				showAiErrorToast(app, app.i18n.translate('AI could not classify the text'), error);
			}

			next();
		}
	}) satisfies HandlerDefinitionProps;
