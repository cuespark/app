import type { SelectItem } from '@stream-kit/plugin';

import type { Webhooks } from './webhooks.svelte';

export function webhookSelectItems(webhooks: Webhooks): SelectItem[] {
	return webhooks.items
		.slice()
		.sort((left, right) => left.name.localeCompare(right.name))
		.map((webhook) => ({ value: webhook.id, label: webhook.name }));
}
