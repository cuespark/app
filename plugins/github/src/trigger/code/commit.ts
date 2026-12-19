import type { GitHubCommitContext } from '../../contexts';
import type { ConditionGroupNode, PluginAppApi, TriggerDefinitionProps } from '@cuespark/plugin';

import {
	branchCondition,
	evaluateEquals,
	evaluateTextMatch,
	repositoryCondition,
	textMatchCondition,
	userCondition
} from '../../lib/conditions';
import { GITHUB_EVENTS } from '../../lib/poller';
import { createTestCommitContext } from '../../lib/test-contexts';
import {
	branchParams,
	createDeactivate,
	createOnTest,
	createRepositoryActivate,
	evaluateWith
} from '../../lib/trigger-helpers';

const validate = (conditions: ConditionGroupNode, context: GitHubCommitContext) =>
	evaluateWith(conditions, context, {
		repository: (value) => evaluateEquals(context.repository, value),
		// Each branch value gets its own poll; evaluating it again keeps OR/NOT groups correct.
		branch: (value) => evaluateEquals(context.branch, value),
		user: (value) => evaluateEquals(context.user, value),
		message: (value) => evaluateTextMatch(context.message, value)
	});

export const createNewCommitTrigger = (app: PluginAppApi) =>
	({
		name: 'New Commit',
		conditions: [
			repositoryCondition(app),
			branchCondition(),
			userCondition(),
			textMatchCondition('message', 'Commit message', 'fix')
		],
		validate,
		onTest: createOnTest(() => createTestCommitContext()),
		activate: createRepositoryActivate(GITHUB_EVENTS.NEW_COMMIT, validate, branchParams),
		deactivate: createDeactivate()
	}) satisfies TriggerDefinitionProps<GitHubCommitContext>;
