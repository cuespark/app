import type { HandlerDefinitionProps, PluginAppApi } from '@cuespark/plugin';

import { listRepositoryItems } from '../../lib/conditions';
import {
	reportHandlerError,
	requireClient,
	resolveNumber,
	resolveRepository
} from '../../lib/handler-helpers';
import { GITHUB_TEXT_VARIABLES } from '../../lib/variables';

export const createReopenIssueHandler = (app: PluginAppApi) =>
	({
		name: 'Reopen Issue',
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
					body: { state: 'open' }
				});
				next();
			} catch (error) {
				reportHandlerError(app, 'Reopen Issue', error);
			}
		}
	}) satisfies HandlerDefinitionProps;
