export type {
	CommandLayoutUpdate,
	CommandPermissions,
	CommandRecord,
	CommandSource,
	NewCommandRecord
} from '@cuespark/plugin';

import type { CommandPermissions, CommandSource } from '@cuespark/plugin';

export const DEFAULT_COMMAND_GROUP = 'default';

export const DEFAULT_COMMAND_PERMISSIONS: CommandPermissions = {
	roles: ['everyone']
};

export const DEFAULT_COMMAND_SOURCES: CommandSource[] = ['twitch'];
