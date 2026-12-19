import type { HandlerFieldVariable } from '@cuespark/plugin';

export const REPOSITORY_VARIABLE: HandlerFieldVariable = { key: 'repository', label: 'Repository' };
export const USER_VARIABLE: HandlerFieldVariable = { key: 'user', label: 'GitHub user' };
export const NUMBER_VARIABLE: HandlerFieldVariable = {
	key: 'number',
	label: 'Issue or pull request number'
};
export const TITLE_VARIABLE: HandlerFieldVariable = { key: 'title', label: 'Title' };
export const URL_VARIABLE: HandlerFieldVariable = { key: 'url', label: 'GitHub URL' };
export const BRANCH_VARIABLE: HandlerFieldVariable = { key: 'branch', label: 'Branch' };

export const GITHUB_TEXT_VARIABLES: HandlerFieldVariable[] = [
	REPOSITORY_VARIABLE,
	USER_VARIABLE,
	NUMBER_VARIABLE,
	TITLE_VARIABLE,
	URL_VARIABLE,
	BRANCH_VARIABLE
];

/** GitHub contexts are flat, so every primitive field becomes a `{key}` variable. */
export function contextToVariables(context: unknown): Record<string, string> {
	if (!context || typeof context !== 'object') {
		return {};
	}

	const variables: Record<string, string> = {};

	for (const [key, value] of Object.entries(context as Record<string, unknown>)) {
		if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
			variables[key] = String(value);
		}
	}

	return variables;
}
