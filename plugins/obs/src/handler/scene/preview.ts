import type { PluginAppApi } from '@cuespark/plugin';
import type { HandlerDefinitionProps } from '@cuespark/plugin';

import { resolveFieldText } from '../../get-field-value';
import { sceneSelectField } from '../../lib/field-builders';
import { callObs } from '../../lib/obs-call';

export const createSetPreviewSceneHandler = (app: PluginAppApi) =>
	({
		name: 'Set Preview Scene',
		fields: [sceneSelectField(app, { name: 'Scene' })],
		execute: (_action, handler, context, next) => {
			const sceneName = resolveFieldText(handler.fields, 'scene', context);

			if (typeof sceneName !== 'string' || !sceneName.trim()) {
				return;
			}

			void callObs(
				app,
				'SetCurrentPreviewScene',
				{ sceneName: sceneName.trim() },
				{ label: 'Set Preview Scene' }
			);
			next();
		}
	}) satisfies HandlerDefinitionProps;
