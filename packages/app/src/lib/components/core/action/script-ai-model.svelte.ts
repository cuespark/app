import type { HandlerFieldVariable } from '@cuespark/ui/types';
import type { HandlerFieldInstance } from '#lib/core/action/handler/field.js';

import { isAiError } from '#lib/core/ai/index.js';
import { getApp } from '#lib/core/registry.js';
import { generateScript } from '#lib/core/script/generate-script.js';
import { translate } from '#lib/i18n.js';

export type ScriptAiModelOptions = {
	modalId: string;
	field: HandlerFieldInstance;
	/** Default script of the field; a field still on it is written from scratch. */
	template: string;
	actionTriggers: { id: string }[];
	handlerId: string;
	variables: HandlerFieldVariable[];
};

/**
 * State of the "Generate script with AI" modal: the content renders the prompt form,
 * the footer the Cancel / Generate buttons (linked via `formId`).
 */
export class ScriptAiModel {
	prompt = $state('');
	generating = $state(false);
	error = $state('');

	#controller: AbortController | null = null;

	constructor(private readonly options: ScriptAiModelOptions) {}

	get formId(): string {
		return `${this.options.modalId}-form`;
	}

	/** `edit` changes the current script; `create` replaces the template. */
	get mode(): 'create' | 'edit' {
		const source = String(this.options.field.value ?? '').trim();
		return source && source !== this.options.template.trim() ? 'edit' : 'create';
	}

	get canSubmit(): boolean {
		return !this.generating && this.prompt.trim().length > 0;
	}

	async generate(): Promise<void> {
		if (!this.canSubmit) {
			return;
		}

		const app = getApp();
		this.#controller = new AbortController();
		this.generating = true;
		this.error = '';

		try {
			const result = await generateScript(app, {
				prompt: this.prompt.trim(),
				currentScript: this.mode === 'edit' ? String(this.options.field.value) : undefined,
				actionTriggers: this.options.actionTriggers,
				handlerId: this.options.handlerId,
				variables: this.options.variables,
				signal: this.#controller.signal
			});

			// The editor syncs this in with an undo stop, so Ctrl+Z restores the old script.
			this.options.field.value = result.script;
			this.close();

			const notes = result.checked
				? result.notes
				: [translate('The script could not be type-checked.'), ...result.notes];
			app.toast.create({
				title: notes.length ? translate('Check the script') : translate('Script generated'),
				description: notes.length
					? notes.join('\n')
					: translate('Review it before you save the action.'),
				variant: notes.length ? 'warning' : 'success'
			});
		} catch (error) {
			if (isAiError(error) && error.code === 'aborted') {
				return;
			}
			console.error('AI script generation failed', error);
			this.error =
				error instanceof Error ? error.message : translate('The AI request failed.');
		} finally {
			this.generating = false;
			this.#controller = null;
		}
	}

	/** Stops a running request; also called when the modal closes. */
	abort(): void {
		this.#controller?.abort();
	}

	close(): void {
		getApp().modals.get(this.options.modalId)?.close();
	}
}
