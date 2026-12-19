import type { PluginAppApi } from '@cuespark/plugin';

import type { ChatModerationContext } from './moderation-engine';
import { subscribeChatMessages } from './subscribe-chat-messages';

type ChatHandler = (context: ChatModerationContext) => void;

const handlers = new Set<ChatHandler>();
let hubCleanup: (() => void) | undefined;
let hubApp: PluginAppApi | undefined;
let suspended = false;

function ensureHub(app: PluginAppApi): void {
	if (suspended || (hubCleanup && hubApp === app)) {
		return;
	}

	hubCleanup?.();
	hubApp = app;
	hubCleanup = subscribeChatMessages(app, (context) => {
		for (const handler of handlers) {
			handler(context);
		}
	});
}

/**
 * Drops the Twitch/YouTube subscription while the Bot plugin is disabled. Other plugins keep
 * their handlers (the Bot API stays reachable), so `resumeChatMessageHub` resubscribes them.
 */
export function suspendChatMessageHub(): void {
	suspended = true;
	hubCleanup?.();
	hubCleanup = undefined;
	hubApp = undefined;
}

export function resumeChatMessageHub(app: PluginAppApi): void {
	suspended = false;
	if (handlers.size > 0) {
		ensureHub(app);
	}
}

export function subscribeBotChatMessages(app: PluginAppApi, handler: ChatHandler): () => void {
	ensureHub(app);
	handlers.add(handler);

	return () => {
		handlers.delete(handler);

		if (handlers.size === 0) {
			hubCleanup?.();
			hubCleanup = undefined;
			hubApp = undefined;
		}
	};
}
