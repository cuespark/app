<script lang="ts">
	import type { Webhook } from './webhook.svelte';

	import { Button } from '@stream-kit/ui/button';

	import { webhooks } from '../../lib/webhooks/webhooks.svelte';

	type Props = {
		webhook: Webhook;
	};

	let { webhook }: Props = $props();
	const app = webhooks.requireApp();
	const t = app.i18n.t;

	async function handleDelete() {
		const confirmed = await app.confirm.ask({
			title: t('Delete webhook'),
			description: t('Delete {name}? Callers get 404 and its triggers stop firing.', {
				name: webhook.name.trim() || t('this webhook')
			}),
			confirmLabel: t('Delete')
		});

		if (confirmed) {
			await webhook.delete();
		}
	}
</script>

<div class="flex flex-wrap items-center justify-between gap-2">
	<div class="flex items-center gap-2">
		{#if webhook.id != null}
			<Button
				variant="destructive"
				type="button"
				onclick={() => void handleDelete()}
				icon="ri:delete-bin-line"
			>
				{t('Delete')}
			</Button>
		{/if}
	</div>
	<div class="flex items-center gap-2">
		<Button variant="ghost" type="button" onclick={() => webhook.close()}>{t('Cancel')}</Button>
		<Button type="button" onclick={() => void webhook.save()}>{t('Save')}</Button>
	</div>
</div>
