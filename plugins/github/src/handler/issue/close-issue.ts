import type { HandlerDefinitionProps, PluginAppApi } from '@cuespark/plugin';

import { getFieldValue } from '../../get-field-value';
import { listRepositoryItems } from '../../lib/conditions';
import {
	reportHandlerError,
	requireClient,
	resolveNumber,
	resolveRepository
} from '../../lib/handler-helpers';
import { GITHUB_TEXT_VARIABLES } from '../../lib/variables';

export const createCloseIssueHandler = (app: PluginAppApi) =>
	({
		name: 'Close Issue',
		fields: [
			{
				type: 'combobox',
				name: 'Repository',
				required: true,
				placeholder: 'owner/name',
				allowCustomValue: true,
				items: () => listRepositoryItems(app)
			},
			{
				type: 'text',
				name: 'Number',
				required: true,
				placeholder: '{number}',
				variables: GITHUB_TEXT_VARIABLES
			},
			{
				type: 'select',
				name: 'Reason',
				defaultValue: 'completed',
				items: [
					{ value: 'completed', label: 'Completed' },
					{ value: 'not_planned', label: 'Not planned' }
				]
			}
		],
		execute: async (_action, handler, context, next) => {
			const repository = resolveRepository(handler.fields, context);
			const number = resolveNumber(handler.fields, 'number', context);
			const client = requireClient(app);

			if (!repository || !number || !client) {
				return;
			}

			try {
				await client.request(`/repos/${repository}/issues/${number}`, {
					method: 'PATCH',
					body: {
						state: 'closed',
						state_reason: String(getFieldValue(handler.fields, 'reason') || 'completed')
					}
				});
				next();
			} catch (error) {
				reportHandlerError(app, 'Close Issue', error);
			}
		}
	}) satisfies HandlerDefinitionProps;
