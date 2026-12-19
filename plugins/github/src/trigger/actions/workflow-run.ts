import type { GitHubWorkflowRunContext } from '../../contexts';
import type { ConditionGroupNode, PluginAppApi, TriggerDefinitionProps } from '@cuespark/plugin';

import {
	branchCondition,
	conclusionCondition,
	evaluateEquals,
	evaluateTextMatch,
	repositoryCondition,
	textMatchCondition
} from '../../lib/conditions';
import { GITHUB_EVENTS } from '../../lib/poller';
import { createTestWorkflowRunContext } from '../../lib/test-contexts';
import {
	createDeactivate,
	createOnTest,
	createRepositoryActivate,
	evaluateWith
} from '../../lib/trigger-helpers';

const validate = (conditions: ConditionGroupNode, context: GitHubWorkflowRunContext) =>
	evaluateWith(conditions, context, {
		repository: (value) => evaluateEquals(context.repository, value),
		workflow: (value) => evaluateTextMatch(context.workflowName, value),
		conclusion: (value) => evaluateEquals(context.conclusion, value),
		branch: (value) => evaluateEquals(context.branch, value)
	});

export const createWorkflowRunCompletedTrigger = (app: PluginAppApi) =>
	({
		name: 'Workflow Run Completed',
		conditions: [
			repositoryCondition(app),
			textMatchCondition('workflow', 'Workflow', 'CI'),
			conclusionCondition(),
			branchCondition()
		],
		validate,
		onTest: createOnTest(() => createTestWorkflowRunContext()),
		activate: createRepositoryActivate(GITHUB_EVENTS.WORKFLOW_RUN_COMPLETED, validate),
		deactivate: createDeactivate()
	}) satisfies TriggerDefinitionProps<GitHubWorkflowRunContext>;
