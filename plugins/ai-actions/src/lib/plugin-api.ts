import type { PluginAppApi } from '@stream-kit/plugin';

/** Chat message from the Bot plugin's shared Twitch + YouTube stream. */
export type BotChatMessage = {
	source: 'twitch' | 'youtube';
	user: string;
	userId: string;
	message: string;
	role: string;
	channel?: string;
	broadcasterId?: string;
	messageId?: string;
	liveChatId?: string;
	channelId?: string;
};

type BotChatApi = {
	subscribeChatMessages?: (
		filter: (message: BotChatMessage) => boolean,
		handler: (message: BotChatMessage) => void
	) => () => void;
};

/** Subscribe to Twitch and YouTube chat through the Bot plugin, or `null` when it isn't loaded. */
export function tryGetChatSubscriber(
	app: PluginAppApi
): Required<BotChatApi>['subscribeChatMessages'] | null {
	const bot = app.plugins.tryGet<BotChatApi>('bot');
	return bot?.subscribeChatMessages ?? null;
}
