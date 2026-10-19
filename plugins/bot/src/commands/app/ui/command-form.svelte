<script lang="ts">
	import type { Command } from '../lib/command.svelte';
	import type { CommandSource } from '../lib/stored-command';

	import { getGlobalVariables } from '@cuespark/plugin/action';
	import HandlerChainEditor from '@cuespark/plugin/action-ui/handler-chain-editor.svelte';
	import {
		InputCheckbox,
		InputSelect,
		InputText,
		InputTextList,
		InputTextSelect,
		Label
	} from '@cuespark/ui/input';

	import { getCommandBaseVariables } from '../lib/command-context-variables';
	import { getCommandsService } from '../lib/get-commands';

	type Props = {
		command: Command;
	};

	let { command }: Props = $props();

	const app = getCommandsService().requireApp();

	const t = app.i18n.t;

	const roleItems = $derived.by(() => {
		const base = [
			{ value: 'everyone', label: t('Everyone') },
			{ value: 'mod', label: t('Mod') },
			{ value: 'broadcaster', label: t('Broadcaster') },
			{ value: 'vip', label: t('VIP') },
			{ value: 'subscriber', label: t('Subscriber') }
		];
		const customRoles =
			app.plugins.tryGet<{
				roles: { roles: Array<{ id: string; name: string }> };
			}>('bot')?.roles.roles ?? [];

		return [
			...base,
			...customRoles
				.slice()
				.sort((left, right) => left.name.localeCompare(right.name))
				.map((customRole) => ({
					value: `role:${customRole.id}`,
					label: t('Role: {name}', { name: customRole.name })
				}))
		];
	});

	const globalVariables = $derived(getGlobalVariables(app));

	const baseVariables = $derived(getCommandBaseVariables(app, command.commandNames));

	const onNameInput = (event: Event) => {
		command.name = (event.currentTarget as HTMLInputElement).value;
	};

	function cooldownMsToSeconds(ms: number | null): string {
		if (ms == null || ms <= 0) {
			return '';
		}

		return String(ms / 1000);
	}

	function parseCooldownSeconds(value: string): number | null {
		const trimmed = value.trim();

		if (!trimmed) {
			return null;
		}

		const seconds = Number(trimmed);

		if (!Number.isFinite(seconds) || seconds <= 0) {
			return null;
		}

		return Math.round(seconds * 1000);
	}
</script>

<form class="grid gap-6" onsubmit={(event: SubmitEvent) => event.preventDefault()}>
	<InputText
		label={t('Name')}
		required
		value={command.name}
		error={command.formErrors?.name}
		oninput={onNameInput}
	/>

	<InputTextSelect
		label={t('Group')}
		placeholder={t('Select or enter a group')}
		items={() => getCommandsService().getGroupSelectItems()}
		bind:value={command.group}
	/>

	<InputTextList
		label={t('Commands')}
		bind:values={command.commandNames}
		placeholder={t('setalias <target>')}
		addLabel={t('Add command')}
		removeLabel={t('Remove')}
		error={command.formErrors?.commandNames}
	/>

	<p class="text-sm text-dark-300">
		{t('Use <arg> for command arguments. The last argument captures the rest of the message.')}
	</p>

	<section class="grid gap-3">
		<Label>{t('Platforms')}</Label>

		<div class="flex flex-wrap gap-4">
			<InputCheckbox
				inline
				label={t('Twitch')}
				bind:checked={
					() => command.sources.includes('twitch'),
					(checked) => {
						if (checked) {
							command.sources = [
								...new Set<CommandSource>([...command.sources, 'twitch'])
							];
						} else {
							command.sources = command.sources.filter(
								(source) => source !== 'twitch'
							);
						}
					}
				}
			/>

			<InputCheckbox
				inline
				label={t('YouTube')}
				bind:checked={
					() => command.sources.includes('youtube'),
					(checked) => {
						if (checked) {
							command.sources = [
								...new Set<CommandSource>([...command.sources, 'youtube'])
							];
						} else {
							command.sources = command.sources.filter(
								(source) => source !== 'youtube'
							);
						}
					}
				}
			/>
		</div>

		{#if command.formErrors?.sources}
			<p class="text-sm text-destructive-50">{command.formErrors.sources}</p>
		{/if}
	</section>

	<InputSelect
		type="multiple"
		label={t('Allowed roles')}
		items={roleItems}
		bind:value={command.permissions.roles}
	/>

	<section class="grid gap-3">
		<Label>{t('Cooldown')}</Label>
		<div class="grid gap-4 sm:grid-cols-2">
			<InputText
				label={t('Global cooldown (seconds)')}
				type="number"
				min="0"
				value={cooldownMsToSeconds(command.cooldownGlobalMs)}
				error={command.formErrors?.cooldownGlobal}
				oninput={(event) => {
					command.cooldownGlobalMs = parseCooldownSeconds(
						(event.currentTarget as HTMLInputElement).value
					);
				}}
			/>
			<InputText
				label={t('User cooldown (seconds)')}
				type="number"
				min="0"
				value={cooldownMsToSeconds(command.cooldownUserMs)}
				error={command.formErrors?.cooldownUser}
				oninput={(event) => {
					command.cooldownUserMs = parseCooldownSeconds(
						(event.currentTarget as HTMLInputElement).value
					);
				}}
			/>
		</div>
		<p class="text-sm text-dark-300">
			{t(
				'Global cooldown applies between any use of this command. User cooldown applies per viewer. Leave empty for no cooldown.'
			)}
		</p>
	</section>

	<HandlerChainEditor
		host={command}
		definitions={app.actions.getHandlers()}
		formErrors={command.formErrors}
		{baseVariables}
		{globalVariables}
		showVariablePopover
		{app}
		{t}
	/>
</form>
