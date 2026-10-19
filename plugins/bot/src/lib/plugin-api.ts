import type { PluginAppApi } from '@stream-kit/plugin';

import type { Commands } from '../commands/app/lib/commands.svelte';
import type { ChatModerationContext } from './moderation-engine';
import type { ModerationRules } from '../moderation/app/lib/moderation-rules.svelte';
import type { Roles } from '../roles/app/lib/roles.svelte';
import type { BotSettings } from '../settings/bot-settings';
import type { Timers } from '../timers/app/lib/timers.svelte';

/** A Twitch or YouTube chat message, as delivered by `subscribeChatMessages`. */
export type BotChatMessage = ChatModerationContext;

export type BotPluginRegistrationApi = {
	commands: Commands;
	timers: Timers;
	moderation: ModerationRules;
	roles: Roles;
	settings: BotSettings;
	/**
	 * Chat messages from every connected platform (Twitch and YouTube) through one shared
	 * subscription. Returns an unsubscribe function.
	 */
	subscribeChatMessages: (
		filter: (message: BotChatMessage) => boolean,
		handler: (message: BotChatMessage) => void
	) => () => void;
};

export function getBotApi(app: PluginAppApi): BotPluginRegistrationApi {
	const api = app.plugins.get<BotPluginRegistrationApi>('bot');

	if (!api?.commands) {
		throw new Error('Bot plugin is not loaded');
	}

	return api;
}
