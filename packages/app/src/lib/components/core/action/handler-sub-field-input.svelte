<script lang="ts">
	import type { FormEventHandler } from 'svelte/elements';

	import type { PluginAppApi } from '@cuespark/plugin';

	import {
		InputCheckbox,
		InputCode,
		InputColor,
		InputFilePath,
		InputSelect,
		InputSwitch,
		InputTextSelect,
		InputTextVariables
	} from '@cuespark/ui/input';

	import type {
		HandlerFieldScalarValue,
		HandlerFieldVariable,
		HandlerOneOfInnerFieldDefinition
	} from '#lib/core/action/handler/field.js';
	import type { SelectItemsSource } from '#lib/core/action/trigger/condition.js';
	import type { ActionHandler } from '#lib/core/action/action-handler.svelte.js';
	import {
		hasCloudFileAccess,
		isLocalFilePath,
		pickCloudFileUrl,
		toDisplayCloudFileValue,
		toStoredCloudFileValue,
		uploadLocalFileToCloud,
		usesCloudFileStorage
	} from '#lib/components/core/user-files/cloud-file-actions.js';
	import { resolveApp } from './resolve-app';
	import { resolveVariablesForField } from './resolve-field-variables';
	import { resolveTranslate, type TranslateFn } from './resolve-translate';

	type Props = {
		handler: ActionHandler;
		config: HandlerOneOfInnerFieldDefinition;
		value: HandlerFieldScalarValue | undefined;
		error?: string;
		contextVariables?: HandlerFieldVariable[];
		app?: PluginAppApi;
		t?: TranslateFn;
		onValueChange: (value: HandlerFieldScalarValue) => void;
	};

	let {
		handler,
		config,
		value,
		error,
		contextVariables = [],
		app: appProp,
		t: translateProp,
		onValueChange
	}: Props = $props();

	const app = $derived(resolveApp(appProp));
	const t = $derived(resolveTranslate(translateProp));

	const scalarValue = $derived(value);

	const onCodeInput =
		(): FormEventHandler<HTMLTextAreaElement> =>
		(event) => {
			onValueChange(event.currentTarget.value);
		};

	function resolveFieldVariables(
		fieldConfig: Extract<HandlerOneOfInnerFieldDefinition, { type: 'text' | 'json' }>
	): HandlerFieldVariable[] {
		return resolveVariablesForField(fieldConfig.variables, contextVariables);
	}

	function resolveHandlerSelectItems(
		fieldConfig: Extract<HandlerOneOfInnerFieldDefinition, { type: 'combobox' }>
	): SelectItemsSource {
		if (!fieldConfig.items) {
			return [];
		}

		const { items } = fieldConfig;

		if (typeof items !== 'function') {
			return items;
		}

		return () => {
			const context = {
				getFieldValue: (key: string) => handler.getField(key)?.value
			};

			return items(context);
		};
	}

	function getItemsReloadKey(
		fieldConfig: Extract<HandlerOneOfInnerFieldDefinition, { type: 'combobox' }>
	): (() => unknown) | undefined {
		if (!fieldConfig.itemsReloadFromField) {
			return undefined;
		}

		const fieldKey = fieldConfig.itemsReloadFromField;

		return () => handler.getField(fieldKey)?.value;
	}
</script>

<div class="grid min-w-0 gap-1.5">
	{#if config.type === 'text'}
		<InputTextVariables
			label={config.name}
			placeholder={config.placeholder}
			required={config.required}
			variables={resolveFieldVariables(config)}
			bind:value={() => String(scalarValue ?? ''), (next) => onValueChange(next)}
			{error}
		/>
	{:else if config.type === 'checkbox'}
		<InputCheckbox
			label={config.name}
			bind:checked={() => Boolean(scalarValue), (next) => onValueChange(next)}
			{error}
		/>
	{:else if config.type === 'switch'}
		<InputSwitch
			label={config.name}
			bind:checked={() => Boolean(scalarValue), (next) => onValueChange(next)}
			{error}
		/>
	{:else if config.type === 'select'}
		<InputSelect
			type="single"
			label={config.name}
			items={config.items}
			placeholder={config.placeholder}
			loadingPlaceholder={config.loadingPlaceholder}
			searchPlaceholder={t('Search ...')}
			noResultsLabel={t('No matches found')}
			required={config.required}
			bind:value={() => String(scalarValue ?? ''), (next) => onValueChange(next)}
			{error}
		/>
	{:else if config.type === 'combobox'}
		<InputTextSelect
			label={config.name}
			items={resolveHandlerSelectItems(config)}
			placeholder={config.placeholder}
			loadingPlaceholder={config.loadingPlaceholder}
			allowCustomValue={config.allowCustomValue ?? true}
			reloadKey={getItemsReloadKey(config)}
			required={config.required}
			bind:value={() => String(scalarValue ?? ''), (next) => onValueChange(next)}
			{error}
		/>
	{:else if config.type === 'select-file-or-folder'}
		{@const cloudStorage = usesCloudFileStorage(config) && hasCloudFileAccess(app.auth)}
		{@const fileValue = String(scalarValue ?? '')}
		{@const hasLocalPath = cloudStorage && isLocalFilePath(fileValue)}
		{@const displayFileValue = toDisplayCloudFileValue(app, fileValue)}
		<InputFilePath
			label={config.name}
			placeholder={config.placeholder}
			required={config.required}
			mode={config.mode}
			filters={config.filters}
			value={displayFileValue}
			onValueChange={(next) => onValueChange(toStoredCloudFileValue(String(next)))}
			browseLabel={t('Browse')}
			uploadLabel={hasLocalPath ? t('Upload to cloud') : t('Upload')}
			cloudLabel={t('Cloud')}
			emptyFileLabel={t('No file selected')}
			emptyFolderLabel={t('No folder selected')}
			onBrowse={() =>
				app.fs.select({
					type: config.mode,
					filters: config.filters
				})}
			onUpload={
				cloudStorage ? () => uploadLocalFileToCloud(config.filters, fileValue) : undefined
			}
			onCloudBrowse={cloudStorage ? () => pickCloudFileUrl(config.filters) : undefined}
			{error}
		/>
	{:else if config.type === 'code'}
		<InputCode
			label={config.name}
			placeholder={config.placeholder}
			required={config.required}
			language={config.language}
			value={String(scalarValue ?? '')}
			oninput={onCodeInput()}
			{error}
		/>
	{:else if config.type === 'json'}
		<InputCode
			label={config.name}
			placeholder={config.placeholder}
			required={config.required}
			language="json"
			minHeight="8rem"
			value={String(scalarValue ?? '')}
			oninput={onCodeInput()}
			variables={resolveFieldVariables(config)}
			variablesTitle={t('Variables')}
			variablesAriaLabel={t('Insert variable')}
			formatLabel={t('Format')}
			expandLabel={t('Expand')}
			collapseLabel={t('Close')}
			loadingLabel={t('Loading editor...')}
			{error}
		/>
	{:else if config.type === 'color'}
		<InputColor
			label={config.name}
			defaultValue={typeof config.defaultValue === 'string' ? config.defaultValue : '#000000'}
			bind:value={() => String(scalarValue ?? ''), (next) => onValueChange(next)}
			{error}
		/>
	{/if}
	{#if config.description}
		<p class="text-sm text-dark-100">{config.description}</p>
	{/if}
</div>
