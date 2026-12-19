import type { GitHubRepository } from '../../lib/types';
import type { HandlerDefinitionProps, PluginAppApi } from '@cuespark/plugin';

import { listRepositoryItems } from '../../lib/conditions';
import {
	reportHandlerError,
	requireClient,
	resolveRepository,
	setOutputs
} from '../../lib/handler-helpers';

export const createGetRepositoryHandler = (app: PluginAppApi) =>
	({
		name: 'Get Repository',
		fields: [
			{
				type: 'combobox',
				name: 'Repository',
				required: true,
				placeholder: 'owner/name',
				allowCustomValue: true,
				items: () => listRepositoryItems(app)
			}
		],
		outputs: [
			{ key: 'stars', description: 'Number of stars' },
			{ key: 'forks', description: 'Number of forks' },
			{ key: 'openIssues', description: 'Open issues and pull requests' },
			{ key: 'description', description: 'Repository description' },
			{ key: 'defaultBranch', description: 'Default branch, for example main' }
		],
		execute: async (_action, handler, context, next) => {
			const repository = resolveRepository(handler.fields, context);
			const client = requireClient(app);

			if (!repository || !client) {
				return;
			}

			try {
				const response = await client.request<GitHubRepository>(`/repos/${repository}`);
				const data = response.data;

				setOutputs(context, {
					stars: data?.stargazers_count,
					forks: data?.forks_count,
					openIssues: data?.open_issues_count,
					description: data?.description,
					defaultBranch: data?.default_branch
				});
				next();
			} catch (error) {
				reportHandlerError(app, 'Get Repository', error);
			}
		}
	}) satisfies HandlerDefinitionProps;
