import type { Captions } from '../../lib/captions';
import type { VoiceEngine } from '../../lib/engine';
import type { HandlerDefinitionProps, PluginAppApi } from '@stream-kit/plugin';

import { PLUGIN_KEY, TRANSLATION_ITEMS } from '../../lib/settings';

function reportError(app: PluginAppApi, title: string, error: unknown): void {
	console.error(title, error);
	app.toast.create({
		title,
		description: error instanceof Error ? error.message : String(error),
		variant: 'error'
	});
}

export const createStartListeningHandler = (app: PluginAppApi, engine: VoiceEngine) =>
	({
		name: 'Start listening',
		timeout: 120_000,
		execute: async (_action, _handler, _context, next) => {
			try {
				await engine.startListening();
			} catch (error) {
				reportError(app, app.i18n.translate('Voice could not start listening'), error);
			}
			next();
		}
	}) satisfies HandlerDefinitionProps;

export const createStopListeningHandler = (app: PluginAppApi, engine: VoiceEngine) =>
	({
		name: 'Stop listening',
		execute: async (_action, _handler, _context, next) => {
			try {
				await engine.stopListening();
			} catch (error) {
				reportError(app, app.i18n.translate('Voice could not stop listening'), error);
			}
			next();
		}
	}) satisfies HandlerDefinitionProps;

export const createSetCaptionsHandler = (app: PluginAppApi, engine: VoiceEngine) =>
	({
		name: 'Turn captions on or off',
		fields: [
			{
				type: 'select',
				name: 'Captions',
				items: [
					{ value: 'on', label: 'On' },
					{ value: 'off', label: 'Off' },
					{ value: 'toggle', label: 'Toggle' }
				],
				defaultValue: 'toggle'
			}
		],
		execute: async (_action, handler, _context, next) => {
			const value =
				handler.fields.find((field) => field.key === 'captions')?.value ?? 'toggle';
			const enabled = value === 'toggle' ? !engine.captionsEnabled() : value === 'on';
			try {
				await engine.setCaptions(enabled);
			} catch (error) {
				reportError(app, app.i18n.translate('Voice could not change captions'), error);
			}
			next();
		}
	}) satisfies HandlerDefinitionProps;

/** For Stream Deck: Key Down → Start push-to-talk, Key Up → Stop push-to-talk. */
export const createStartPushToTalkHandler = (engine: VoiceEngine) =>
	({
		name: 'Start push-to-talk',
		execute: (_action, _handler, _context, next) => {
			void engine.beginPushToTalk();
			next();
		}
	}) satisfies HandlerDefinitionProps;

export const createStopPushToTalkHandler = (engine: VoiceEngine) =>
	({
		name: 'Stop push-to-talk',
		execute: (_action, _handler, _context, next) => {
			void engine.endPushToTalk();
			next();
		}
	}) satisfies HandlerDefinitionProps;

export const createClearCaptionsHandler = (captions: Captions) =>
	({
		name: 'Clear captions',
		execute: (_action, _handler, _context, next) => {
			captions.clear();
			next();
		}
	}) satisfies HandlerDefinitionProps;

export const createSetCaptionTranslationHandler = (app: PluginAppApi) =>
	({
		name: 'Set caption translation',
		fields: [
			{
				type: 'select',
				name: 'Translate to',
				items: TRANSLATION_ITEMS,
				defaultValue: ''
			}
		],
		execute: async (_action, handler, _context, next) => {
			const value = handler.fields.find((field) => field.key === 'translate-to')?.value;
			try {
				await app.plugins.setSettingValue(
					PLUGIN_KEY,
					'translation-language',
					typeof value === 'string' ? value : ''
				);
			} catch (error) {
				reportError(
					app,
					app.i18n.translate('Voice could not change the caption translation'),
					error
				);
			}
			next();
		}
	}) satisfies HandlerDefinitionProps;
