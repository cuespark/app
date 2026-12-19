import type { HandlerDefinitionProps, PluginAppApi } from '@cuespark/plugin';

import { getFieldValue } from '../../get-field-value';
import { listRepositoryItems } from '../../lib/conditions';
import {
	reportHandlerError,
	requireClient,
	resolveNumber,
	resolveRepository,
	resolveText,
	setOutputs
} from '../../lib/handler-helpers';
import { GITHUB_TEXT_VARIABLES } from '../../lib/variables';

export const createMergePullRequestHandler = (app: PluginAppApi) =>
	({
		name: 'Merge Pull Request',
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
				name: 'Merge method',
				defaultValue: 'merge',
				items: [
					{ value: 'merge', label: 'Merge commit' },
					{ value: 'squash', label: 'Squash and merge' },
					{ value: 'rebase', label: 'Rebase and merge' }
				]
			},
			{
				type: 'text',
				name: 'Commit title',
				placeholder: 'Uses the GitHub default when empty',
				variables: GITHUB_TEXT_VARIABLES
			}
		],
		outputs: [{ key: 'mergeSha', description: 'SHA of the merge commit' }],
		execute: async (_action, handler, context, next) => {
			const repository = resolveRepository(handler.fields, context);
			const number = resolveNumber(handler.fields, 'number', context);
			const client = requireClient(app);

			if (!repository || !number || !client) {
				return;
			}

			try {
				const response = await client.request<{ sha: string }>(
					`/repos/${repository}/pulls/${number}/merge`,
					{
						method: 'PUT',
						body: {
							merge_method: String(
								getFieldValue(handler.fields, 'merge-method') || 'merge'
							),
							commit_title:
								resolveText(handler.fields, 'commit-title', context) || undefined
						}
					}
				);

				setOutputs(context, { mergeSha: response.data?.sha });
				next();
			} catch (error) {
				reportHandlerError(app, 'Merge Pull Request', error);
			}
		}
	}) satisfies HandlerDefinitionProps;
