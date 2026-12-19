import type { ActionEditorContext, PluginAppApi } from '@cuespark/plugin';

import EditActionFormFooter from '../app/ui/edit-action-form-footer.svelte';
import EditActionForm from '../app/ui/edit-action-form.svelte';
import { editAction } from './generate';
import { generateErrorMessage } from './generate-errors';

const MODAL_ID = 'ai-actions-edit-action';
const EDITOR_ACTION_ID = 'ai-actions:edit-with-ai';

/**
 * State of the "Edit with AI" modal: the content renders the prompt form, the footer the
 * Cancel / Apply buttons (linked via `formId`).
 */
export class EditActionModel {
	readonly formId = `${MODAL_ID}-form`;
	prompt = $state('');
	generating = $state(false);
	error = $state('');

	#controller: AbortController | null = null;

	constructor(
		readonly app: PluginAppApi,
		private readonly editor: ActionEditorContext
	) {}

	get canSubmit(): boolean {
		return !this.generating && this.prompt.trim().length > 0;
	}

	async apply(): Promise<void> {
		if (!this.canSubmit) {
			return;
		}

		const t = this.app.i18n.translate;
		this.#controller = new AbortController();
		this.generating = true;
		this.error = '';

		try {
			const result = await editAction(
				this.app,
				this.editor.getRecord(),
				this.prompt.trim(),
				this.#controller.signal
			);
			this.editor.apply(result.record);
			this.close();

			const summary = t(
				'{added} added, {removed} removed. Nothing is saved until you save.',
				{
					added: result.changes.added,
					removed: result.changes.removed
				}
			);
			this.app.toast.create({
				title: t('Check the changes'),
				description: [summary, ...result.notes].join('\n'),
				variant: result.notes.length > 0 ? 'warning' : 'success'
			});
		} catch (cause) {
			if (this.#controller?.signal.aborted) {
				return;
			}
			console.error('AI action edit failed', cause);
			this.error = generateErrorMessage(
				this.app,
				cause,
				t('Something went wrong while changing the action.')
			);
		} finally {
			this.generating = false;
			this.#controller = null;
			void this.app.ai.getUsage().catch(() => {});
		}
	}

	/** Stops a running request; also called when the modal closes. */
	abort(): void {
		this.#controller?.abort();
	}

	close(): void {
		this.app.modal.get(MODAL_ID)?.close();
	}
}

function openEditWithAi(app: PluginAppApi, editor: ActionEditorContext): void {
	const model = new EditActionModel(app, editor);

	app.modal
		.create({
			id: MODAL_ID,
			title: app.i18n.translate('Edit with AI'),
			description: app.i18n.translate(
				'Describe what to change. AI changes the open action; you review it and save.'
			),
			content: EditActionForm,
			footer: EditActionFormFooter,
			props: { model },
			size: 'md',
			onClose: () => model.abort()
		})
		.open();
}

/**
 * Adds "Edit with AI" to the action editor. Returns a function that removes it, or `null`
 * on app versions without editor actions.
 */
export function registerEditWithAi(app: PluginAppApi): (() => void) | null {
	if (!('registerEditorAction' in app.actions)) {
		return null;
	}

	return app.actions.registerEditorAction({
		id: EDITOR_ACTION_ID,
		label: app.i18n.translate('Edit with AI'),
		icon: 'ri:sparkling-2-line',
		// Only actions with something to change; new actions use "Create action with AI".
		isAvailable: (record) =>
			app.ai.available && record.handlers.length + record.triggers.length > 0,
		run: (editor) => openEditWithAi(app, editor)
	});
}
