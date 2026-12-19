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

export const createPullRequestMergedTrigger = (app: PluginAppApi) =>
	({
		name: 'Pull Request Merged',
		conditions: [
			repositoryCondition(app),
			userCondition(),
			textMatchCondition('base-branch', 'Base branch', 'main'),
			textMatchCondition('title', 'Title', 'feat:'),
			labelCondition()
		],
		validate: validatePullRequest,
		onTest: createOnTest(() => createTestMergedPullRequestContext()),
		activate: createRepositoryActivate(GITHUB_EVENTS.PULL_REQUEST_MERGED, validatePullRequest),
		deactivate: createDeactivate()
	}) satisfies TriggerDefinitionProps<GitHubPullRequestContext>;
