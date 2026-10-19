import type { Modal } from '@stream-kit/plugin/action';

import {
	createWebhookSecret,
	DEFAULT_RESPONSE_TIMEOUT_SECONDS,
	MAX_RESPONSE_TIMEOUT_SECONDS,
	normalizeWebhookPath,
	type WebhookRecord,
	type WebhookResponseMode
} from '../../lib/webhooks/types';
import { webhooks } from '../../lib/webhooks/webhooks.svelte';
import WebhookForm from './webhook-form.svelte';
import WebhookFormFooter from './webhook-form-footer.svelte';

export type WebhookFormErrors = {
	name?: string;
	path?: string;
	responseTimeoutSeconds?: string;
};

/** Editable copy of a webhook, backing the create/edit modal. */
export class Webhook {
	id?: string;
	modalId?: string;
	name: string = $state('');
	path: string = $state('');
	secret: string = $state('');
	responseMode: WebhookResponseMode = $state('immediate');
	responseTimeoutSeconds: string = $state(String(DEFAULT_RESPONSE_TIMEOUT_SECONDS));
	formErrors: WebhookFormErrors | null = $state(null);
	/** Until the user edits the path, it follows the name. */
	private pathTouched = false;

	static createDraft(): Webhook {
		const webhook = new Webhook();
		webhook.secret = createWebhookSecret();
		return webhook;
	}

	static fromRecord(record: WebhookRecord): Webhook {
		const webhook = new Webhook();
		webhook.id = record.id;
		webhook.name = record.name;
		webhook.path = record.path;
		webhook.secret = record.secret;
		webhook.responseMode = record.responseMode;
		webhook.responseTimeoutSeconds = String(record.responseTimeoutSeconds);
		webhook.pathTouched = true;
		return webhook;
	}

	setName(name: string): void {
		this.name = name;
		if (!this.pathTouched) {
			this.path = normalizeWebhookPath(name);
		}
	}

	setPath(path: string): void {
		this.path = path;
		this.pathTouched = true;
	}

	regenerateSecret(): void {
		this.secret = createWebhookSecret();
	}

	open(): Modal {
		const app = webhooks.requireApp();

		this.modalId = this.id != null ? `core-webhook-${this.id}` : `core-webhook-draft-${crypto.randomUUID()}`;

		const title =
			this.id != null
				? app.i18n.translate('Edit {name}', { name: this.name })
				: app.i18n.translate('New Webhook');
		const modalProps = { webhook: this };
		const existing = app.modal.get(this.modalId);

		if (existing) {
			existing.title = title;
			existing.props = modalProps;
			existing.open();
			this.formErrors = null;
			return existing;
		}

		const modal = app.modal.create({
			id: this.modalId,
			title,
			content: WebhookForm,
			footer: WebhookFormFooter,
			props: modalProps
		});

		modal.open();
		this.formErrors = null;

		return modal;
	}

	close(): void {
		if (this.modalId == null) {
			return;
		}

		webhooks.requireApp().modal.get(this.modalId)?.close();
	}

	validateForm(): boolean {
		const t = webhooks.requireApp().i18n.translate;
		const errors: WebhookFormErrors = {};
		const path = normalizeWebhookPath(this.path);
		const timeout = Number(this.responseTimeoutSeconds);

		if (!this.name.trim()) {
			errors.name = t('Name is required');
		}

		if (!path) {
			errors.path = t('Path is required');
		} else if (webhooks.isPathTaken(path, this.id)) {
			errors.path = t('Another webhook already uses this path');
		}

		if (
			this.responseMode === 'wait' &&
			(!Number.isFinite(timeout) || timeout <= 0 || timeout > MAX_RESPONSE_TIMEOUT_SECONDS)
		) {
			errors.responseTimeoutSeconds = t('Enter 1 to {max} seconds', {
				max: MAX_RESPONSE_TIMEOUT_SECONDS
			});
		}

		this.formErrors = Object.keys(errors).length > 0 ? errors : null;
		return this.formErrors == null;
	}

	async save(): Promise<boolean> {
		if (!this.validateForm()) {
			return false;
		}

		const app = webhooks.requireApp();

		try {
			const saved = await webhooks.save(this.id, {
				name: this.name,
				path: this.path,
				secret: this.secret,
				responseMode: this.responseMode,
				responseTimeoutSeconds: Number(this.responseTimeoutSeconds)
			});
			this.id = saved.id;

			app.toast.create({
				title: app.i18n.translate('Webhook saved'),
				variant: 'success'
			});

			this.close();
			return true;
		} catch (error) {
			app.toast.create({
				title: app.i18n.translate('Could not save webhook'),
				description:
					error instanceof Error ? error.message : app.i18n.translate('Something went wrong.'),
				variant: 'error'
			});
			return false;
		}
	}

	async delete(): Promise<void> {
		if (this.id == null) {
			return;
		}

		await webhooks.delete(this.id);
		this.close();
	}
}
