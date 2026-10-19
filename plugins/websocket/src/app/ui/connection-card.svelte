<script lang="ts">
	import type { Connection } from '../lib/connection.svelte';
	import type { Connections } from '../lib/connections.svelte';

	import Icon from '@iconify/svelte';

	import { tooltip } from '@stream-kit/ui/attachments';
	import { Button } from '@stream-kit/ui/button';

	import { cn } from '@stream-kit/plugin/utils';

	import { getConnectionsService } from '../lib/get-connections';

	type Props = {
		connection: Connection;
		connections: Connections;
	};

	let { connection, connections }: Props = $props();
	const t = getConnectionsService().requireApp().i18n.t;

	const status = $derived.by(() => {
		connections.revision;
		return connection.id ? connections.getStatus(connection.id) : 'disconnected';
	});
	const error = $derived.by(() => {
		connections.revision;
		return connection.id ? connections.getError(connection.id) : undefined;
	});

	const statusLabel = $derived.by(() => {
		switch (status) {
			case 'connected':
				return t('Connected');
			case 'connecting':
				return t('Connecting');
			case 'error':
				return t('Error');
			default:
				return t('Disconnected');
		}
	});

	const statusDotClass = $derived.by(() => {
		switch (status) {
			case 'connected':
				return 'bg-success-200';
			case 'connecting':
				return 'animate-pulse bg-primary';
			default:
				return 'bg-dark-400';
		}
	});

	const needsAttention = $derived(status === 'error');
	const connectLabel = $derived(status === 'connected' ? t('Disconnect') : t('Connect'));
	const logsLabel = t('View logs');
</script>

<div class="group/card flex h-full flex-col transition-colors hover:bg-dark-700/40">
	<div class="flex flex-1 flex-col gap-3 p-5">
		<div class="flex items-start gap-3">
			<button
				type="button"
				class={cn(
					'relative flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-md border border-rule transition-colors',
					status === 'connected' ? 'text-primary' : 'text-dark-400'
				)}
				aria-hidden="true"
				tabindex="-1"
				onclick={() => connection.open()}
			>
				<Icon icon="ri:links-line" class="size-5" />
				{#if needsAttention}
					<span
						class="absolute -top-1 -right-1 size-2.5 rounded-full bg-destructive-200 ring-2 ring-background"
					></span>
				{/if}
			</button>

			<div class="min-w-0 flex-1">
				<button
					type="button"
					class="block max-w-full cursor-pointer truncate text-left text-base font-semibold text-dark-50 transition-colors hover:text-primary"
					onclick={() => connection.open()}
				>
					{connection.name.trim()}
				</button>
				<p class="mt-1 flex min-w-0 items-center gap-1.5 font-mono text-[11px] text-dark-400">
					<span class="truncate">{connection.url}</span>
					{#if connection.autoConnect}
						<span class="text-rule-strong">/</span>
						<span class="shrink-0">{t('Auto-connect')}</span>
					{/if}
				</p>
			</div>
		</div>

		{#if error && needsAttention}
			<p class="line-clamp-2 text-sm leading-relaxed text-destructive-100">{error}</p>
		{/if}
	</div>

	<div class="flex h-12 items-center gap-1 border-t border-rule pr-2 pl-5">
		<span
			class={cn(
				'flex min-w-0 flex-1 items-center gap-2 text-xs',
				needsAttention ? 'font-medium text-destructive-100' : 'text-dark-200'
			)}
		>
			{#if needsAttention}
				<Icon icon="ri:error-warning-line" class="size-4 shrink-0" />
			{:else}
				<span class={cn('size-1.5 shrink-0 rounded-full', statusDotClass)}></span>
			{/if}
			<span class="truncate">{statusLabel}</span>
		</span>

		{#if connection.id}
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				icon="ri:file-list-3-line"
				class="text-dark-400 hover:text-dark-50"
				aria-label={logsLabel}
				onclick={() => connection.openLogs()}
				{@attach tooltip(logsLabel)}
			/>
			{#if status === 'connected'}
				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					icon="ri:link-unlink"
					class="text-dark-400 hover:text-destructive-100"
					aria-label={connectLabel}
					onclick={() => connections.disconnect(connection.id!)}
					{@attach tooltip(() => connectLabel)}
				/>
			{:else}
				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					icon="ri:link"
					class="text-dark-400 hover:text-dark-50"
					aria-label={connectLabel}
					onclick={() => connections.connect(connection.id!)}
					{@attach tooltip(() => connectLabel)}
				/>
			{/if}
		{/if}
		<Button
			type="button"
			variant="ghost"
			size="sm"
			icon="ri:arrow-right-s-line"
			iconPosition="end"
			class="text-dark-200 hover:text-dark-50"
			onclick={() => connection.open()}
		>
			{t('Configure')}
		</Button>
	</div>
</div>
