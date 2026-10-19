import type { PluginAppApi, PluginStore } from '@cuespark/plugin';
import type { ApiClient } from '@twurple/api';
import type { TokenInfo } from '@twurple/auth';
import type { ChatClient } from '@twurple/chat';
import type { EventSubWsListener } from '@twurple/eventsub-ws';

import { ApiClient as TwurpleApiClient } from '@twurple/api';
import { StaticAuthProvider } from '@twurple/auth';
import { ChatClient as TwurpleChatClient } from '@twurple/chat';
import { EventSubWsListener as TwurpleEventSubWsListener } from '@twurple/eventsub-ws';

import { TWITCH_CLIENT_ID } from '../config';
import {
	createTwitchBotAccountApi,
	type TwitchBotAccountApi,
	type TwitchBotAccountController
} from './bot-account';
import { chunkTwitchChatMessages } from './chat-message';
import { rebindExistingMessageHandlers, resetChatListener, subscribeMessages } from './irc-setup';
import { resetEventSubSubscriptions } from './eventsub-setup';
import { clearBadgeCache, refreshBadgeCache } from './badge-cache';
import { type ImplicitOAuthFlow, startImplicitOAuthFlow } from './oauth-callback';

export type ValidatedTokenInfo = TokenInfo & { userId: string };

type TwitchStateListener = () => void;

const ACCESS_TOKEN_KEY = 'access_token';

export type { TwitchBotAccountApi } from './bot-account';

export type TwitchPluginApi = {
	readonly isConnected: boolean;
	readonly isAuthenticating: boolean;
	readonly accessToken: string | undefined;
	readonly token: ValidatedTokenInfo | undefined;
	readonly userId: string | undefined;
	readonly client: ApiClient | undefined;
	readonly chat: ChatClient | undefined;
	readonly eventSub: EventSubWsListener | undefined;
	readonly botAccount: TwitchBotAccountApi;
	startOAuth(): Promise<void>;
	disconnect(): Promise<void>;
	sendChatMessageAsBot(broadcasterId: string, message: string): Promise<void>;
	subscribe(listener: TwitchStateListener): () => void;
	subscribeChatMessages: (
		filter: (context: import('../contexts').ChatMessageContext) => boolean,
		handler: (context: import('../contexts').ChatMessageContext) => void
	) => () => void;
};

export type TwitchPluginController = TwitchPluginApi & {
	boot(): Promise<void>;
	/** Stop all connections (plugin disabled) without forgetting the stored tokens. */
	shutdown(): Promise<void>;
};

/** Backoff between token validation attempts while Twitch can't be reached. */
const TOKEN_VALIDATION_RETRY_MS = [2_000, 5_000, 15_000, 30_000, 60_000];

export function createTwitchPluginApi(
	app: PluginAppApi,
	store: PluginStore
): TwitchPluginController {
	const listeners = new Set<TwitchStateListener>();
	let botAccountController: TwitchBotAccountController | undefined;
	let isConnected = false;
	/** Bumped by stopClients() so an in-flight connect() stops after its await. */
	let connectGeneration = 0;
	let isAuthenticating = false;
	let oauthFlow: ImplicitOAuthFlow | undefined;
	let accessToken: string | undefined;
	let token: ValidatedTokenInfo | undefined;
	let userId: string | undefined;
	let client: ApiClient | undefined;
	let chat: ChatClient | undefined;
	let eventSub: EventSubWsListener | undefined;
	let authProvider: StaticAuthProvider | undefined;

	const scopes = [
		'user:read:email',
		'user:read:broadcast',
		'user:edit:broadcast',
		'user:read:subscriptions',
		'user:write:chat',
		'user:read:chat',
		'user:manage:blocked_users',
		'user:read:blocked_users',
		'user:manage:whispers',
		'user:read:whispers',
		'channel:manage:broadcast',
		'channel:read:subscriptions',
		'channel:read:redemptions',
		'channel:manage:redemptions',
		'channel:read:polls',
		'channel:manage:polls',
		'channel:read:predictions',
		'channel:manage:predictions',
		'channel:read:goals',
		'channel:read:hype_train',
		'channel:read:ads',
		'channel:read:charity',
		'channel:edit:commercial',
		'channel:read:vips',
		'channel:manage:vips',
		'channel:manage:videos',
		'channel:manage:raids',
		'channel:manage:schedule',
		'channel:read:editors',
		'channel:manage:guest_star',
		'channel:read:guest_star',
		'channel:bot',
		'moderation:read',
		'moderator:read:followers',
		'moderator:read:chatters',
		'moderator:read:blocked_terms',
		'moderator:manage:blocked_terms',
		'moderator:manage:banned_users',
		'moderator:manage:chat_messages',
		'moderator:manage:announcements',
		'moderator:manage:automod',
		'moderator:read:automod_settings',
		'moderator:manage:automod_settings',
		'moderator:read:suspicious_users',
		'moderator:read:shield_mode',
		'moderator:manage:shield_mode',
		'moderator:manage:warnings',
		'moderator:read:warnings',
		'moderator:read:shoutouts',
		'moderator:manage:shoutouts',
		'clips:edit',
		'chat:read',
		'chat:edit'
	];

	function notify(): void {
		for (const listener of listeners) {
			listener();
		}
	}

	async function stopClients(): Promise<void> {
		// Cancels a connect() that is still validating its token.
		connectGeneration += 1;

		try {
			await chat?.quit();
		} catch (error) {
			console.error(error);
		}

		try {
			await eventSub?.stop();
		} catch (error) {
			console.error(error);
		}

		resetEventSubSubscriptions();

		client = undefined;
		chat = undefined;
		eventSub = undefined;
		authProvider = undefined;
		token = undefined;
		userId = undefined;
		clearBadgeCache();
	}

	function attachEventSubConflictRecovery(listener: EventSubWsListener, api: ApiClient): void {
		listener.onSubscriptionCreateFailure((subscription, error) => {
			const message = error instanceof Error ? error.message : String(error);
			const match = /subscription already exists;\s*id=([0-9a-f-]+)/i.exec(message);

			if (!match?.[1]) {
				console.error(`[twitch] Failed to create EventSub subscription ${subscription.id}`, error);
				return;
			}

			const existingId = match[1];
			void api.eventSub
				.deleteSubscription(existingId)
				.then(() => {
					subscription.start();
				})
				.catch((deleteError) => {
					console.error(
						`[twitch] Failed to clear conflicting EventSub subscription ${existingId}`,
						deleteError
					);
				});
		});
	}

	async function clearStaleEventSubSubscriptions(api: ApiClient): Promise<void> {
		try {
			// WebSocket EventSub never resumes remote subscriptions. Leftovers from a previous
			// session (fast restart, crash, or in-flight DELETE) cause Twitch 409 Conflict and
			// block reward / follow / etc. triggers until cleared.
			await Promise.race([
				api.eventSub.deleteAllSubscriptions(),
				new Promise<never>((_, reject) => {
					setTimeout(
						() => reject(new Error('Timed out clearing EventSub subscriptions')),
						15_000
					);
				})
			]);
		} catch (error) {
			console.error('[twitch] Failed to clear stale EventSub subscriptions', error);
		}
	}

	/**
	 * Validates the token before connecting: EventSub triggers need the user id, so
	 * connecting without it left raids/subs/follows silently unsubscribed. Network errors
	 * are retried with backoff; a rejected token stops and asks the user to reconnect.
	 */
	async function validateToken(api: ApiClient, generation: number): Promise<ValidatedTokenInfo | undefined> {
		for (let attempt = 0; generation === connectGeneration; attempt++) {
			try {
				return (await api.getTokenInfo()) as ValidatedTokenInfo;
			} catch (error) {
				if (generation !== connectGeneration) {
					return undefined;
				}

				if (error instanceof Error && error.name === 'InvalidTokenError') {
					app.toast.create({
						title: 'Twitch session expired',
						description: 'Reconnect your Twitch account in the Twitch plugin settings.',
						variant: 'warning'
					});
					return undefined;
				}

				const delayMs = TOKEN_VALIDATION_RETRY_MS[Math.min(attempt, TOKEN_VALIDATION_RETRY_MS.length - 1)];
				console.warn(`[twitch] Could not validate token, retrying in ${delayMs / 1000}s`, error);
				await new Promise((resolve) => setTimeout(resolve, delayMs));
			}
		}

		return undefined;
	}

	async function connect(nextAccessToken: string): Promise<void> {
		await stopClients();
		resetChatListener();
		const generation = connectGeneration;
		accessToken = nextAccessToken;

		authProvider = new StaticAuthProvider(TWITCH_CLIENT_ID, nextAccessToken, scopes);
		client = new TwurpleApiClient({ authProvider });

		const info = await validateToken(client, generation);
		if (!info || generation !== connectGeneration) {
			notify();
			return;
		}

		token = info;
		userId = info.userId ?? undefined;
		isConnected = true;

		chat = new TwurpleChatClient({
			authProvider,
			// Joined on every (re)register: a channel joined once via chat.join() is dropped
			// after an IRC reconnect, silently stopping chat, sub and raid triggers.
			channels: info.userName ? [info.userName] : [],
			requestMembershipEvents: true
		});
		chat.onDisconnect((manually, reason) => {
			if (!manually) {
				console.warn('[twitch] Chat disconnected, reconnecting', reason);
			}
		});
		// TEMPORARY diagnostics.
		const traceChat = (message: string): void =>
			(
				globalThis as { __cuesparkTrace?: (scope: string, message: string) => void }
			).__cuesparkTrace?.('twitch', message);
		chat.onConnect(() => traceChat('chat connected'));
		chat.onAuthenticationSuccess(() => traceChat('chat registered'));
		chat.onJoin((channel, user) => {
			if (user === info.userName?.toLowerCase()) {
				traceChat(`joined #${channel}`);
			}
		});
		chat.onJoinFailure((channel, reason) => {
			console.warn(`[twitch] Failed to join chat channel ${channel}: ${reason}`);
		});
		chat.onAuthenticationFailure((text, retryCount) => {
			console.warn(`[twitch] Chat authentication failed (attempt ${retryCount}): ${text}`);
		});
		const originalSay = chat.say.bind(chat);
		chat.say = async (channel, message) => {
			for (const chunk of chunkTwitchChatMessages(message)) {
				await originalSay(channel, chunk);
			}
		};
		// Twurple's connect() only starts IRC; the configured channel is joined in the
		// background once registered, so a socket that keeps dying (e.g. WS 1006) can't block.
		void chat.connect();

		await clearStaleEventSubSubscriptions(client);

		if (generation !== connectGeneration) {
			return;
		}

		eventSub = new TwurpleEventSubWsListener({ apiClient: client });
		attachEventSubConflictRecovery(eventSub, client);
		eventSub.start();

		void refreshBadgeCache(app).finally(() => {
			rebindExistingMessageHandlers(app);
		});
		app.actions.reactivateAll();
		notify();
	}

	const botAccountApi: TwitchBotAccountApi = {
		get isConnected() {
			return botAccountController?.isConnected ?? false;
		},
		get isAuthenticating() {
			return botAccountController?.isAuthenticating ?? false;
		},
		get userId() {
			return botAccountController?.userId;
		},
		get userName() {
			return botAccountController?.userName;
		},
		startOAuth: async () => {
			await botAccountController?.startOAuth();
		},
		disconnect: async () => {
			await botAccountController?.disconnect();
		},
		subscribe: (listener) => botAccountController?.subscribe(listener) ?? (() => {})
	};

	const api: TwitchPluginController = {
		get isConnected() {
			return isConnected;
		},
		get isAuthenticating() {
			return isAuthenticating;
		},
		get accessToken() {
			return accessToken;
		},
		get token() {
			return token;
		},
		get userId() {
			return userId;
		},
		get client() {
			return client;
		},
		get chat() {
			return chat;
		},
		get eventSub() {
			return eventSub;
		},
		get botAccount() {
			return botAccountApi;
		},
		async sendChatMessageAsBot(broadcasterId, message) {
			if (!botAccountController?.isConnected) {
				app.toast.create({
					title: 'Bot account not connected',
					description: 'Connect a Twitch bot account from Bot → Overview to send as bot.',
					variant: 'warning'
				});
				return;
			}

			await botAccountController.sendChatMessage(broadcasterId, message);
		},
		async startOAuth() {
			if (!TWITCH_CLIENT_ID) {
				app.toast.create({
					title: 'Twitch not configured',
					description: 'Set TWITCH_CLIENT_ID in plugins/twitch/src/config.ts.',
					variant: 'warning'
				});
				return;
			}

			isAuthenticating = true;
			notify();

			oauthFlow?.cancel();

			try {
				oauthFlow = await startImplicitOAuthFlow(app, {
					port: 9001,
					clientId: TWITCH_CLIENT_ID,
					scopes,
					onToken: (accessToken) => {
						void store.set(ACCESS_TOKEN_KEY, accessToken);
						isAuthenticating = false;
						void connect(accessToken);
						notify();
					},
					onError: (description) => {
						isAuthenticating = false;
						app.toast.create({
							title: 'Twitch authorization failed',
							description,
							variant: 'error'
						});
						notify();
					},
					onCancel: () => {
						isAuthenticating = false;
						notify();
					}
				});
			} catch (error) {
				isAuthenticating = false;
				app.toast.create({
					title: 'Twitch authorization failed',
					description: error instanceof Error ? error.message : String(error),
					variant: 'error'
				});
				notify();
			}
		},
		async disconnect() {
			oauthFlow?.cancel();
			oauthFlow = undefined;
			await store.delete(ACCESS_TOKEN_KEY);
			await stopClients();
			isConnected = false;
			isAuthenticating = false;
			accessToken = undefined;
			app.actions.reactivateAll();
			notify();
		},
		subscribe(listener) {
			listeners.add(listener);

			return () => {
				listeners.delete(listener);
			};
		},
		subscribeChatMessages: (filter, handler) => subscribeMessages(app, filter, handler),
		async boot() {
			botAccountController = createTwitchBotAccountApi(app, store, () => userId);

			const storedAccessToken = await store.get<string>(ACCESS_TOKEN_KEY);

			// Never block app boot on Twitch networking. A hung IRC reconnect previously
			// left the loading screen up forever while twurple kept retrying.
			if (storedAccessToken) {
				void connect(storedAccessToken).catch((error) => {
					console.error('[twitch] Failed to connect on boot', error);
				});
			}

			void botAccountController.boot().catch((error) => {
				console.error('[twitch] Failed to boot bot account', error);
			});
		},
		async shutdown() {
			oauthFlow?.cancel();
			oauthFlow = undefined;
			await botAccountController?.shutdown();
			await stopClients();
			isConnected = false;
			isAuthenticating = false;
			accessToken = undefined;
			notify();
		}
	};

	return api;
}
