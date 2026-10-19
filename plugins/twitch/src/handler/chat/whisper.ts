import type { PluginAppApi } from '@cuespark/plugin';
import type { HandlerDefinitionProps } from '@cuespark/plugin';

import { resolveFieldText } from '../../get-field-value';
import { resolveUserFromContext } from '../../lib/handler-helpers';
import { MESSAGE_TEXT_VARIABLES, TARGET_USER_VARIABLES } from '../../lib/variables';
import { getTwitch } from '../../lib/plugin-api';

export const createWhisperHandler = (app: PluginAppApi) =>
	({
		name: 'Send Whisper',
		fields: [
			{
				type: 'text',
				name: 'Username',
				placeholder: 'Leave empty or use {username}',
				variables: TARGET_USER_VARIABLES
			},
			{
				type: 'text',
				name: 'Message',
				required: true,
				placeholder: 'Whisper message',
				variables: MESSAGE_TEXT_VARIABLES
			}
		],
		execute: (_action, handler, context, next) => {
			const message = resolveFieldText(handler.fields, 'message', context);
			const fieldUser = resolveFieldText(handler.fields, 'user', context);
			const fromUserId = getTwitch(app).userId;

			if (typeof message !== 'string' || !message.trim() || !fromUserId) {
				return;
			}

			const { userName } = resolveUserFromContext(
				context,
				typeof fieldUser === 'string' ? fieldUser : undefined
			);

			if (!userName) {
				return;
			}

			void getTwitch(app).client?.whispers.sendWhisper(fromUserId, userName, message.trim());
			next();
		}
	}) satisfies HandlerDefinitionProps;
