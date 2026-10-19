<script lang="ts">
	import type { Action as ActionType } from '#lib/core/action/action.svelte.js';

	import Icon from '@iconify/svelte';

	import { Eyebrow } from '@cuespark/ui/blueprint';
	import { tooltip, tooltipSnippet } from '@cuespark/ui/attachments';
	import { Badge } from '@cuespark/ui/badge';
	import { Button } from '@cuespark/ui/button';
	import { InputCheckbox } from '@cuespark/ui/input';

	import { getApp } from '#lib/core/registry.js';
	import { useI18n } from '#lib/i18n.js';
	import { cn } from '#lib/utils.js';

	import ActionIdCopy from './action-id-copy.svelte';

	type Definition = { id: string; name: string; isAvailable: boolean };

	type Props = {
		action: ActionType;
		selected?: boolean;
		onSelectedChange?: (selected: boolean, shiftKey: boolean) => void;
		isOverlay?: boolean;
	};

	let { action, selected = false, onSelectedChange, isOverlay = false }: Props = $props();

	let { t } = useI18n();
	let shiftKey = false;

	const isRunning = $derived(action.execution.state.isRunning);
	const isUnavailable = $derived(action.hasUnavailableDefinitions);
	const triggersUnavailable = $derived(
		action.triggers.some((trigger) => !trigger.definition.isAvailable)
	);
	const handlersUnavailable = $derived(
		action.handlers.some((handler) => !handler.definition.isAvailable)
	);
	const queueName = $derived(
		action.queueId != null
			? (getApp().actionQueues.getDefinition(action.queueId)?.name ?? null)
			: null
	);

	function handleClone(event: MouseEvent): void {
		event.stopPropagation();
		action.clone().open();
	}
</script>

{#snippet definitionList({ title, definitions }: { title: string; definitions: Definition[] })}
	<div class="flex flex-col gap-1.5">
		<Eyebrow>{title} · {definitions.length}</Eyebrow>
		<ul class="flex flex-col gap-1">
			{#each definitions as { id, name, isAvailable } (id)}
				<li class="flex items-center gap-2">
					<span
						class={cn(
							'size-1.5 shrink-0 rounded-full',
							isAvailable ? 'bg-dark-400' : 'bg-destructive-400'
						)}
					></span>
					<span class={cn(!isAvailable && 'text-destructive-200')}>{name}</span>
					{#if !isAvailable}
						<Badge size="sm" variant="destructive">{t('Unavailable')}</Badge>
					{/if}
				</li>
			{/each}
		</ul>
	</div>
{/snippet}

<div
	class={cn(
		'group/card flex min-w-0 flex-1 items-center gap-3 transition-colors',
		!isOverlay && !action.enabled && 'opacity-60'
	)}
>
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<div
		class={cn(
			'shrink-0 transition-opacity',
			!selected && 'opacity-0 group-hover/card:opacity-100 focus-within:opacity-100'
		)}
		onclick={(event) => event.stopPropagation()}
		onmousedown={(event) => {
			shiftKey = event.shiftKey;
		}}
	>
		<InputCheckbox
			inline
			aria-label={t('Select {name}', { name: action.name.trim() || t('this action') })}
			bind:checked={() => selected, (value) => onSelectedChange?.(value, shiftKey)}
		/>
	</div>

	<div
		class={cn('flex size-10 shrink-0 items-center justify-center border border-rule', {
			'border-destructive-600 bg-destructive-900 text-destructive-200': isUnavailable,
			'border-success-600 bg-success-800 text-success-200': isRunning && !isUnavailable,
			'bg-dark-700 text-dark-400': !action.enabled && !isUnavailable && !isRunning,
			'bg-dark-700 text-primary': action.enabled && !isUnavailable && !isRunning
		})}
		aria-hidden="true"
	>
		<Icon icon="ri:flashlight-line" class="size-5" />
	</div>

	<button
		type="button"
		class="flex min-w-0 flex-1 cursor-pointer flex-col gap-1 text-left"
		onclick={() => action.open()}
	>
		<span class="flex items-center gap-1.5">
			<span
				class={cn(
					'truncate text-base font-semibold',
					!action.enabled ? 'text-dark-300' : 'text-dark-50'
				)}
			>
				{action.name.trim() || t('Untitled action')}
			</span>
			{#if isRunning}
				<span
					class="size-1.5 shrink-0 animate-pulse rounded-full bg-success-400"
					aria-hidden="true"
				></span>
			{/if}
		</span>
		<span class="flex flex-wrap items-center gap-1.5">
			<Badge
				size="sm"
				variant={triggersUnavailable ? 'destructive' : 'ghost'}
				{@attach tooltip(() =>
					tooltipSnippet(definitionList, {
						title: t('Triggers'),
						definitions: action.triggers.map((trigger) => ({
							id: trigger.id,
							name: trigger.definition.name,
							isAvailable: trigger.definition.isAvailable
						}))
					})
				)}
			>
				<Icon icon="ri:flashlight-line" />
				{t('triggers ({count})', { count: action.triggers.length })}
			</Badge>
			<Badge
				size="sm"
				variant={handlersUnavailable ? 'destructive' : 'ghost'}
				{@attach tooltip(() =>
					tooltipSnippet(definitionList, {
						title: t('Handlers'),
						definitions: action.handlers.map((handler) => ({
							id: handler.id,
							name: handler.definition.name,
							isAvailable: handler.definition.isAvailable
						}))
					})
				)}
			>
				<Icon icon="ri:list-check" />
				{t('handlers ({count})', { count: action.handlers.length })}
			</Badge>
			{#if queueName}
				<Badge
					size="sm"
					variant="secondary"
					{@attach tooltip(() => t('Runs in queue "{name}"', { name: queueName }))}
				>
					<Icon icon="ri:list-ordered" />
					{queueName}
				</Badge>
			{/if}
		</span>
	</button>

	<div class="flex shrink-0 items-center gap-1">
		{#if action.id != null}
			<ActionIdCopy id={action.id} variant="badge" />
			<Button
				variant="outline"
				size="icon"
				icon="ri:stack-line"
				class="opacity-0 transition-opacity group-hover/card:opacity-100 focus-visible:opacity-100"
				aria-label={t('Clone action')}
				onclick={handleClone}
				{@attach tooltip(() => t('Clone action'))}
			/>
		{/if}
		<Icon
			icon="ri:arrow-right-s-line"
			class="size-5 shrink-0 text-dark-500 transition-[color,transform] group-hover/card:translate-x-0.5 group-hover/card:text-dark-300"
			aria-hidden="true"
		/>
	</div>
</div>
