import type { GitHubPullRequestContext } from '../../contexts';
import type { PluginAppApi, TriggerDefinitionProps } from '@cuespark/plugin';

import {
	labelCondition,
	repositoryCondition,
	textMatchCondition,
	userCondition
} from '../../lib/conditions';
import { GITHUB_EVENTS } from '../../lib/poller';
import { createTestMergedPullRequestContext } from '../../lib/test-contexts';
import {
	createDeactivate,
	createOnTest,
	createRepositoryActivate
} from '../../lib/trigger-helpers';
import { validatePullRequest } from './validate';

/** Fires for merged and unmerged closes; `{merged}` tells them apart. */
export const createPullRequestClosedTrigger = (app: PluginAppApi) =>
	({
		name: 'Pull Request Closed',
		conditions: [
			repositoryCondition(app),
			userCondition(),
			textMatchCondition('base-branch', 'Base branch', 'main'),
			textMatchCondition('title', 'Title', 'feat:'),
			labelCondition()
		],
		validate: validatePullRequest,
		onTest: createOnTest(() => createTestMergedPullRequestContext()),
		activate: createRepositoryActivate(GITHUB_EVENTS.PULL_REQUEST_CLOSED, validatePullRequest),
		deactivate: createDeactivate()
	}) satisfies TriggerDefinitionProps<GitHubPullRequestContext>;
