import type { TwitchPluginApi, TwitchPluginController } from './lib/twitch';
import type { Plugin } from '@cuespark/plugin';

import { createCommercialHandler } from './handler/channel/commercial';
import { createModAddHandler, createModRemoveHandler } from './handler/channel/moderator';
import { createRaidCancelHandler } from './handler/channel/raid-cancel';
import { createRaidStartHandler } from './handler/channel/raid-start';
import { createVipAddHandler, createVipRemoveHandler } from './handler/channel/vip';
import { createAnnouncementHandler } from './handler/chat/announcement';
import { createClearChatHandler } from './handler/chat/clear-chat';
import { createDeleteMessageHandler } from './handler/chat/delete-message';
import { createSendMessageHandler } from './handler/chat/send-message';
import { createChatSettingsHandler } from './handler/chat/settings';
import { createShoutoutHandler } from './handler/chat/shoutout';
import { createWhisperHandler } from './handler/chat/whisper';
import { createClipHandler } from './handler/clips/create';
import { createGetUserHandler } from './handler/users/get-user';
import { createBanHandler } from './handler/moderation/ban';
import { createShieldModeHandler } from './handler/moderation/shield';
import { createUnbanHandler } from './handler/moderation/unban';
import { createWarnHandler } from './handler/moderation/warn';
import { createPointsCancelHandler, createPointsFulfillHandler } from './handler/points/redemption';
import { createPollStartHandler } from './handler/polls/create';
import { createPollEndHandler } from './handler/polls/end';
import { createPredictionCancelHandler } from './handler/predictions/cancel';
import { createPredictionStartHandler } from './handler/predictions/create';
import { createPredictionEndHandler } from './handler/predictions/end';
import { createPredictionLockHandler } from './handler/predictions/lock';
import { subscribeMessages } from './lib/irc-setup';
import { createTwitchPluginApi } from './lib/twitch';
import { configureFieldValueResolver } from './get-field-value';
import { createAdBreakBeginTrigger } from './trigger/ads/ad-break-begin';
import { createFollowTrigger } from './trigger/channel/follow';
import { createChannelUpdateTrigger } from './trigger/channel/update';
import { createCharityDonationTrigger } from './trigger/charity/donate';
import { createCharityCampaignProgressTrigger } from './trigger/charity/progress';
import { createCharityCampaignStartTrigger } from './trigger/charity/start';
import { createCharityCampaignStopTrigger } from './trigger/charity/stop';
import { createCheerTrigger } from './trigger/chat/cheer';
import { createHypeChatTrigger } from './trigger/chat/hype';
import { createChatMessageTrigger } from './trigger/chat/message';
import { createRedemptionTrigger } from './trigger/chat/redemption';
import { createWhisperTrigger } from './trigger/chat/whisper';
import { createUserJoinTrigger } from './trigger/engagement/join';
import { createUserPartTrigger } from './trigger/engagement/part';
import { createGoalBeginTrigger } from './trigger/goals/begin';
import { createGoalEndTrigger } from './trigger/goals/end';
import { createGoalProgressTrigger } from './trigger/goals/progress';
import { createHypeTrainBeginTrigger } from './trigger/hype/begin';
import { createHypeTrainEndTrigger } from './trigger/hype/end';
import { createHypeTrainProgressTrigger } from './trigger/hype/progress';
import { createBanTrigger } from './trigger/moderation/ban';
import { createChannelBanTrigger } from './trigger/moderation/ban-es';
import { createShieldModeBeginTrigger } from './trigger/moderation/shield-begin';
import { createShieldModeEndTrigger } from './trigger/moderation/shield-end';
import { createTimeoutTrigger } from './trigger/moderation/timeout';
import { createChannelUnbanTrigger } from './trigger/moderation/unban-es';
import { createPointsRedeemedTrigger } from './trigger/points/redeemed';
import { createPollBeginTrigger } from './trigger/polls/begin';
import { createPollEndTrigger } from './trigger/polls/end';
import { createPredictionBeginTrigger } from './trigger/predictions/begin';
import { createPredictionEndTrigger } from './trigger/predictions/end';
import { createPredictionLockTrigger } from './trigger/predictions/lock';
import { createIncomingRaidTrigger } from './trigger/raids/incoming';
import { createShoutoutReceivedTrigger } from './trigger/shoutouts/received';
import { createStreamOfflineTrigger } from './trigger/stream/offline';
import { createStreamOnlineTrigger } from './trigger/stream/online';
import { createCommunitySubTrigger } from './trigger/subscriptions/community';
import { createGiftSubTrigger } from './trigger/subscriptions/gift';
import { createResubTrigger } from './trigger/subscriptions/resub';
import { createSubTrigger } from './trigger/subscriptions/sub';

export type { ChatMessageContext, TwitchContext } from './contexts';
export type { TwitchBotAccountApi, TwitchPluginApi } from './lib/twitch';

const plugin: Plugin = (app) => {
	configureFieldValueResolver(app);
	let twitchApi: TwitchPluginController | undefined;
	// Listeners live on the plugin, not the controller, so they survive disable/enable
	// (which creates a new controller) and can subscribe before the plugin is enabled.
	const stateListeners = new Set<() => void>();
	let unsubscribeController: (() => void) | undefined;
	const notifyState = (): void => {
		for (const listener of stateListeners) {
			listener();
		}
	};
	const warnUnavailable = () => {
		app.toast.create({
			title: 'Twitch plugin unavailable',
			description: 'The Twitch plugin is disabled or could not be started.',
			variant: 'warning'
		});
	};
	const publicApi: TwitchPluginApi = {
		get isConnected() {
			return twitchApi?.isConnected ?? false;
		},
		get isAuthenticating() {
			return twitchApi?.isAuthenticating ?? false;
		},
		get accessToken() {
			return twitchApi?.accessToken;
		},
		get token() {
			return twitchApi?.token;
		},
		get userId() {
			return twitchApi?.userId;
		},
		get client() {
			return twitchApi?.client;
		},
		get chat() {
			return twitchApi?.chat;
		},
		get eventSub() {
			return twitchApi?.eventSub;
		},
		get botAccount() {
			return twitchApi?.botAccount ?? {
				isConnected: false,
				isAuthenticating: false,
				userId: undefined,
				userName: undefined,
				startOAuth: async () => {
					warnUnavailable();
				},
				disconnect: async () => {},
				subscribe: () => () => {}
			};
		},
		startOAuth: async () => {
			if (!twitchApi) {
				warnUnavailable();
				return;
			}

			await twitchApi.startOAuth();
		},
		disconnect: async () => {
			if (!twitchApi) {
				return;
			}

			await twitchApi.disconnect();
		},
		sendChatMessageAsBot: async (broadcasterId, message) => {
			if (!twitchApi) {
				return;
			}

			await twitchApi.sendChatMessageAsBot(broadcasterId, message);
		},
		subscribe: (listener) => {
			stateListeners.add(listener);
			return () => {
				stateListeners.delete(listener);
			};
		},
		// Chat handlers are kept at module level and rebound on every (re)connect.
		subscribeChatMessages: (filter, handler) => subscribeMessages(app, filter, handler)
	};

	return {
		name: 'Twitch',
		description: 'Connect and manage the Twitch chat and EventSub integration.',
		icon: 'ri:twitch-line',
		api: publicApi,
		isConfigured: () => publicApi.isConnected,
		settings: [
			{
				type: 'alert',
				name: 'Connected',
				description: 'Your Twitch account is connected.',
				variant: 'success',
				visible: () => publicApi.isConnected
			},
			{
				type: 'alert',
				name: 'Not connected',
				description: 'Connect your Twitch account to use Twitch triggers and handlers.',
				variant: 'warning',
				visible: () => !publicApi.isConnected
			},
			{
				type: 'button',
				name: 'Connect your Twitch account',
				variant: 'outline',
				visible: () => !publicApi.isConnected,
				onClick: () => publicApi.startOAuth()
			},
			{
				type: 'button',
				name: 'Disconnect your Twitch account',
				variant: 'outline',
				visible: () => publicApi.isConnected,
				onClick: () => publicApi.disconnect()
			}
		],
		triggers: [
			{
				name: 'Twitch',
				children: [
					{
						name: 'Chat',
						children: [
							createChatMessageTrigger(app),
							createCheerTrigger(app),
							createWhisperTrigger(app),
							createRedemptionTrigger(app),
							createHypeChatTrigger(app)
						]
					},
					{
						name: 'Subscriptions',
						children: [
							createSubTrigger(app),
							createResubTrigger(app),
							createGiftSubTrigger(app),
							createCommunitySubTrigger(app)
						]
					},
					{
						name: 'Raids',
						children: [createIncomingRaidTrigger(app)]
					},
					{
						name: 'Moderation',
						children: [
							createBanTrigger(app),
							createTimeoutTrigger(app),
							createChannelBanTrigger(app),
							createChannelUnbanTrigger(app),
							createShieldModeBeginTrigger(app),
							createShieldModeEndTrigger(app)
						]
					},
					{
						name: 'Engagement',
						children: [createUserJoinTrigger(app), createUserPartTrigger(app)]
					},
					{
						name: 'Stream',
						children: [createStreamOnlineTrigger(app), createStreamOfflineTrigger(app)]
					},
					{
						name: 'Channel',
						children: [createFollowTrigger(app), createChannelUpdateTrigger(app)]
					},
					{
						name: 'Channel Points',
						children: [createPointsRedeemedTrigger(app)]
					},
					{
						name: 'Hype Train',
						children: [
							createHypeTrainBeginTrigger(app),
							createHypeTrainProgressTrigger(app),
							createHypeTrainEndTrigger(app)
						]
					},
					{
						name: 'Polls',
						children: [createPollBeginTrigger(app), createPollEndTrigger(app)]
					},
					{
						name: 'Predictions',
						children: [
							createPredictionBeginTrigger(app),
							createPredictionLockTrigger(app),
							createPredictionEndTrigger(app)
						]
					},
					{
						name: 'Goals',
						children: [
							createGoalBeginTrigger(app),
							createGoalProgressTrigger(app),
							createGoalEndTrigger(app)
						]
					},
					{
						name: 'Charity',
						children: [
							createCharityCampaignStartTrigger(app),
							createCharityCampaignProgressTrigger(app),
							createCharityCampaignStopTrigger(app),
							createCharityDonationTrigger(app)
						]
					},
					{
						name: 'Ads',
						children: [createAdBreakBeginTrigger(app)]
					},
					{
						name: 'Shoutouts',
						children: [createShoutoutReceivedTrigger(app)]
					}
				]
			}
		],
		handlers: [
			{
				name: 'Twitch',
				children: [
					{
						name: 'Chat',
						children: [
							createSendMessageHandler(app),
							createAnnouncementHandler(app),
							createClearChatHandler(app),
							createDeleteMessageHandler(app),
							createWhisperHandler(app),
							createShoutoutHandler(app),
							createChatSettingsHandler(app)
						]
					},
					{
						name: 'Moderation',
						children: [
							createBanHandler(app),
							createUnbanHandler(app),
							createWarnHandler(app),
							createShieldModeHandler(app)
						]
					},
					{
						name: 'Channel',
						children: [
							createRaidStartHandler(app),
							createRaidCancelHandler(app),
							createCommercialHandler(app),
							createVipAddHandler(app),
							createVipRemoveHandler(app),
							createModAddHandler(app),
							createModRemoveHandler(app)
						]
					},
					{
						name: 'Channel Points',
						children: [createPointsFulfillHandler(app), createPointsCancelHandler(app)]
					},
					{
						name: 'Polls',
						children: [createPollStartHandler(app), createPollEndHandler(app)]
					},
					{
						name: 'Predictions',
						children: [
							createPredictionStartHandler(app),
							createPredictionLockHandler(app),
							createPredictionEndHandler(app),
							createPredictionCancelHandler(app)
						]
					},
					{ name: 'Clips', children: [createClipHandler(app)] },
					{ name: 'Users', children: [createGetUserHandler(app)] }
				]
			}
		],
		onEnable: async ({ store }) => {
			configureFieldValueResolver(app);
			twitchApi = createTwitchPluginApi(app, store);
			unsubscribeController = twitchApi.subscribe(notifyState);
			notifyState();
			await twitchApi.boot();
		},
		onDisable: async () => {
			const controller = twitchApi;
			twitchApi = undefined;
			unsubscribeController?.();
			unsubscribeController = undefined;
			notifyState();
			await controller?.shutdown();
		}
	};
};

export default plugin;
