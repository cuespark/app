import type { PluginAppApi } from '@cuespark/plugin';
import type { HandlerDefinitionProps } from '@cuespark/plugin';

import type { ChatMessageContext } from '../../contexts';
import { getFieldValue } from '../../get-field-value';
import { getYouTube } from '../../lib/plugin-api';

export const createDeleteMessageHandler = (app: PluginAppApi) =>
	({
		name: 'Delete Message',
		fields: [
			{
				type: 'text',
				name: 'Message ID',
				placeholder: 'Leave empty to use trigger message'
			}
		],
		execute: (_action, handler, context, next) => {
			const fieldMessageId = getFieldValue(handler.fields, 'messageId');
			const triggerData = context.data as ChatMessageContext;
			const messageId =
				(typeof fieldMessageId === 'string' && fieldMessageId.trim()) ||
				triggerData.raw?.id ||
				undefined;
			const client = getYouTube(app).client;

			if (!messageId || !client) {
				return;
			}

			void client.deleteLiveChatMessage(messageId);
			next();
		}
	}) satisfies HandlerDefinitionProps;
