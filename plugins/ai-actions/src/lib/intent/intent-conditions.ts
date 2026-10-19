import type { BotChatMessage } from '../plugin-api';
import type { ConditionDefinition, ConditionGroupNode, FieldValue } from '@stream-kit/plugin';

import { evaluateConditionTree } from '../conditions';

const ROLE_ALIASES: Record<string, string[]> = {
	mod: ['mod', 'moderator'],
	broadcaster: ['broadcaster', 'owner'],
	vip: ['vip'],
	subscriber: ['subscriber', 'sponsor'],
	user: ['user', 'viewer']
};

function roleMatches(actualRole: string, expectedRole: string): boolean {
	const expected = expectedRole.trim().toLowerCase();
	return (ROLE_ALIASES[expected] ?? [expected]).includes(actualRole.trim().toLowerCase());
}

export const intentConditionDefinitions: ConditionDefinition[] = [
	{
		key: 'intent',
		type: 'text',
		name: 'Intent',
		placeholder: 'Viewer asks when the next stream is',
		required: true
	},
	{
		key: 'min-confidence',
		type: 'select',
		name: 'Minimum confidence',
		defaultValue: '70',
		items: [50, 60, 70, 80, 90].map((percent) => ({
			value: String(percent),
			label: `${percent}%`
		}))
	},
	{ key: 'cooldown', type: 'text', name: 'Cooldown (seconds)', placeholder: '0' },
	{ key: 'user-cooldown', type: 'text', name: 'Per-user cooldown (seconds)', placeholder: '0' },
	{
		key: 'platform',
		type: 'select',
		name: 'Platform',
		placeholder: 'Any platform',
		items: [
			{ value: 'twitch', label: 'Twitch' },
			{ value: 'youtube', label: 'YouTube' }
		]
	},
	{
		key: 'role',
		type: 'select',
		name: 'Role',
		placeholder: 'Role',
		items: [
			{ value: 'mod', label: 'Mod' },
			{ value: 'broadcaster', label: 'Broadcaster' },
			{ value: 'vip', label: 'VIP' },
			{ value: 'subscriber', label: 'Subscriber' },
			{ value: 'user', label: 'Viewer' }
		]
	},
	{ key: 'min-length', type: 'text', name: 'Minimum message length', placeholder: '3' },
	{ key: 'ignore-commands', type: 'checkbox', name: 'Ignore !commands', defaultValue: true }
];

/** Checks that need no AI call; runs before classifying and again when the trigger fires. */
function filterEvaluators(message: BotChatMessage): Record<string, (value: FieldValue) => boolean> {
	return {
		platform: (value) => !value || value === message.source,
		role: (value) => typeof value !== 'string' || !value || roleMatches(message.role, value),
		'min-length': (value) => {
			const minimum = Number(String(value).trim() || 0);
			return !Number.isFinite(minimum) || message.message.trim().length >= minimum;
		},
		'ignore-commands': (value) => value !== true || !message.message.trim().startsWith('!')
	};
}

export function passesIntentFilters(
	conditions: ConditionGroupNode,
	message: BotChatMessage
): boolean {
	return evaluateConditionTree(conditions, filterEvaluators(message));
}

/**
 * Validates a fired (or test) context. `intent`, `cooldown` and `user-cooldown` are settings
 * read by the intent hub, so they always pass here.
 */
export function validateIntentContext(
	conditions: ConditionGroupNode,
	context: BotChatMessage & { confidence?: number }
): boolean {
	return evaluateConditionTree(conditions, {
		...filterEvaluators(context),
		'min-confidence': (value) => (context.confidence ?? 0) >= Number(value) / 100
	});
}
