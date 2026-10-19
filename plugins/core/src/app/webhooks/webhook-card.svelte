<script lang="ts">
	import type { WebhookRecord } from '../../lib/webhooks/types';

	import { Badge } from '@stream-kit/ui/badge';

	import { webhooks } from '../../lib/webhooks/webhooks.svelte';
	import { Webhook } from './webhook.svelte';

	type Props = {
		webhook: WebhookRecord;
	};

	let { webhook }: Props = $props();
	const app = webhooks.requireApp();
	const t = app.i18n.t;

	const url = $derived(app.api.getWebhookUrl(webhook.path) ?? `/webhook/${webhook.path}`);
</script>

<div class="group/card flex min-w-0 flex-1 items-center gap-3 transition-colors">
	<button
		type="button"
		class="flex min-w-0 flex-1 cursor-pointer flex-col gap-1 text-left"
		onclick={() => Webhook.fromRecord(webhook).open()}
	>
		<span class="truncate text-base font-semibold text-dark-50">{webhook.name}</span>
		<span class="flex min-w-0 flex-wrap items-center gap-1.5">
			<span class="truncate font-mono text-xs text-dark-300">{url}</span>
			<Badge size="sm" variant="secondary">
				{webhook.responseMode === 'wait'
					? t('Waits up to {seconds}s', { seconds: webhook.responseTimeoutSeconds })
					: t('Responds right away')}
			</Badge>
		</span>
	</button>
</div>
