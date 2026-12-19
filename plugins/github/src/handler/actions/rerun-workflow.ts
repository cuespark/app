import type { HandlerDefinitionProps, PluginAppApi } from '@cuespark/plugin';

import { getFieldValue } from '../../get-field-value';
import { listRepositoryItems } from '../../lib/conditions';
import {
	reportHandlerError,
	requireClient,
	resolveNumber,
	resolveRepository
} from '../../lib/handler-helpers';

export const createRerunWorkflowHandler = (app: PluginAppApi) =>
	({
		name: 'Re-run Workflow',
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
				name: 'Run ID',
				required: true,
				placeholder: '{runId}'
			},
			{ type: 'switch', name: 'Only failed jobs' }
		],
		execute: async (_action, handler, context, next) => {
			const repository = resolveRepository(handler.fields, context);
			const runId = resolveNumber(handler.fields, 'run-id', context);
			const client = requireClient(app);

			if (!repository || !runId || !client) {
				return;
			}

			const onlyFailed = getFieldValue(handler.fields, 'only-failed-jobs') === true;

			try {
				await client.request(
					`/repos/${repository}/actions/runs/${runId}/${onlyFailed ? 'rerun-failed-jobs' : 'rerun'}`,
					{ method: 'POST' }
				);
				next();
			} catch (error) {
				reportHandlerError(app, 'Re-run Workflow', error);
			}
		}
	}) satisfies HandlerDefinitionProps;
