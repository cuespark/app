import type { GitHubRelease } from '../../lib/types';
import type { HandlerDefinitionProps, PluginAppApi } from '@cuespark/plugin';

import { getFieldValue } from '../../get-field-value';
import { listRepositoryItems } from '../../lib/conditions';
import {
	reportHandlerError,
	requireClient,
	resolveRepository,
	resolveText,
	setOutputs
} from '../../lib/handler-helpers';
import { GITHUB_TEXT_VARIABLES } from '../../lib/variables';

export const createCreateReleaseHandler = (app: PluginAppApi) =>
	({
		name: 'Create Release',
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
				name: 'Tag',
				required: true,
				placeholder: 'v1.2.0',
				variables: GITHUB_TEXT_VARIABLES
			},
			{
				type: 'text',
				name: 'Target',
				placeholder: 'Branch or commit SHA, default branch when empty',
				variables: GITHUB_TEXT_VARIABLES
			},
			{
				type: 'text',
				name: 'Name',
				placeholder: 'Uses the tag when empty',
				variables: GITHUB_TEXT_VARIABLES
			},
			{
				type: 'text',
				name: 'Notes',
				placeholder: 'What changed in this release',
				variables: GITHUB_TEXT_VARIABLES
			},
			{ type: 'switch', name: 'Generate notes' },
			{ type: 'switch', name: 'Draft' },
			{ type: 'switch', name: 'Prerelease' }
		],
		outputs: [
			{ key: 'releaseId', description: 'ID of the new release' },
			{ key: 'releaseUrl', description: 'Link to the new release on GitHub' }
		],
		execute: async (_action, handler, context, next) => {
			const repository = resolveRepository(handler.fields, context);
			const tag = resolveText(handler.fields, 'tag', context);
			const client = requireClient(app);

			if (!repository || !tag || !client) {
				return;
			}

			try {
				const response = await client.request<GitHubRelease>(
					`/repos/${repository}/releases`,
					{
						method: 'POST',
						body: {
							tag_name: tag,
							target_commitish:
								resolveText(handler.fields, 'target', context) || undefined,
							name: resolveText(handler.fields, 'name', context) || undefined,
							body: resolveText(handler.fields, 'notes', context) || undefined,
							generate_release_notes:
								getFieldValue(handler.fields, 'generate-notes') === true,
							draft: getFieldValue(handler.fields, 'draft') === true,
							prerelease: getFieldValue(handler.fields, 'prerelease') === true
						}
					}
				);

				setOutputs(context, {
					releaseId: response.data?.id,
					releaseUrl: response.data?.html_url
				});
				next();
			} catch (error) {
				reportHandlerError(app, 'Create Release', error);
			}
		}
	}) satisfies HandlerDefinitionProps;
