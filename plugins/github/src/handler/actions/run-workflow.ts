import type { GitHubWorkflow } from '../../lib/types';
import type {
	HandlerDefinitionProps,
	KeyValueEntry,
	PluginAppApi,
	SelectItem
} from '@cuespark/plugin';

import { getFieldValue, interpolateText } from '../../get-field-value';
import { listRepositoryItems } from '../../lib/conditions';
import {
	reportHandlerError,
	requireClient,
	resolveRepository,
	resolveText
} from '../../lib/handler-helpers';
import { tryGetGitHub } from '../../lib/plugin-api';
import { GITHUB_TEXT_VARIABLES } from '../../lib/variables';

async function listWorkflowItems(app: PluginAppApi, repository: unknown): Promise<SelectItem[]> {
	const client = tryGetGitHub(app)?.client;

	if (!client || typeof repository !== 'string' || !repository.includes('/')) {
		return [];
	}

	try {
		const response = await client.request<{ workflows: GitHubWorkflow[] }>(
			`/repos/${repository}/actions/workflows`,
			{ query: { per_page: 100 } }
		);

		return (response.data?.workflows ?? []).map((workflow) => ({
			// The file name works for workflow_dispatch and survives re-creating the workflow.
			value: workflow.path.split('/').pop() ?? String(workflow.id),
			label: workflow.name
		}));
	} catch (error) {
		console.warn('[github] Could not load workflows', error);
		return [];
	}
}

export const createRunWorkflowHandler = (app: PluginAppApi) =>
	({
		name: 'Run Workflow',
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
				type: 'combobox',
				name: 'Workflow',
				required: true,
				placeholder: 'deploy.yml',
				allowCustomValue: true,
				itemsReloadFromField: 'repository',
				items: (context) => listWorkflowItems(app, context.getFieldValue('repository'))
			},
			{
				type: 'text',
				name: 'Ref',
				required: true,
				placeholder: 'main',
				variables: GITHUB_TEXT_VARIABLES
			},
			{
				type: 'key-value-list',
				name: 'Inputs',
				keyPlaceholder: 'environment',
				valuePlaceholder: 'production'
			}
		],
		execute: async (_action, handler, context, next) => {
			const repository = resolveRepository(handler.fields, context);
			const workflow = resolveText(handler.fields, 'workflow', context);
			const ref = resolveText(handler.fields, 'ref', context);
			const client = requireClient(app);

			if (!repository || !workflow || !ref || !client) {
				return;
			}

			const entries = getFieldValue(handler.fields, 'inputs');
			const inputs: Record<string, string> = {};

			for (const entry of Array.isArray(entries) ? (entries as KeyValueEntry[]) : []) {
				if (entry.key.trim()) {
					inputs[entry.key.trim()] = interpolateText(entry.value, context);
				}
			}

			try {
				await client.request(
					`/repos/${repository}/actions/workflows/${encodeURIComponent(workflow)}/dispatches`,
					{ method: 'POST', body: { ref, inputs } }
				);
				next();
			} catch (error) {
				reportHandlerError(app, 'Run Workflow', error);
			}
		}
	}) satisfies HandlerDefinitionProps;
