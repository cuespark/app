import type { ConditionDefinition, ConditionGroupNode, FieldValue } from '@stream-kit/plugin';

import { matchPhrase } from './commands/match';
import { evaluateConditionTree } from './conditions';

const CONFIDENCE_ITEMS = [50, 60, 70, 80, 90].map((percent) => ({
	value: String(percent),
	label: `${percent}%`
}));

const cooldownCondition: ConditionDefinition = {
	key: 'cooldown',
	type: 'text',
	name: 'Cooldown (seconds)',
	placeholder: '0'
};

const commandSourceCondition: ConditionDefinition = {
	key: 'source',
	type: 'select',
	name: 'Given with',
	placeholder: 'Push-to-talk or wake word',
	items: [
		{ value: 'push-to-talk', label: 'Push-to-talk' },
		{ value: 'wake-word', label: 'Wake word' }
	]
};

export const voiceCommandConditions: ConditionDefinition[] = [
	{
		key: 'phrases',
		type: 'text',
		name: 'Phrases',
		placeholder: 'zet brb aan | be right back',
		required: true
	},
	{
		key: 'match',
		type: 'select',
		name: 'Match',
		defaultValue: 'contains',
		items: [
			{ value: 'contains', label: 'Contains the phrase' },
			{ value: 'equals', label: 'Is exactly the phrase' },
			{ value: 'starts-with', label: 'Starts with the phrase' }
		]
	},
	{ key: 'fuzzy', type: 'checkbox', name: 'Allow small recognition errors', defaultValue: true },
	commandSourceCondition,
	cooldownCondition
];

export const voiceIntentConditions: ConditionDefinition[] = [
	{
		key: 'intent',
		type: 'text',
		name: 'Intent',
		placeholder: 'The streamer takes a short break',
		required: true
	},
	{
		key: 'min-confidence',
		type: 'select',
		name: 'Minimum confidence',
		defaultValue: '70',
		items: CONFIDENCE_ITEMS
	},
	commandSourceCondition,
	cooldownCondition
];

export const speechRecognizedConditions: ConditionDefinition[] = [
	{
		key: 'source',
		type: 'select',
		name: 'Source',
		placeholder: 'Any',
		items: [
			{ value: 'continuous', label: 'Continuous listening' },
			{ value: 'push-to-talk', label: 'Push-to-talk' }
		]
	},
	{ key: 'contains', type: 'text', name: 'Contains', placeholder: 'giveaway' },
	cooldownCondition
];

/**
 * Checks for a fired (or test) context. Phrases, intents and cooldowns are evaluated by the
 * command hub before firing, so they always pass here.
 */
export function validateVoiceContext(
	conditions: ConditionGroupNode,
	context: { source?: string; text?: string; confidence?: number }
): boolean {
	return evaluateConditionTree(conditions, {
		source: (value: FieldValue) => !value || value === 'any' || value === context.source,
		'min-confidence': (value: FieldValue) => (context.confidence ?? 0) >= Number(value) / 100,
		contains: (value: FieldValue) =>
			typeof value !== 'string' ||
			!value.trim() ||
			matchPhrase(context.text ?? '', [value], 'contains', false) !== null
	});
}
