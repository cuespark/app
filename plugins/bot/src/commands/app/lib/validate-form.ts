import type { HandlerFieldFormErrors } from '@cuespark/plugin/action';

import {
	extractCommandArgNames,
	RESERVED_COMMAND_ARG_NAMES
} from '@cuespark/core';

import type { CommandSource } from './stored-command';

export type CommandFormErrors = {
	name?: string;
	commandNames?: string;
	handlers?: string;
	sources?: string;
	cooldownGlobal?: string;
	cooldownUser?: string;
	handlerErrors: Record<string, HandlerFieldFormErrors>;
};

const MAX_COOLDOWN_MS = 86_400_000;

const COMMAND_PATTERN = /^[a-z0-9_-]+(\s+<[a-zA-Z_][a-zA-Z0-9_]*>)*$/i;

function getReservedArgName(name: string): string | undefined {
	const normalized = name.toLowerCase();

	return RESERVED_COMMAND_ARG_NAMES.has(normalized) ? name : undefined;
}

function validateCooldownMs(
	value: number | null,
	translate: (key: string, params?: Record<string, string | number | null | undefined>) => string
): string | undefined {
	if (value == null) {
		return undefined;
	}

	if (value < 0) {
		return translate('Cooldown cannot be negative');
	}

	if (value > MAX_COOLDOWN_MS) {
		return translate('Cooldown cannot exceed 24 hours');
	}

	return undefined;
}

export function validateCommandForm(
	input: {
		name: string;
		commandNames: string[];
		handlersCount: number;
		sources: CommandSource[];
		cooldownGlobalMs?: number | null;
		cooldownUserMs?: number | null;
	},
	translate: (key: string, params?: Record<string, string | number | null | undefined>) => string
): CommandFormErrors | null {
	const errors: CommandFormErrors = {
		handlerErrors: {}
	};
	const name = input.name.trim();
	const normalizedNames = input.commandNames.map((value) => value.trim().replace(/^!+/, ''));

	if (!name) {
		errors.name = translate('Name is required');
	}

	const filledNames = normalizedNames.filter(Boolean);

	if (filledNames.length === 0) {
		errors.commandNames = translate('Add at least one command');
	} else {
		for (const value of filledNames) {
			if (!COMMAND_PATTERN.test(value)) {
				errors.commandNames = translate(
					'Use a command name like "hello" or "setalias <target>"'
				);
				break;
			}

			for (const argName of extractCommandArgNames(value)) {
				const reserved = getReservedArgName(argName);

				if (reserved) {
					errors.commandNames = translate('Argument name "{name}" is reserved', {
						name: reserved
					});
					break;
				}
			}

			if (errors.commandNames) {
				break;
			}
		}

		if (
			!errors.commandNames &&
			new Set(filledNames.map((value) => value.toLowerCase())).size !== filledNames.length
		) {
			errors.commandNames = translate('Command names must be unique');
		}
	}

	if (input.handlersCount === 0) {
		errors.handlers = translate('Add at least one handler');
	}

	if (input.sources.length === 0) {
		errors.sources = translate('Select at least one platform');
	}

	errors.cooldownGlobal = validateCooldownMs(input.cooldownGlobalMs ?? null, translate);
	errors.cooldownUser = validateCooldownMs(input.cooldownUserMs ?? null, translate);

	const hasErrors =
		!!errors.name ||
		!!errors.commandNames ||
		!!errors.handlers ||
		!!errors.sources ||
		!!errors.cooldownGlobal ||
		!!errors.cooldownUser ||
		Object.keys(errors.handlerErrors).length > 0;

	return hasErrors ? errors : null;
}
