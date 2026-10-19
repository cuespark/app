import type { PluginAppApi } from '@cuespark/plugin';
import type { TriggerDefinitionProps } from '@cuespark/plugin';

import type { MemberMilestoneContext } from '../../contexts';
import { subscribeYouTubeEvent } from '../../lib/chat-setup';
import {
	evaluateMessageMatch,
	evaluateMinNumber,
	evaluateUserMatch,
	messageMatchCondition,
	minNumberCondition,
	userMatchCondition
} from '../../lib/conditions';
import { YOUTUBE_EVENTS } from '../../lib/event-hub';
import { createTestMemberMilestoneContext } from '../../lib/test-contexts';
import { createActivate, createDeactivate, createOnTest, evaluateWith } from '../../lib/trigger-helpers';

export const createMemberMilestoneTrigger = (app: PluginAppApi) =>
	({
		name: 'Member Milestone',
		conditions: [
			messageMatchCondition(),
			userMatchCondition(),
			minNumberCondition('minMemberMonth', 'Minimum Member Months')
		],
		validate: (conditions, context) => {
			const ctx = context as MemberMilestoneContext;

			return evaluateWith(conditions, context, {
				match: (value) => evaluateMessageMatch(ctx.message, value),
				user: (value) => evaluateUserMatch(ctx.user, value),
				minMemberMonth: (value) => evaluateMinNumber(ctx.memberMonth, value)
			});
		},
		onTest: createOnTest(() => createTestMemberMilestoneContext()),
		activate: createActivate(
			app,
			(handler) =>
				subscribeYouTubeEvent<MemberMilestoneContext>(YOUTUBE_EVENTS.MEMBER_MILESTONE, handler),
			(conditions, context) => {
				const ctx = context as MemberMilestoneContext;
				return evaluateWith(conditions, context, {
					match: (value) => evaluateMessageMatch(ctx.message, value),
					user: (value) => evaluateUserMatch(ctx.user, value),
					minMemberMonth: (value) => evaluateMinNumber(ctx.memberMonth, value)
				});
			}
		),
		deactivate: createDeactivate()
	}) satisfies TriggerDefinitionProps;
