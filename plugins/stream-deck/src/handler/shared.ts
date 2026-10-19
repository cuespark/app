import type { HandlerFieldDefinition } from '@cuespark/plugin';

export function aliasField(): HandlerFieldDefinition {
	return {
		type: 'text',
		name: 'Alias',
		placeholder: 'Leave empty to use last pressed key'
	};
}
