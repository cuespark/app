import type { PluginAppApi } from '@cuespark/plugin';
import type { HandlerDefinitionProps } from '@cuespark/plugin';

import { callObs } from '../../lib/obs-call';

export const createEnableStudioModeHandler = (app: PluginAppApi) =>
	({
		name: 'Enable Studio Mode',
		execute: (_action, _handler, _context, next) => {
			void callObs(
				app,
				'SetStudioModeEnabled',
				{ studioModeEnabled: true },
				{ label: 'Enable Studio Mode' }
			);
			next();
		}
	}) satisfies HandlerDefinitionProps;

export const createDisableStudioModeHandler = (app: PluginAppApi) =>
	({
		name: 'Disable Studio Mode',
		execute: (_action, _handler, _context, next) => {
			void callObs(
				app,
				'SetStudioModeEnabled',
				{ studioModeEnabled: false },
				{ label: 'Disable Studio Mode' }
			);
			next();
		}
	}) satisfies HandlerDefinitionProps;
