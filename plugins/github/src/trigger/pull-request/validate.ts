import type { GitHubPullRequestContext } from '../../contexts';
import type { ConditionGroupNode } from '@cuespark/plugin';

import { evaluateEquals, evaluateLabel, evaluateTextMatch } from '../../lib/conditions';
import { evaluateWith } from '../../lib/trigger-helpers';

export const validatePullRequest = (
	conditions: ConditionGroupNode,
	context: GitHubPullRequestContext
) =>
	evaluateWith(conditions, context, {
		repository: (value) => evaluateEquals(context.repository, value),
		user: (value) => evaluateEquals(context.user, value),
		'base-branch': (value) => evaluateTextMatch(context.baseBranch, value),
		title: (value) => evaluateTextMatch(context.title, value),
		label: (value) => evaluateLabel(context.labels, value)
	});
