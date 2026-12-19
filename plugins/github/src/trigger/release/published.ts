import type { GitHubReleaseContext } from '../../contexts';
import type { ConditionGroupNode, PluginAppApi, TriggerDefinitionProps } from '@cuespark/plugin';

import {
	evaluateEquals,
	evaluateSkipPrereleases,
	evaluateTextMatch,
	repositoryCondition,
	skipPrereleasesCondition,
	textMatchCondition
} from '../../lib/conditions';
import { GITHUB_EVENTS } from '../../lib/poller';
import { createTestReleaseContext } from '../../lib/test-contexts';
import {
	createDeactivate,
	createOnTest,
	createRepositoryActivate,
	evaluateWith
} from '../../lib/trigger-helpers';

const validate = (conditions: ConditionGroupNode, context: GitHubReleaseContext) =>
	evaluateWith(conditions, context, {
		repository: (value) => evaluateEquals(context.repository, value),
		tag: (value) => evaluateTextMatch(context.tagName, value),
		'skip-prereleases': (value) => evaluateSkipPrereleases(context.prerelease, value)
	});

export const createReleasePublishedTrigger = (app: PluginAppApi) =>
	({
		name: 'Release Published',
		conditions: [
			repositoryCondition(app),
			textMatchCondition('tag', 'Tag', 'v1.'),
			skipPrereleasesCondition()
		],
		validate,
		onTest: createOnTest(() => createTestReleaseContext()),
		activate: createRepositoryActivate(GITHUB_EVENTS.RELEASE_PUBLISHED, validate),
		deactivate: createDeactivate()
	}) satisfies TriggerDefinitionProps<GitHubReleaseContext>;
