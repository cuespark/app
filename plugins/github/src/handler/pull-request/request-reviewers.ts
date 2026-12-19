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

export const createRequestReviewersHandler = (app: PluginAppApi) =>
	({
		name: 'Request Reviewers',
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
				name: 'Reviewers',
				placeholder: 'octocat, monalisa'
			},
			{
				type: 'text',
				name: 'Teams',
				placeholder: 'Team slugs, for example frontend'
			}
		],
		execute: async (_action, handler, context, next) => {
			const repository = resolveRepository(handler.fields, context);
			const number = resolveNumber(handler.fields, 'number', context);
			const reviewers = resolveList(handler.fields, 'reviewers', context);
			const teams = resolveList(handler.fields, 'teams', context);
			const client = requireClient(app);

			if (!repository || !number || reviewers.length + teams.length === 0 || !client) {
				return;
			}

			try {
				await client.request(`/repos/${repository}/pulls/${number}/requested_reviewers`, {
					method: 'POST',
					body: { reviewers, team_reviewers: teams }
				});
				next();
			} catch (error) {
				reportHandlerError(app, 'Request Reviewers', error);
			}
		}
	}) satisfies HandlerDefinitionProps;
