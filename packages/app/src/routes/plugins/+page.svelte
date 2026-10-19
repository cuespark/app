<script lang="ts">
	import type { BadgeVariant } from '@cuespark/ui/badge';
	import type { RegisteredPlugin } from '#lib/core/plugins/index.js';
	import type { Snippet } from 'svelte';

	import { Badge } from '@cuespark/ui/badge';
	import { Cell, CellGrid, Eyebrow } from '@cuespark/ui/blueprint';
	import { Button } from '@cuespark/ui/button';
	import { Container } from '@cuespark/ui/container';
	import { EmptyState } from '@cuespark/ui/empty-state';

	import {
		PluginCard,
		PluginCheckUpdatesButton,
		PluginInstallButton
	} from '#lib/components/core/plugins/index.js';
	import {
		resolvePluginStatus,
		updateAllPlugins
	} from '#lib/components/core/plugins/plugin-actions.js';
	import { app } from '#lib/core/index.js';
	import { canApplyPluginUpdates } from '#lib/core/plugins/plugin-update.js';
	import { pluginUpdates } from '#lib/core/plugins/plugin-updates.svelte.js';
	import { useI18n } from '#lib/i18n.js';

	const { t } = useI18n();
	let isUpdatingAll = $state(false);

	const totalCount = $derived(app.plugins.items.length);
	const enabledCount = $derived(app.plugins.items.filter((plugin) => plugin.isEnabled).length);
	const statuses = $derived(
		new Map(app.plugins.items.map((plugin) => [plugin.key, resolvePluginStatus(plugin)]))
	);
	const notConfiguredCount = $derived(
		[...statuses.values()].filter((status) => status === 'not-configured').length
	);
	const canInstallUpdates = $derived(canApplyPluginUpdates());

	// Three groups; each plugin lands in the first one that applies, the rest keep registry order.
	const updatablePlugins = $derived(
		app.plugins.items.filter((plugin) => pluginUpdates.hasUpdate(plugin.key))
	);
	const attentionPlugins = $derived(
		app.plugins.items.filter((plugin) => {
			const status = statuses.get(plugin.key);

			return (
				!pluginUpdates.hasUpdate(plugin.key) &&
				(status === 'not-configured' || status === 'unavailable')
			);
		})
	);
	const otherPlugins = $derived(
		app.plugins.items.filter(
			(plugin) => !updatablePlugins.includes(plugin) && !attentionPlugins.includes(plugin)
		)
	);
	const hasGroups = $derived(updatablePlugins.length > 0 || attentionPlugins.length > 0);

	async function updateAll(): Promise<void> {
		if (isUpdatingAll) {
			return;
		}

		isUpdatingAll = true;

		try {
			await updateAllPlugins(updatablePlugins);
		} finally {
			isUpdatingAll = false;
		}
	}

	$effect(() => {
		app.toolbar.set({
			meta:
				totalCount > 0
					? [
							{
								icon: 'ri:plug-line',
								label: t('{count} plugins', { count: totalCount })
							},
							{
								icon: 'ri:checkbox-circle-line',
								label: t('{count} enabled', { count: enabledCount })
							},
							...(notConfiguredCount > 0
								? [
										{
											icon: 'ri:error-warning-line',
											label: t('{count} not configured', {
												count: notConfiguredCount
											})
										}
									]
								: []),
							...(pluginUpdates.availableCount > 0
								? [
										{
											icon: 'ri:refresh-line',
											label: t('{count} plugin update(s) available.', {
												count: pluginUpdates.availableCount
											})
										}
									]
								: [])
						]
					: [],
			primaryComponents: [
				{
					id: 'plugin-check-updates',
					component: PluginCheckUpdatesButton,
					props: { size: 'default' }
				},
				{
					id: 'plugin-install',
					component: PluginInstallButton,
					props: { size: 'default' }
				}
			]
		});
	});
</script>

{#snippet pluginGrid(plugins: RegisteredPlugin[])}
	<CellGrid cols={3}>
		{#each plugins as plugin (plugin.key)}
			<Cell class="p-0">
				<PluginCard {plugin} />
			</Cell>
		{/each}
	</CellGrid>
{/snippet}

{#snippet pluginSection(
	plugins: RegisteredPlugin[],
	title: string,
	badge: BadgeVariant,
	description?: string,
	actions?: Snippet
)}
	{#if plugins.length > 0}
		<section>
			<div class="mb-3 flex items-end justify-between gap-4">
				<div class="min-w-0">
					<div class="flex items-center gap-2.5">
						<Eyebrow>{title}</Eyebrow>
						<Badge variant={badge} size="sm">{plugins.length}</Badge>
					</div>
					{#if description}
						<p class="mt-1.5 text-sm text-dark-300">{description}</p>
					{/if}
				</div>
				{#if actions}
					<div class="flex shrink-0 items-center gap-2">
						{@render actions()}
					</div>
				{/if}
			</div>
			{@render pluginGrid(plugins)}
		</section>
	{/if}
{/snippet}

{#snippet updateAllAction()}
	{#if canInstallUpdates}
		<Button
			variant="outline"
			size="sm"
			icon="ri:refresh-line"
			disabled={isUpdatingAll}
			isLoading={isUpdatingAll}
			onclick={() => void updateAll()}
		>
			{t('Update all')}
		</Button>
	{/if}
{/snippet}

{#if app.plugins.items.length === 0}
	<EmptyState
		icon="ri:plug-line"
		title={t('No plugins yet')}
		description={t('Install a plugin zip to extend Cuespark with integrations and features.')}
	>
		<PluginInstallButton />
	</EmptyState>
{:else}
	<Container class="flex flex-col gap-8 px-6 py-6">
		{@render pluginSection(
			updatablePlugins,
			t('Updates available'),
			'default',
			t('These plugins have a newer version available.'),
			updateAllAction
		)}
		{@render pluginSection(
			attentionPlugins,
			t('Needs attention'),
			'warning',
			t('Finish setup or fix missing dependencies before these plugins can run.')
		)}
		{#if hasGroups}
			{@render pluginSection(otherPlugins, t('Other plugins'), 'outline')}
		{:else}
			{@render pluginGrid(otherPlugins)}
		{/if}
	</Container>
{/if}
