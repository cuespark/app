import type { GitHubStarContext } from '../../contexts';
import type { ConditionGroupNode, PluginAppApi, TriggerDefinitionProps } from '@cuespark/plugin';

import { evaluateEquals, repositoryCondition } from '../../lib/conditions';
import { GITHUB_EVENTS } from '../../lib/poller';
import { createTestStarContext } from '../../lib/test-contexts';
import {
	createDeactivate,
	createOnTest,
	createRepositoryActivate,
	evaluateWith
} from '../../lib/trigger-helpers';

const validate = (conditions: ConditionGroupNode, context: GitHubStarContext) =>
	evaluateWith(conditions, context, {
		repository: (value) => evaluateEquals(context.repository, value)
	});

export const createNewStarTrigger = (app: PluginAppApi) =>
	({
		name: 'New Star',
		conditions: [repositoryCondition(app)],
		validate,
		onTest: createOnTest(() => createTestStarContext()),
		activate: createRepositoryActivate(GITHUB_EVENTS.NEW_STAR, validate),
		deactivate: createDeactivate()
	}) satisfies TriggerDefinitionProps<GitHubStarContext>;
