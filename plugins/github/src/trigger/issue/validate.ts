import type { GitHubIssueContext } from '../../contexts';
import type { ConditionGroupNode } from '@cuespark/plugin';

import { evaluateEquals, evaluateLabel, evaluateTextMatch } from '../../lib/conditions';
import { evaluateWith } from '../../lib/trigger-helpers';

export const validateIssue = (conditions: ConditionGroupNode, context: GitHubIssueContext) =>
	evaluateWith(conditions, context, {
		repository: (value) => evaluateEquals(context.repository, value),
		user: (value) => evaluateEquals(context.user, value),
		title: (value) => evaluateTextMatch(context.title, value),
		label: (value) => evaluateLabel(context.labels, value)
	});
