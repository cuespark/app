import type { GitHubIssue } from '../../lib/types';
import type { HandlerDefinitionProps, PluginAppApi } from '@cuespark/plugin';

import { listRepositoryItems } from '../../lib/conditions';
import {
	reportHandlerError,
	requireClient,
	resolveList,
	resolveRepository,
	resolveText,
	setOutputs
} from '../../lib/handler-helpers';
import { GITHUB_TEXT_VARIABLES } from '../../lib/variables';

export const createCreateIssueHandler = (app: PluginAppApi) =>
	({
		name: 'Create Issue',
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
				name: 'Title',
				required: true,
				placeholder: 'Viewer request from {user}',
				variables: GITHUB_TEXT_VARIABLES
			},
			{
				type: 'text',
				name: 'Body',
				placeholder: 'Details of the issue',
				variables: GITHUB_TEXT_VARIABLES
			},
			{
				type: 'text',
				name: 'Labels',
				placeholder: 'bug, from-stream'
			},
			{
				type: 'text',
				name: 'Assignees',
				placeholder: 'octocat'
			}
		],
		outputs: [
			{ key: 'issueNumber', description: 'Number of the new issue' },
			{ key: 'issueUrl', description: 'Link to the new issue on GitHub' }
		],
		execute: async (_action, handler, context, next) => {
			const repository = resolveRepository(handler.fields, context);
			const title = resolveText(handler.fields, 'title', context);
			const client = requireClient(app);

			if (!repository || !title || !client) {
				return;
			}

			try {
				const labels = resolveList(handler.fields, 'labels', context);
				const assignees = resolveList(handler.fields, 'assignees', context);
				const response = await client.request<GitHubIssue>(`/repos/${repository}/issues`, {
					method: 'POST',
					body: {
						title,
						body: resolveText(handler.fields, 'body', context) || undefined,
						labels: labels.length > 0 ? labels : undefined,
						assignees: assignees.length > 0 ? assignees : undefined
					}
				});

				setOutputs(context, {
					issueNumber: response.data?.number,
					issueUrl: response.data?.html_url
				});
				next();
			} catch (error) {
				reportHandlerError(app, 'Create Issue', error);
			}
		}
	}) satisfies HandlerDefinitionProps;
