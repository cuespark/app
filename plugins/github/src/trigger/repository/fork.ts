import type { GitHubForkContext } from '../../contexts';
import type { ConditionGroupNode, PluginAppApi, TriggerDefinitionProps } from '@cuespark/plugin';

import { evaluateEquals, repositoryCondition } from '../../lib/conditions';
import { GITHUB_EVENTS } from '../../lib/poller';
import { createTestForkContext } from '../../lib/test-contexts';
import {
	createDeactivate,
	createOnTest,
	createRepositoryActivate,
	evaluateWith
} from '../../lib/trigger-helpers';

const validate = (conditions: ConditionGroupNode, context: GitHubForkContext) =>
	evaluateWith(conditions, context, {
		repository: (value) => evaluateEquals(context.repository, value)
	});

export const createNewForkTrigger = (app: PluginAppApi) =>
	({
		name: 'New Fork',
		conditions: [repositoryCondition(app)],
		validate,
		onTest: createOnTest(() => createTestForkContext()),
		activate: createRepositoryActivate(GITHUB_EVENTS.NEW_FORK, validate),
		deactivate: createDeactivate()
	}) satisfies TriggerDefinitionProps<GitHubForkContext>;
