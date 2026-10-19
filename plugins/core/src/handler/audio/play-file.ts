import type { HandlerDefinitionProps } from '@cuespark/plugin';
import type { PluginAppApi } from '@cuespark/plugin';

import { getFieldValue } from '../../get-field-value';
import { playAudioFile } from '../../lib/audio';
import { resolveVolume, volumeField } from './volume-field';

const AUDIO_FILTERS = [
	{
		name: 'Audio',
		extensions: ['mp3', 'wav', 'ogg', 'flac', 'aac', 'm4a']
	}
];

export const createPlayAudioFileHandler = (app: PluginAppApi) => {
	return {
		name: 'Play audio file',
		// Waits behind other queued sounds, then for playback (capped at ~2 minutes).
		timeout: 5 * 60_000,
		fields: [
			{
				type: 'select-file-or-folder',
				mode: 'file' as const,
				name: 'Audio file',
				filters: AUDIO_FILTERS,
				required: true
			},
			volumeField
		],
		execute: async (_action, handler, _context, next) => {
			const filePath = getFieldValue(handler.fields, 'audio-file');

			if (typeof filePath !== 'string' || !filePath.trim()) {
				return;
			}

			await playAudioFile(app, filePath.trim(), resolveVolume(handler.fields));
			next();
		}
	} satisfies HandlerDefinitionProps;
};
