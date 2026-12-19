import type { HandlerDefinitionProps, PluginAppApi } from '@cuespark/plugin';

import { listRepositoryItems } from '../../lib/conditions';
import {
	reportHandlerError,
	requireClient,
	resolveList,
	resolveNumber,
	resolveRepository
} from '../../lib/handler-helpers';
import { GITHUB_TEXT_VARIABLES } from '../../lib/variables';

/** Works for issues and pull requests. */
export const createAddLabelsHandler = (app: PluginAppApi) =>
	({
		name: 'Add Labels',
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
				type: 'text',
				name: 'Labels',
				required: true,
				placeholder: 'bug, needs-triage'
			}
		],
		execute: async (_action, handler, context, next) => {
			const repository = resolveRepository(handler.fields, context);
			const number = resolveNumber(handler.fields, 'number', context);
			const labels = resolveList(handler.fields, 'labels', context);
			const client = requireClient(app);

			if (!repository || !number || labels.length === 0 || !client) {
				return;
			}

			try {
				await client.request(`/repos/${repository}/issues/${number}/labels`, {
					method: 'POST',
					body: { labels }
				});
				next();
			} catch (error) {
				reportHandlerError(app, 'Add Labels', error);
			}
		}
	}) satisfies HandlerDefinitionProps;
