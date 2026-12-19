import type { GitHubPullRequestContext } from '../../contexts';
import type { PluginAppApi, TriggerDefinitionProps } from '@cuespark/plugin';

import {
	labelCondition,
	repositoryCondition,
	textMatchCondition,
	userCondition
} from '../../lib/conditions';
import { GITHUB_EVENTS } from '../../lib/poller';
import { createTestPullRequestContext } from '../../lib/test-contexts';
import {
	createDeactivate,
	createOnTest,
	createRepositoryActivate
} from '../../lib/trigger-helpers';
import { validatePullRequest } from './validate';

export const createPullRequestOpenedTrigger = (app: PluginAppApi) =>
	({
		name: 'Pull Request Opened',
		conditions: [
			repositoryCondition(app),
			userCondition(),
			textMatchCondition('base-branch', 'Base branch', 'main'),
			textMatchCondition('title', 'Title', 'feat:'),
			labelCondition()
		],
		validate: validatePullRequest,
		onTest: createOnTest(() => createTestPullRequestContext()),
		activate: createRepositoryActivate(GITHUB_EVENTS.PULL_REQUEST_OPENED, validatePullRequest),
		deactivate: createDeactivate()
	}) satisfies TriggerDefinitionProps<GitHubPullRequestContext>;
