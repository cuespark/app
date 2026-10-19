import type { PluginAppApi } from '@cuespark/plugin';
import type { TriggerDefinitionProps } from '@cuespark/plugin';

import type { MembershipGiftContext } from '../../contexts';
import { subscribeYouTubeEvent } from '../../lib/chat-setup';
import {
	evaluateMinNumber,
	evaluateUserMatch,
	minNumberCondition,
	userMatchCondition
} from '../../lib/conditions';
import { YOUTUBE_EVENTS } from '../../lib/event-hub';
import { createTestMembershipGiftContext } from '../../lib/test-contexts';
import { createActivate, createDeactivate, createOnTest, evaluateWith } from '../../lib/trigger-helpers';

export const createMembershipGiftTrigger = (app: PluginAppApi) =>
	({
		name: 'Membership Gift',
		conditions: [userMatchCondition(), minNumberCondition('minGiftCount', 'Minimum Gift Count')],
		validate: (conditions, context) => {
			const ctx = context as MembershipGiftContext;

			return evaluateWith(conditions, context, {
				user: (value) => evaluateUserMatch(ctx.user, value),
				minGiftCount: (value) => evaluateMinNumber(ctx.giftCount, value)
			});
		},
		onTest: createOnTest(() => createTestMembershipGiftContext()),
		activate: createActivate(
			app,
			(handler) =>
				subscribeYouTubeEvent<MembershipGiftContext>(YOUTUBE_EVENTS.MEMBERSHIP_GIFT, handler),
			(conditions, context) => {
				const ctx = context as MembershipGiftContext;
				return evaluateWith(conditions, context, {
					user: (value) => evaluateUserMatch(ctx.user, value),
					minGiftCount: (value) => evaluateMinNumber(ctx.giftCount, value)
				});
			}
		),
		deactivate: createDeactivate()
	}) satisfies TriggerDefinitionProps;
