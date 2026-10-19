<script lang="ts">
	import type { PluginPageFormItem } from '#lib/core/plugins/index.js';
	import type { RegisteredPlugin } from '#lib/core/plugins/registered-plugin.svelte.js';
	import type { SettingsContext, SettingsFieldInstance, SettingsFieldItem } from '#lib/core/settings/index.js';

	import Icon from '@iconify/svelte';

	import SettingsFieldGroup from '#lib/components/core/settings/settings-field-group.svelte';
	import { app } from '#lib/core/index.js';
	import {
		createSettingsFields,
		flattenSettingsFieldItems,
		isPersistedSettingsField,
		withGeneratedSettingsKeys
	} from '#lib/core/settings/settings-field.js';
	import { validateSettingsFields, type SettingsFormErrors } from '#lib/core/settings/validate-settings.js';
	import { useI18n } from '#lib/i18n.js';
	import { Button } from '@cuespark/ui/button';
	import { Heading } from '@cuespark/ui/heading';

	type Props = {
		plugin: RegisteredPlugin;
		scope: string;
		title?: string;
		description?: string;
		fields: PluginPageFormItem[];
		submitLabel?: string;
		successMessage?: string;
	};

	let {
		plugin,
		scope,
		title,
		description,
		fields,
		submitLabel,
		successMessage
	}: Props = $props();
	const { t } = useI18n();

	const fieldItems = $derived(withGeneratedSettingsKeys(fields, scope) as SettingsFieldItem[]);
	let fieldInstances = $state<SettingsFieldInstance[]>([]);
	let formErrors = $state<SettingsFormErrors | null>(null);
	let isLoading = $state(true);
	let isSaving = $state(false);

	// Field values are read reactively through `getValue`; don't rebuild per keystroke.
	const context = $derived.by<SettingsContext>(() => {
		const pluginContext = plugin.createContext(app);

		return {
			app,
			settings: pluginContext.store,
			getValue: (key) => fieldInstances.find((field) => field.key === key)?.value
		};
	});

	let loadGeneration = 0;

	$effect(() => {
		const items = fieldItems;
		const generation = ++loadGeneration;

		void loadFields(items, generation);
	});

	async function loadFields(items: SettingsFieldItem[], generation: number): Promise<void> {
		isLoading = true;
		const stored: SettingsFieldInstance[] = [];
		const pluginContext = plugin.createContext(app);

		for (const definition of flattenSettingsFieldItems(items).filter(isPersistedSettingsField)) {
			const value = await pluginContext.store.get<SettingsFieldInstance['value']>(definition.key);

			if (value !== undefined && value !== null) {
				stored.push({
					id: crypto.randomUUID(),
					key: definition.key,
					value
				});
			}
		}

		// Ignore stale loads: a newer fieldItems change has superseded this one.
		if (generation !== loadGeneration) {
			return;
		}

		fieldInstances = createSettingsFields(items, stored);
		isLoading = false;
	}

	function getField(key: string): SettingsFieldInstance | undefined {
		return fieldInstances.find((field) => field.key === key);
	}

	function getFieldError(fieldId: string): string | undefined {
		return formErrors?.fieldErrors[fieldId];
	}

	async function saveFields(): Promise<void> {
		if (isLoading || isSaving) {
			return;
		}

		formErrors = validateSettingsFields(fieldInstances, fieldItems, context);

		if (formErrors) {
			return;
		}

		isSaving = true;

		try {
			await plugin.saveFieldInstances(app, fieldInstances);

			app.toast.create({
				title: successMessage ?? t('Settings saved'),
				variant: 'success'
			});
		} finally {
			isSaving = false;
		}
	}
</script>

<form class="flex max-w-2xl flex-col gap-5" onsubmit={(event) => { event.preventDefault(); void saveFields(); }}>
	{#if title || description}
		<header class="flex flex-col gap-1">
			{#if title}
				<Heading level="2" subTitle={description}>{title}</Heading>
			{:else if description}
				<p class="text-sm text-dark-100">{description}</p>
			{/if}
		</header>
	{/if}

	{#if isLoading}
		<div class="flex items-center gap-2 text-sm text-dark-300">
			<Icon icon="ri:loader-4-line" class="size-4 animate-spin text-primary" aria-hidden="true" />
			<span>{t('Loading…')}</span>
		</div>
	{:else}
		<SettingsFieldGroup
			{context}
			items={fieldItems}
			getField={getField}
			getFieldError={getFieldError}
		/>
	{/if}

	<div>
		<Button type="submit" isLoading={isSaving} disabled={isLoading}>
			{submitLabel ?? t('Save')}
		</Button>
	</div>
</form>
