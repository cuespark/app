import type { ConditionDefinition, FieldValue, SelectItem } from '@stream-kit/plugin';

import { getValueAtPath } from './json-path';
import { matchText } from './match-text';
import { textMatchOperators } from './text-match-operators';

export const WEBHOOK_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;

export function webhookSelectCondition(items: () => SelectItem[]): ConditionDefinition {
	return {
		type: 'select',
		name: 'Webhook',
		placeholder: 'Select a webhook',
		required: true,
		items
	};
}

export function webhookMethodCondition(): ConditionDefinition {
	return {
		type: 'select',
		name: 'Method',
		placeholder: 'Any method',
		items: WEBHOOK_METHODS.map((method) => ({ value: method, label: method }))
	};
}

export function webhookJsonFieldCondition(): ConditionDefinition {
	return {
		type: 'text-select-text',
		name: 'JSON field',
		pathPlaceholder: 'data.event',
		valuePlaceholder: 'follow',
		defaultValue: { path: '', type: 'equals', value: '' },
		items: [...textMatchOperators]
	};
}

export function evaluateWebhookMethod(method: string, value: FieldValue): boolean {
	if (typeof value !== 'string' || !value.trim()) {
		return true;
	}

	return method.toUpperCase() === value.trim().toUpperCase();
}

function parseJson(body: string): unknown {
	try {
		return JSON.parse(body);
	} catch {
		return undefined;
	}
}

function isTextSelectTextValue(
	value: FieldValue
): value is { path: string; type: string; value: string } {
	return (
		typeof value === 'object' &&
		value !== null &&
		'path' in value &&
		'type' in value &&
		'value' in value
	);
}

export function evaluateWebhookJsonField(body: string, value: FieldValue): boolean {
	if (!isTextSelectTextValue(value) || !value.path.trim()) {
		return true;
	}

	const resolved = getValueAtPath(parseJson(body), value.path);

	if (resolved === undefined) {
		return false;
	}

	return matchText(resolved, value.type, value.value);
}
