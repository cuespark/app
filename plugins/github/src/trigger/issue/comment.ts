import type { GitHubCommentContext } from '../../contexts';
import type { ConditionGroupNode, PluginAppApi, TriggerDefinitionProps } from '@cuespark/plugin';

import {
	commentSourceCondition,
	evaluateCommentSource,
	evaluateEquals,
	evaluateTextMatch,
	repositoryCondition,
	textMatchCondition,
	userCondition
} from '../../lib/conditions';
import { GITHUB_EVENTS } from '../../lib/poller';
import { createTestCommentContext } from '../../lib/test-contexts';
import {
	createDeactivate,
	createOnTest,
	createRepositoryActivate,
	evaluateWith
} from '../../lib/trigger-helpers';

const validate = (conditions: ConditionGroupNode, context: GitHubCommentContext) =>
	evaluateWith(conditions, context, {
		repository: (value) => evaluateEquals(context.repository, value),
		user: (value) => evaluateEquals(context.user, value),
		body: (value) => evaluateTextMatch(context.body, value),
		source: (value) => evaluateCommentSource(context.isPullRequest, value)
	});

export const createNewCommentTrigger = (app: PluginAppApi) =>
	({
		name: 'New Comment',
		conditions: [
			repositoryCondition(app),
			userCondition(),
			textMatchCondition('body', 'Comment', '/deploy'),
			commentSourceCondition()
		],
		validate,
		onTest: createOnTest(() => createTestCommentContext()),
		activate: createRepositoryActivate(GITHUB_EVENTS.COMMENT_CREATED, validate),
		deactivate: createDeactivate()
	}) satisfies TriggerDefinitionProps<GitHubCommentContext>;
