<script lang="ts">
	import type { Webhook } from './webhook.svelte';

	import { Alert } from '@stream-kit/ui/alert';
	import { InputSelect, InputText } from '@stream-kit/ui/input';

	import { normalizeWebhookPath } from '../../lib/webhooks/types';
	import { webhooks } from '../../lib/webhooks/webhooks.svelte';

	type Props = {
		webhook: Webhook;
	};

	let { webhook }: Props = $props();
	const app = webhooks.requireApp();
	const t = app.i18n.t;

	const responseModeItems = [
		{ value: 'immediate', label: t('Respond right away (202 Accepted)') },
		{ value: 'wait', label: t('Wait for Respond to webhook') }
	];

	const path = $derived(normalizeWebhookPath(webhook.path));
	const url = $derived(path ? app.api.getWebhookUrl(path) : null);
</script>

<form class="grid gap-6" onsubmit={(event: SubmitEvent) => event.preventDefault()}>
	<InputText
		label={t('Name')}
		required
		value={webhook.name}
		error={webhook.formErrors?.name}
		oninput={(event) => webhook.setName((event.currentTarget as HTMLInputElement).value)}
	/>

	<InputText
		label={t('Path')}
		required
		placeholder="scene/next"
		value={webhook.path}
		error={webhook.formErrors?.path}
		oninput={(event) => webhook.setPath((event.currentTarget as HTMLInputElement).value)}
	/>

	{#if url}
		<InputText
			label={t('URL')}
			value={url}
			copyable
			copyLabel={t('Copy')}
			copiedLabel={t('Copied')}
		/>
	{:else}
		<Alert
			variant="warning"
			description={t(
				'The API server is off. Enable it under Settings → API Server to receive webhooks.'
			)}
		/>
	{/if}

	<div class="grid gap-2">
		<InputText
			label={t('Secret')}
			type="password"
			readonly
			value={webhook.secret}
			copyable
			copyLabel={t('Copy')}
			copiedLabel={t('Copied')}
			actions={[
				{
					icon: 'ri:refresh-line',
					label: t('Regenerate'),
					onClick: () => webhook.regenerateSecret()
				}
			]}
		/>
		<p class="text-sm text-dark-300">
			{t('Callers send it as Authorization: Bearer <secret>, X-Webhook-Secret or ?secret=.')}
		</p>
	</div>

	<InputSelect
		label={t('Response')}
		items={responseModeItems}
		value={webhook.responseMode}
		onValueChange={(value: string) => {
			if (value === 'immediate' || value === 'wait') {
				webhook.responseMode = value;
			}
		}}
	/>

	{#if webhook.responseMode === 'wait'}
		<div class="grid gap-2">
			<InputText
				label={t('Response timeout (seconds)')}
				type="number"
				min="1"
				max="30"
				value={webhook.responseTimeoutSeconds}
				error={webhook.formErrors?.responseTimeoutSeconds}
				oninput={(event) => {
					webhook.responseTimeoutSeconds = (event.currentTarget as HTMLInputElement).value;
				}}
			/>
			<p class="text-sm text-dark-300">
				{t(
					'The caller waits until an action runs Respond to webhook, and gets 504 after the timeout.'
				)}
			</p>
		</div>
	{/if}
</form>
