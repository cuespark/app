import type { BotChatMessage } from '../../plugin-api';
import type { IntentSource } from '../types';
import type { PluginAppApi } from '@cuespark/plugin';

import { tryGetChatSubscriber } from '../../plugin-api';
import { passesIntentFilters } from '../intent-conditions';

const DEFAULT_CHECKS_PER_MINUTE = 20;
/** How often to look for the Bot plugin while chat intent triggers wait for it. */
const BOT_RETRY_MS = 5_000;

/** Twitch and YouTube chat through the Bot plugin, for "Chat message intent". */
export function createChatIntentSource(app: PluginAppApi, pluginKey: string): IntentSource {
	let warnedMissingBot = false;

	return {
		key: 'chat',
		instructions:
			'A chat message from a viewer of a live stream. Each label describes something a viewer might say or want.',
		pausedTitle: () => app.i18n.translate('Chat message intent paused'),
		maxChecksPerMinute: () => {
			const value = Number(
				app.plugins.getSettingValue(pluginKey, 'max-chat-intent-checks-per-minute')
			);
			return Number.isFinite(value) && value > 0 ? value : DEFAULT_CHECKS_PER_MINUTE;
		},
		passesFilters: (conditions, item) =>
			passesIntentFilters(conditions, item.data as BotChatMessage),
		subscribe(handler) {
			let unsubscribeChat: (() => void) | null = null;
			let retryTimer: ReturnType<typeof setInterval> | null = null;

			const stopRetry = () => {
				if (retryTimer) {
					clearInterval(retryTimer);
					retryTimer = null;
				}
			};

			const bind = () => {
				const subscribe = tryGetChatSubscriber(app);
				if (!subscribe) {
					if (!warnedMissingBot) {
						warnedMissingBot = true;
						app.toast.create({
							title: app.i18n.translate('Chat message intent needs the Bot plugin'),
							description: app.i18n.translate(
								'Enable the Bot plugin and connect Twitch or YouTube. Intent triggers start as soon as the Bot plugin is running.'
							),
							variant: 'warning'
						});
					}
					// There is no "plugin loaded" event, so keep looking while triggers are waiting.
					retryTimer ??= setInterval(bind, BOT_RETRY_MS);
					return;
				}

				stopRetry();
				unsubscribeChat = subscribe(
					// The bot's own replies would otherwise trigger intents again.
					(message) => message.fromBot !== true,
					({ fromBot: _fromBot, ...message }) =>
						handler({ text: message.message, actorId: message.userId, data: message })
				);
			};

			bind();

			return () => {
				stopRetry();
				unsubscribeChat?.();
				unsubscribeChat = null;
			};
		}
	};
}
