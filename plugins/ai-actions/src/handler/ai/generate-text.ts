import type { HandlerDefinitionProps, PluginAppApi } from '@stream-kit/plugin';

import { getFieldValue, resolveFieldText } from '../../get-field-value';
import { showAiErrorToast } from '../../lib/ai-error-toast';

const DEFAULT_OUTPUT = 'aiText';

function outputKey(value: unknown): string {
	const key = typeof value === 'string' ? value.trim() : '';
	return /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(key) ? key : DEFAULT_OUTPUT;
}

export const createGenerateTextHandler = (app: PluginAppApi) =>
	({
		name: 'Generate text',
		fields: [
			{
				type: 'text',
				name: 'Prompt',
				placeholder: 'Write a short, playful welcome for {user}',
				required: true
			},
			{
				type: 'text',
				name: 'Instructions',
				placeholder: 'Style or persona, e.g. "Friendly pirate, in Dutch"',
				description: 'Optional. Applies to the tone, never overrides safety rules.'
			},
			{
				type: 'select',
				name: 'Length',
				items: [
					{ value: 'short', label: 'Short (1–2 sentences)' },
					{ value: 'medium', label: 'Medium (a short paragraph)' }
				],
				defaultValue: 'short'
			},
			{
				type: 'text',
				name: 'Output variable',
				placeholder: DEFAULT_OUTPUT,
				description: 'Name of the variable later handlers use, without braces.',
				variables: false
			}
		],
		outputs: ({ getFieldValue: getValue }) => [
			{ key: outputKey(getValue('output-variable')), description: 'Generated text' }
		],
		timeout: 45_000,
		execute: async (_action, handler, context, next) => {
			const prompt = resolveFieldText(handler.fields, 'prompt', context)?.trim();
			if (!prompt) {
				return;
			}

			try {
				const length =
					getFieldValue(handler.fields, 'length') === 'medium' ? 'medium' : 'short';
				const { text } = await app.ai.generateText({
					prompt,
					instructions:
						resolveFieldText(handler.fields, 'instructions', context)?.trim() ||
						undefined,
					length,
					signal: context.signal
				});

				context.actionVariables ??= {};
				context.actionVariables[
					outputKey(getFieldValue(handler.fields, 'output-variable'))
				] = text;
				next();
			} catch (error) {
				// Stop the chain: later steps would otherwise post empty text.
				console.error('AI generate text failed', error);
				showAiErrorToast(app, app.i18n.translate('AI text could not be generated'), error);
			}
		}
	}) satisfies HandlerDefinitionProps;
