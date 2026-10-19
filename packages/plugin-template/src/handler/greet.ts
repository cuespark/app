import type { HandlerDefinitionProps } from '@cuespark/plugin';

import { getFieldValue } from '@cuespark/core';

export const createGreetHandler = (): HandlerDefinitionProps => ({
	name: 'Show greeting',
	fields: [
		{
			key: 'message',
			type: 'text',
			name: 'Message',
			required: true,
			placeholder: 'Hello from Cuespark!'
		}
	],
	execute: (_action, handler, _context, next) => {
		const message = getFieldValue(handler.fields, 'message');
		const text =
			typeof message === 'string' && message.trim()
				? message.trim()
				: 'Hello from Cuespark!';

		console.info(`[hello-world] ${text}`);
		next();
	}
});
