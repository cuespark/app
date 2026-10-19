import type { PluginAppApi } from '@cuespark/plugin';
import type { Action, ActionTrigger } from '@cuespark/plugin';

import { enrichChatMessageWithCommand } from '@cuespark/core';

import { disposeTriggerSubscription, setTriggerSubscription } from './subscription';

export function createActivateWithCommandContext<TContext extends { message: string }>(
	_app: PluginAppApi,
	subscribe: (handler: (context: TContext) => void) => () => void
) {
	return (action: Action, trigger: ActionTrigger) => {
		const unsubscribe = subscribe((context) => {
			const enriched = enrichChatMessageWithCommand(context, trigger.conditions);
			action.fire(trigger, enriched);
		});

		setTriggerSubscription(trigger, { dispose: unsubscribe });
	};
}
