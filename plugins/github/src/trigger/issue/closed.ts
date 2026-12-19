import type { GitHubIssueContext } from '../../contexts';
import type { PluginAppApi, TriggerDefinitionProps } from '@cuespark/plugin';

import {
	labelCondition,
	repositoryCondition,
	textMatchCondition,
	userCondition
} from '../../lib/conditions';
import { GITHUB_EVENTS } from '../../lib/poller';
import { createTestIssueContext } from '../../lib/test-contexts';
import {
	createDeactivate,
	createOnTest,
	createRepositoryActivate
} from '../../lib/trigger-helpers';
import { validateIssue } from './validate';

export const createIssueClosedTrigger = (app: PluginAppApi) =>
	({
		name: 'Issue Closed',
		conditions: [
			repositoryCondition(app),
			userCondition(),
			textMatchCondition('title', 'Title', 'bug'),
			labelCondition()
		],
		validate: validateIssue,
		onTest: createOnTest(() => createTestIssueContext()),
		activate: createRepositoryActivate(GITHUB_EVENTS.ISSUE_CLOSED, validateIssue),
		deactivate: createDeactivate()
	}) satisfies TriggerDefinitionProps<GitHubIssueContext>;
