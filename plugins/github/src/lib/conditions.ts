import type { ConditionDefinition, FieldValue, PluginAppApi, SelectItem } from '@cuespark/plugin';

import { matchText } from '../match-text';
import { tryGetGitHub } from './plugin-api';

export const textMatchOperators = [
	{ value: 'contains', label: 'Contains' },
	{ value: 'startsWith', label: 'Starts with' },
	{ value: 'endsWith', label: 'Ends with' },
	{ value: 'equals', label: 'Equals' }
] as const;

export const conclusionItems = [
	{ value: 'success', label: 'Success' },
	{ value: 'failure', label: 'Failure' },
	{ value: 'cancelled', label: 'Cancelled' },
	{ value: 'timed_out', label: 'Timed out' },
	{ value: 'skipped', label: 'Skipped' },
	{ value: 'action_required', label: 'Action required' }
] as const;

export const commentSourceItems = [
	{ value: 'issue', label: 'Issue' },
	{ value: 'pull-request', label: 'Pull request' }
] as const;

/** Repositories of the connected account as select items (`owner/name`). */
export async function listRepositoryItems(app: PluginAppApi): Promise<SelectItem[]> {
	const repositories =
		(await tryGetGitHub(app)
			?.listRepositories()
			.catch((error: unknown) => {
				console.warn('[github] Could not load repositories', error);
				return [];
			})) ?? [];

	return repositories.map((repository) => ({
		value: repository.full_name,
		label: repository.full_name
	}));
}

export function repositoryCondition(app: PluginAppApi): ConditionDefinition {
	return {
		type: 'select',
		key: 'repository',
		name: 'Repository',
		placeholder: 'Select a repository',
		loadingPlaceholder: 'Loading repositories…',
		required: true,
		items: () => listRepositoryItems(app)
	};
}

export function textMatchCondition(
	key: string,
	name: string,
	placeholder: string
): ConditionDefinition {
	return {
		type: 'select-text',
		key,
		name,
		placeholder,
		defaultValue: { type: 'contains', value: '' },
		items: [...textMatchOperators]
	};
}

export function userCondition(): ConditionDefinition {
	return {
		type: 'text',
		key: 'user',
		name: 'User',
		placeholder: 'GitHub username'
	};
}

export function branchCondition(): ConditionDefinition {
	return {
		type: 'text',
		key: 'branch',
		name: 'Branch',
		placeholder: 'main'
	};
}

export function labelCondition(): ConditionDefinition {
	return {
		type: 'text',
		key: 'label',
		name: 'Label',
		placeholder: 'bug'
	};
}

export function conclusionCondition(): ConditionDefinition {
	return {
		type: 'select',
		key: 'conclusion',
		name: 'Conclusion',
		placeholder: 'Conclusion',
		items: [...conclusionItems]
	};
}

export function commentSourceCondition(): ConditionDefinition {
	return {
		type: 'select',
		key: 'source',
		name: 'Comment on',
		placeholder: 'Issue or pull request',
		items: [...commentSourceItems]
	};
}

export function skipPrereleasesCondition(): ConditionDefinition {
	return {
		type: 'checkbox',
		key: 'skip-prereleases',
		name: 'Skip prereleases'
	};
}

export function evaluateEquals(actual: string, value: FieldValue): boolean {
	if (typeof value !== 'string' || !value.trim()) {
		return true;
	}

	return actual.toLowerCase() === value.trim().toLowerCase();
}

export function evaluateTextMatch(actual: string, value: FieldValue): boolean {
	if (!value || typeof value !== 'object' || !('type' in value) || !('value' in value)) {
		return true;
	}

	return matchText(actual, String(value.type), String(value.value));
}

/** True when the comma-separated `labels` contain the label (case-insensitive). */
export function evaluateLabel(labels: string, value: FieldValue): boolean {
	if (typeof value !== 'string' || !value.trim()) {
		return true;
	}

	const needle = value.trim().toLowerCase();

	return labels
		.split(',')
		.map((label) => label.trim().toLowerCase())
		.includes(needle);
}

export function evaluateCommentSource(isPullRequest: boolean, value: FieldValue): boolean {
	if (value === 'issue') {
		return !isPullRequest;
	}

	if (value === 'pull-request') {
		return isPullRequest;
	}

	return true;
}

export function evaluateSkipPrereleases(prerelease: boolean, value: FieldValue): boolean {
	return value === true ? !prerelease : true;
}
