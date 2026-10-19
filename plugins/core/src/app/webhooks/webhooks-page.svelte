<script lang="ts">
	import type { PluginCustomViewProps } from '@stream-kit/plugin';

	import { Alert } from '@stream-kit/ui/alert';
	import { Container } from '@stream-kit/ui/container';
	import { EmptyState } from '@stream-kit/ui/empty-state';

	import { webhooks } from '../../lib/webhooks/webhooks.svelte';
	import { Webhook } from './webhook.svelte';
	import WebhookCard from './webhook-card.svelte';

	let { app, title: _title, description: _description }: PluginCustomViewProps = $props();
	const t = $derived(app.i18n.t);

	const items = $derived(
		webhooks.items.slice().sort((left, right) => left.name.localeCompare(right.name))
	);
	// getWebhookUrl returns null while the API server is stopped.
	const serverRunning = $derived(app.api.getWebhookUrl('') != null);

	$effect(() => {
		app.toolbar.set({
			meta:
				items.length > 0
					? [{ icon: 'ri:webhook-line', label: t('{count} webhooks', { count: items.length }) }]
					: [],
			primaryActions: [
				{
					id: 'add-webhook',
					label: t('Add Webhook'),
					icon: 'ri:add-fill',
					onClick: () => Webhook.createDraft().open()
				}
			]
		});
	});
</script>

{#if items.length === 0}
	<EmptyState
		icon="ri:webhook-line"
		title={t('No webhooks yet')}
		description={t('Create a webhook to let other apps and devices start actions in Stream Kit.')}
		actionLabel={t('Add Webhook')}
		onAction={() => Webhook.createDraft().open()}
	/>
{:else}
	<Container class="grid gap-4 px-6 py-6" size="md">
		{#if !serverRunning}
			<Alert
				variant="warning"
				description={t(
					'The API server is off. Enable it under Settings → API Server to receive webhooks.'
				)}
			/>
		{/if}
		<ul class="divide-y divide-rule rounded-none border border-rule">
			{#each items as webhook (webhook.id)}
				<li class="px-4 py-2 transition-colors hover:bg-dark-700/40">
					<WebhookCard {webhook} />
				</li>
			{/each}
		</ul>
	</Container>
{/if}
