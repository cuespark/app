import type { PluginAppApi } from '@cuespark/plugin';
import type { HandlerDefinitionProps } from '@cuespark/plugin';

import type { ChatMessageContext } from '../../contexts';
import { resolveBroadcasterId } from '../../lib/handler-helpers';
import { getTwitch } from '../../lib/plugin-api';

export const createClearChatHandler = (app: PluginAppApi) =>
	({
		name: 'Clear Chat',
		execute: (_action, _handler, context, next) => {
			const triggerData = context.data as ChatMessageContext;
			const broadcasterId =
				triggerData.msg?.channelId ?? resolveBroadcasterId(context, app);

			if (!broadcasterId) {
				return;
			}

			void getTwitch(app).client?.moderation.deleteChatMessages(broadcasterId);
			next();
		}
	}) satisfies HandlerDefinitionProps;
