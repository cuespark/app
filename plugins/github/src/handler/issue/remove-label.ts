import type { HandlerDefinitionProps, PluginAppApi } from '@cuespark/plugin';

import { GitHubApiError } from '../../lib/api-client';
import { listRepositoryItems } from '../../lib/conditions';
import {
	reportHandlerError,
	requireClient,
	resolveNumber,
	resolveRepository,
	resolveText
} from '../../lib/handler-helpers';
import { GITHUB_TEXT_VARIABLES } from '../../lib/variables';

/** Works for issues and pull requests. */
export const createRemoveLabelHandler = (app: PluginAppApi) =>
	({
		name: 'Remove Label',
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
				name: 'Label',
				required: true,
				placeholder: 'needs-triage'
			}
		],
		execute: async (_action, handler, context, next) => {
			const repository = resolveRepository(handler.fields, context);
			const number = resolveNumber(handler.fields, 'number', context);
			const label = resolveText(handler.fields, 'label', context);
			const client = requireClient(app);

			if (!repository || !number || !label || !client) {
				return;
			}

			try {
				await client.request(
					`/repos/${repository}/issues/${number}/labels/${encodeURIComponent(label)}`,
					{ method: 'DELETE' }
				);
				next();
			} catch (error) {
				// The label wasn't on the issue: nothing to remove, so the action continues.
				if (error instanceof GitHubApiError && error.status === 404) {
					next();
					return;
				}

				reportHandlerError(app, 'Remove Label', error);
			}
		}
	}) satisfies HandlerDefinitionProps;
