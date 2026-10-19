import type { PluginAppApi } from '@cuespark/plugin';
import type { HandlerDefinitionProps } from '@cuespark/plugin';

import { resolveBroadcasterId } from '../../lib/handler-helpers';
import { getTwitch } from '../../lib/plugin-api';

export const createRaidCancelHandler = (app: PluginAppApi) =>
	({
		name: 'Cancel Raid',
		execute: (_action, _handler, context, next) => {
			const broadcasterId = resolveBroadcasterId(context, app);

			if (!broadcasterId) {
				return;
			}

			void getTwitch(app).client?.raids.cancelRaid(broadcasterId);
			next();
		}
	}) satisfies HandlerDefinitionProps;
