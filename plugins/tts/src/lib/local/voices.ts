import type {
	HandlerFieldDefinition,
	PluginSettingsFieldDefinition,
	SelectItem,
	SettingsContext,
	SettingsVisibilityContext
} from '@cuespark/plugin';

import { createVoiceOneOfField } from '../voice-one-of-field';
import { local } from './service';

export function formatLocalVoiceLabel(voice: {
	id: string;
	name: string;
	language: string;
	quality: string;
}): string {
	return `${voice.name} (${voice.language}, ${voice.quality}) · ${voice.id}`;
}

export async function loadLocalCatalogVoiceItems(): Promise<SelectItem[]> {
	if (local.voices.length === 0) {
		await local.refreshVoices();
	}

	return local.voices.map((voice) => ({
		value: voice.id,
		label: voice.installed
			? `${formatLocalVoiceLabel(voice)} · installed`
			: formatLocalVoiceLabel(voice)
	}));
}

export async function loadLocalVoiceItems(): Promise<SelectItem[]> {
	if (local.voices.length === 0) {
		await local.refreshVoices();
	}

	return local.getInstalledVoices().map((voice) => ({
		value: voice.id,
		label: formatLocalVoiceLabel(voice)
	}));
}

export function localVoiceSelectItems(emptyOption: SelectItem): () => Promise<SelectItem[]> {
	return async () => [emptyOption, ...(await loadLocalVoiceItems())];
}

export function localVoiceSelectField(
	options: { name?: string; emptyLabel?: string; required?: boolean } = {}
): HandlerFieldDefinition {
	return createVoiceOneOfField(
		{
			type: 'select',
			name: options.name ?? 'Voice',
			placeholder: options.emptyLabel ?? 'Use default voice',
			loadingPlaceholder: 'Loading voices…',
			required: options.required,
			items: localVoiceSelectItems({
				value: '',
				label: options.emptyLabel ?? 'Use default voice'
			})
		},
		{ name: options.name, required: options.required }
	);
}

function localVoiceSelectSettingsItems(): (context: SettingsContext) => Promise<SelectItem[]> {
	return async () => loadLocalVoiceItems();
}

export function localVoiceSelectSettingsField(
	options: {
		key?: string;
		name?: string;
		emptyLabel?: string;
		required?: boolean;
		sync?: 'account' | 'device';
		visible?: (context: SettingsVisibilityContext) => boolean;
	} = {}
): PluginSettingsFieldDefinition {
	return {
		...(options.key ? { key: options.key } : {}),
		type: 'combobox',
		name: options.name ?? 'Local TTS default voice',
		placeholder: options.emptyLabel ?? 'Select a default voice',
		loadingPlaceholder: 'Loading voices…',
		required: options.required,
		sync: options.sync,
		visible: options.visible,
		items: localVoiceSelectSettingsItems(),
		itemsReload: () => local.getInstalledVoices().length
	};
}
