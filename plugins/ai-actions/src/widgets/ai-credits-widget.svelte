<script lang="ts">
	import type { AiUsage, PluginWidgetProps } from '@stream-kit/plugin';

	import { WidgetStat } from '@stream-kit/ui/widget';

	let { app }: PluginWidgetProps = $props();

	const t = $derived(app.i18n.t);

	// Usage lives in the app runtime; mirror it through the callback API.
	let usage = $state<AiUsage | null>(null);
	let available = $state(false);

	$effect(() =>
		app.auth.onChange(() => {
			available = app.ai.available;
			if (available) {
				void app.ai
					.getUsage()
					.catch((cause) => console.error('Could not load AI credits', cause));
			}
		})
	);
	$effect(() => app.ai.onUsageChange((next) => (usage = next)));

	const resetTime = $derived(
		usage
			? new Date(usage.resetsAt).toLocaleTimeString([], {
					hour: '2-digit',
					minute: '2-digit'
				})
			: ''
	);
</script>

{#if !available}
	<WidgetStat label={t('AI credits')} value="—" hint={t('Requires a Stream Kit plan with AI')} />
{:else if usage}
	<WidgetStat
		label={t('AI credits')}
		value={`${usage.remaining} / ${usage.limit}`}
		hint={t('Resets at {time}', { time: resetTime })}
	/>
{:else}
	<WidgetStat label={t('AI credits')} value="…" />
{/if}
