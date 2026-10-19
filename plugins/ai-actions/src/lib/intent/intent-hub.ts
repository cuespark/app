import type { BotChatMessage } from '../plugin-api';
import type { Action, ActionTrigger, PluginAppApi } from '@stream-kit/plugin';

import { aiErrorCode, showAiErrorToast } from '../ai-error-toast';
import { findConditionValue } from '../conditions';
import { tryGetChatSubscriber } from '../plugin-api';
import { passesIntentFilters } from './intent-conditions';

/** One classify call per chat message covers up to this many distinct intents. */
const MAX_INTENTS = 20;
const MAX_IN_FLIGHT = 2;
const DEFAULT_CHECKS_PER_MINUTE = 20;
const CLASSIFY_TIMEOUT_MS = 15_000;
const BUSY_PAUSE_MS = 30_000;
/** How often to look for the Bot plugin while intent triggers wait for it. */
const BOT_RETRY_MS = 5_000;
const CLASSIFY_INSTRUCTIONS =
	'A chat message from a viewer of a live stream. Each label describes something a viewer might say or want.';

type Registration = {
	action: Action;
	trigger: ActionTrigger;
	lastFired: number;
	userLastFired: Map<string, number>;
};

function readSeconds(value: unknown): number {
	const seconds = Number(typeof value === 'string' ? value.trim() : value);
	return Number.isFinite(seconds) && seconds > 0 ? seconds * 1_000 : 0;
}

function readIntent(trigger: ActionTrigger): string {
	const value = findConditionValue(trigger.conditions, 'intent');
	return typeof value === 'string' ? value.trim().slice(0, 300) : '';
}

function readMinConfidence(trigger: ActionTrigger): number {
	const value = Number(findConditionValue(trigger.conditions, 'min-confidence') ?? 70);
	return Number.isFinite(value) ? value / 100 : 0.7;
}

function isCoolingDown(registration: Registration, userId: string, now: number): boolean {
	const cooldown = readSeconds(findConditionValue(registration.trigger.conditions, 'cooldown'));
	if (cooldown && now - registration.lastFired < cooldown) {
		return true;
	}

	const userCooldown = readSeconds(
		findConditionValue(registration.trigger.conditions, 'user-cooldown')
	);
	return userCooldown > 0 && now - (registration.userLastFired.get(userId) ?? 0) < userCooldown;
}

/**
 * Shares one chat subscription and one classify call per message across every active
 * "Chat message intent" trigger. Messages are dropped (not queued) when the caps are reached,
 * so a busy chat can't spend credits faster than the per-minute limit.
 */
export function createIntentHub(app: PluginAppApi, pluginKey: string) {
	const registrations = new Map<ActionTrigger, Registration>();
	let unsubscribeChat: (() => void) | null = null;
	let unsubscribeAuth: (() => void) | null = null;
	let botRetryTimer: ReturnType<typeof setInterval> | null = null;
	let warnedMissingBot = false;
	let warnedTooManyIntents = false;
	let inFlight = 0;
	let recentChecks: number[] = [];
	let pausedUntil = 0;
	let pausedForAuth = false;

	function checksPerMinute(): number {
		const value = Number(
			app.plugins.getSettingValue(pluginKey, 'max-chat-intent-checks-per-minute')
		);
		return Number.isFinite(value) && value > 0 ? value : DEFAULT_CHECKS_PER_MINUTE;
	}

	function bind(): void {
		if (unsubscribeChat) {
			return;
		}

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
			botRetryTimer ??= setInterval(bind, BOT_RETRY_MS);
			return;
		}

		stopBotRetry();
		unsubscribeChat = subscribe(
			() => true,
			(message) => void onMessage(message)
		);
		// Resume after signing in or out, which is what fixes auth errors.
		unsubscribeAuth = app.auth.onChange(() => {
			pausedForAuth = false;
		});
	}

	function stopBotRetry(): void {
		if (botRetryTimer) {
			clearInterval(botRetryTimer);
			botRetryTimer = null;
		}
	}

	function unbind(): void {
		stopBotRetry();
		unsubscribeChat?.();
		unsubscribeChat = null;
		unsubscribeAuth?.();
		unsubscribeAuth = null;
	}

	function pause(error: unknown, now: number): void {
		switch (aiErrorCode(error)) {
			case 'quota-exceeded': {
				const resetsAt = Date.parse(app.ai.usage?.resetsAt ?? '');
				pausedUntil = Number.isFinite(resetsAt) ? resetsAt : now + 10 * 60_000;
				break;
			}
			case 'unauthenticated':
			case 'subscription-required':
			case 'unavailable':
				pausedForAuth = true;
				break;
			case 'busy':
			case 'rate-limited':
				pausedUntil = now + BUSY_PAUSE_MS;
				break;
		}
	}

	async function onMessage(message: BotChatMessage): Promise<void> {
		const now = Date.now();
		if (pausedForAuth || now < pausedUntil || !message.message.trim()) {
			return;
		}

		// Cheap checks first: no eligible trigger means no AI call.
		const eligible = [...registrations.values()].filter(
			(registration) =>
				readIntent(registration.trigger) !== '' &&
				passesIntentFilters(registration.trigger.conditions, message) &&
				!isCoolingDown(registration, message.userId, now)
		);
		if (eligible.length === 0) {
			return;
		}

		recentChecks = recentChecks.filter((time) => now - time < 60_000);
		if (inFlight >= MAX_IN_FLIGHT || recentChecks.length >= checksPerMinute()) {
			return;
		}

		const labelByIntent = new Map<string, string>();
		const labels: { key: string; description: string }[] = [];
		for (const registration of eligible) {
			const intent = readIntent(registration.trigger);
			const normalized = intent.toLowerCase().replace(/\s+/g, ' ');
			if (labelByIntent.has(normalized)) {
				continue;
			}
			if (labels.length >= MAX_INTENTS) {
				if (!warnedTooManyIntents) {
					warnedTooManyIntents = true;
					console.warn(
						`Chat message intent: only the first ${MAX_INTENTS} intents are checked`
					);
				}
				continue;
			}
			const key = `i${labels.length + 1}`;
			labelByIntent.set(normalized, key);
			labels.push({ key, description: intent });
		}

		inFlight += 1;
		recentChecks.push(now);

		let result: { label: string | null; confidence: number };
		try {
			result = await app.ai.classify({
				text: message.message.slice(0, 2000),
				labels,
				instructions: CLASSIFY_INSTRUCTIONS,
				signal: AbortSignal.timeout(CLASSIFY_TIMEOUT_MS)
			});
		} catch (error) {
			pause(error, Date.now());
			console.error('Chat message intent check failed', error);
			showAiErrorToast(app, app.i18n.translate('Chat message intent paused'), error);
			return;
		} finally {
			inFlight -= 1;
		}

		if (!result.label) {
			return;
		}

		const firedAt = Date.now();
		for (const registration of eligible) {
			const intent = readIntent(registration.trigger);
			const key = labelByIntent.get(intent.toLowerCase().replace(/\s+/g, ' '));
			if (
				key !== result.label ||
				result.confidence < readMinConfidence(registration.trigger) ||
				registrations.get(registration.trigger) !== registration ||
				isCoolingDown(registration, message.userId, firedAt)
			) {
				continue;
			}

			registration.lastFired = firedAt;
			registration.userLastFired.set(message.userId, firedAt);
			registration.action.fire(registration.trigger, {
				...message,
				intent,
				confidence: result.confidence
			});
		}
	}

	return {
		register(action: Action, trigger: ActionTrigger): void {
			registrations.set(trigger, { action, trigger, lastFired: 0, userLastFired: new Map() });
			bind();
		},
		unregister(trigger: ActionTrigger): void {
			registrations.delete(trigger);
			if (registrations.size === 0) {
				unbind();
			}
		}
	};
}

export type IntentHub = ReturnType<typeof createIntentHub>;
