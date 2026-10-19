<script lang="ts">
	import type { Command } from '../lib/command.svelte';

	import Icon from '@iconify/svelte';

	import { tooltip, tooltipSnippet } from '@cuespark/ui/attachments';
	import { Badge } from '@cuespark/ui/badge';
	import { Eyebrow } from '@cuespark/ui/blueprint';
	import { Button } from '@cuespark/ui/button';
	import { InputCheckbox } from '@cuespark/ui/input';

	import { cn } from '@cuespark/plugin/utils';

	import { Command as CommandModel } from '../lib/command.svelte';
	import { getCommandsService } from '../lib/get-commands';

	import CommandIdCopy from './command-id-copy.svelte';

	type Definition = { id: string; name: string; isAvailable: boolean };

	type Props = {
		command: Command;
		selected?: boolean;
		onSelectedChange?: (selected: boolean, shiftKey: boolean) => void;
		isOverlay?: boolean;
	};

	let { command, selected = false, onSelectedChange, isOverlay = false }: Props = $props();

	const app = getCommandsService().requireApp();
	const t = app.i18n.t;
	let shiftKey = false;

	const isUnavailable = $derived(command.hasUnavailableDefinitions);
	const handlersUnavailable = $derived(
		command.handlers.some((handler) => !handler.definition.isAvailable)
	);

	const roleLabels = $derived(
		command.permissions.roles.map((role) => ({
			id: role,
			label: roleLabel(role)
		}))
	);

	const cooldownLabel = $derived(formatCooldownLabel(command.cooldownGlobalMs, command.cooldownUserMs));
	const cooldownTooltip = $derived(formatCooldownTooltip(command.cooldownGlobalMs, command.cooldownUserMs));

	function formatCooldownSeconds(ms: number): string {
		return `${ms / 1000}s`;
	}

	function formatCooldownLabel(globalMs: number | null, userMs: number | null): string | null {
		const parts: string[] = [];

		if (globalMs != null && globalMs > 0) {
			parts.push(`${formatCooldownSeconds(globalMs)} ${t('global')}`);
		}

		if (userMs != null && userMs > 0) {
			parts.push(`${formatCooldownSeconds(userMs)} ${t('user')}`);
		}

		return parts.length > 0 ? parts.join(' / ') : null;
	}

	function formatCooldownTooltip(globalMs: number | null, userMs: number | null): string | null {
		const parts: string[] = [];

		if (globalMs != null && globalMs > 0) {
			parts.push(
				t('Global cooldown: {seconds}s between any use', {
					seconds: globalMs / 1000
				})
			);
		}

		if (userMs != null && userMs > 0) {
			parts.push(
				t('User cooldown: {seconds}s per viewer', {
					seconds: userMs / 1000
				})
			);
		}

		return parts.length > 0 ? parts.join(' · ') : null;
	}

	function roleLabel(role: string): string {
		switch (role) {
			case 'everyone':
				return t('Everyone');
			case 'mod':
				return t('Mod');
			case 'broadcaster':
				return t('Broadcaster');
			case 'vip':
				return t('VIP');
			case 'subscriber':
				return t('Subscriber');
			default: {
				if (role.startsWith('role:') || role.startsWith('group:')) {
					const roleId = role.startsWith('role:')
						? role.slice('role:'.length)
						: role.slice('group:'.length);
					const customRole = app.plugins.tryGet<{
						roles: { roles: Array<{ id: string; name: string }> };
					}>('bot')?.roles.roles.find((entry) => entry.id === roleId);

					return customRole ? t('Role: {name}', { name: customRole.name }) : t('Role');
				}

				return role;
			}
		}
	}

	function handleClone(event: MouseEvent): void {
		event.stopPropagation();
		CommandModel.createFrom(command).open();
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

{#snippet commandNamesList(names: string[])}
	<ul class="flex flex-col gap-1">
		{#each names as name (name)}
			<li class="font-mono text-sm">!{name}</li>
		{/each}
	</ul>
{/snippet}

<div
	class={cn(
		'group/card flex min-w-0 flex-1 items-center gap-3 transition-colors',
		!isOverlay && {
			'bg-destructive-950/40': isUnavailable,
			'opacity-60': !command.enabled
		}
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
			aria-label={t('Select {name}', {
				name: command.name.trim() || t('this command')
			})}
			bind:checked={() => selected, (value) => onSelectedChange?.(value, shiftKey)}
		/>
	</div>

	<div
		class={cn('flex size-10 shrink-0 items-center justify-center border', {
			'border-destructive-500/40 text-destructive-200': isUnavailable,
			'border-rule text-dark-400': !command.enabled && !isUnavailable,
			'border-rule text-primary': command.enabled && !isUnavailable
		})}
		aria-hidden="true"
	>
		<Icon icon="ri:terminal-box-line" class="size-5" />
	</div>

	<button
		type="button"
		class="flex min-w-0 flex-1 flex-col gap-1 text-left"
		onclick={() => command.open()}
	>
		<span
			class={cn(
				'truncate text-base font-semibold',
				!command.enabled ? 'text-dark-300' : 'text-dark-50'
			)}
		>
			{command.name.trim() || t('Untitled command')}
		</span>
		<span class="flex flex-wrap items-center gap-1.5">
			<Badge
				size="sm"
				variant="ghost"
				{@attach tooltip(() =>
					tooltipSnippet(commandNamesList, command.displayCommandNames)
				)}
			>
				<Icon icon="ri:terminal-box-line" />
				{t('commands ({count})', { count: command.displayCommandNames.length })}
			</Badge>
			<Badge
				size="sm"
				variant={handlersUnavailable ? 'destructive' : 'ghost'}
				{@attach tooltip(() =>
					tooltipSnippet(definitionList, {
						title: t('Handlers'),
						definitions: command.handlers.map((handler) => ({
							id: handler.id,
							name: handler.definition.name,
							isAvailable: handler.definition.isAvailable
						}))
					})
				)}
			>
				<Icon icon="ri:list-check" />
				{t('handlers ({count})', { count: command.handlers.length })}
			</Badge>
			{#each roleLabels as role (role.id)}
				<Badge size="sm" variant="outline">
					<Icon icon="ri:shield-user-line" />
					{role.label}
				</Badge>
			{/each}
			{#if cooldownLabel}
				<Badge
					size="sm"
					variant="secondary"
					{@attach tooltip(() => cooldownTooltip || cooldownLabel)}
				>
					<Icon icon="ri:timer-line" />
					{cooldownLabel}
				</Badge>
			{/if}
			{#each command.sources as source (source)}
				<Badge size="sm" variant="secondary">{source}</Badge>
			{/each}
		</span>
	</button>

	<div class="flex shrink-0 items-center gap-1">
		{#if command.id != null}
			<CommandIdCopy id={command.id} variant="badge" />
			<Button
				variant="outline"
				size="icon"
				icon="ri:stack-line"
				class="opacity-0 transition-opacity group-hover/card:opacity-100 focus-visible:opacity-100"
				aria-label={t('Clone command')}
				onclick={handleClone}
				{@attach tooltip(() => t('Clone command'))}
			/>
		{/if}
		<Icon
			icon="ri:arrow-right-s-line"
			class="size-5 shrink-0 text-dark-500 transition-[color,transform] group-hover/card:translate-x-0.5 group-hover/card:text-dark-300"
			aria-hidden="true"
		/>
	</div>
</div>
