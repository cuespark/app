import type { GitHubIssueComment } from '../../lib/types';
import type { HandlerDefinitionProps, PluginAppApi } from '@cuespark/plugin';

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

/** Works for issues and pull requests; GitHub shares the comment API. */
export const createAddCommentHandler = (app: PluginAppApi) =>
	({
		name: 'Add Comment',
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
				name: 'Comment',
				required: true,
				placeholder: 'Thanks {user}!',
				variables: GITHUB_TEXT_VARIABLES
			}
		],
		outputs: [{ key: 'commentUrl', description: 'Link to the new comment on GitHub' }],
		execute: async (_action, handler, context, next) => {
			const repository = resolveRepository(handler.fields, context);
			const number = resolveNumber(handler.fields, 'number', context);
			const body = resolveText(handler.fields, 'comment', context);
			const client = requireClient(app);

			if (!repository || !number || !body || !client) {
				return;
			}

			try {
				const response = await client.request<GitHubIssueComment>(
					`/repos/${repository}/issues/${number}/comments`,
					{ method: 'POST', body: { body } }
				);

				setOutputs(context, { commentUrl: response.data?.html_url });
				next();
			} catch (error) {
				reportHandlerError(app, 'Add Comment', error);
			}
		}
	}) satisfies HandlerDefinitionProps;
