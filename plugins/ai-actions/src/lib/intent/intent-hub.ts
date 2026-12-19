import type { IntentHubApi, IntentSource, IntentText } from './types';
import type { Action, ActionTrigger, PluginAppApi } from '@cuespark/plugin';

import { aiErrorCode, showAiErrorToast } from '../ai-error-toast';
import { findConditionValue } from '../conditions';

/** One classify call per text covers up to this many distinct intents. */
const MAX_INTENTS = 20;
const DEFAULT_MAX_IN_FLIGHT = 2;
const DEFAULT_CHECKS_PER_MINUTE = 20;
const CLASSIFY_TIMEOUT_MS = 15_000;
const BUSY_PAUSE_MS = 30_000;

type Registration = {
	sourceKey: string;
	action: Action;
	trigger: ActionTrigger;
	lastFired: number;
	actorLastFired: Map<string, number>;
};

type SourceState = {
	source: IntentSource;
	unsubscribe: (() => void) | null;
	recentChecks: number[];
	inFlight: number;
	warnedTooManyIntents: boolean;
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

function normalizeIntent(intent: string): string {
	return intent.toLowerCase().replace(/\s+/g, ' ');
}

function isCoolingDown(registration: Registration, actorId: string | undefined, now: number) {
	const cooldown = readSeconds(findConditionValue(registration.trigger.conditions, 'cooldown'));
	if (cooldown && now - registration.lastFired < cooldown) {
		return true;
	}

	if (actorId === undefined) {
		return false;
	}
	const actorCooldown = readSeconds(
		findConditionValue(registration.trigger.conditions, 'user-cooldown')
	);
	return (
		actorCooldown > 0 && now - (registration.actorLastFired.get(actorId) ?? 0) < actorCooldown
	);
}

/**
 * Checks text from any source (chat, voice, …) against the active intent triggers of that
 * source with one classify call per text. Text is dropped, not queued, when a source's caps
 * are reached, so a busy source can't spend credits faster than its per-minute limit.
 * AI errors pause every source: credits and sign-in are per account.
 */
export function createIntentHub(app: PluginAppApi) {
	const registrations = new Map<ActionTrigger, Registration>();
	const sources = new Map<string, SourceState>();
	let enabled = true;
	let pausedUntil = 0;
	let pausedForAuth = false;

	// Signing in or out is what fixes auth errors.
	app.auth.onChange(() => {
		pausedForAuth = false;
	});

	function hasTriggers(sourceKey: string): boolean {
		for (const registration of registrations.values()) {
			if (registration.sourceKey === sourceKey) {
				return true;
			}
		}
		return false;
	}

	/** Subscribes a source while it has triggers and the plugin is enabled. */
	function syncSubscription(sourceKey: string): void {
		const state = sources.get(sourceKey);
		if (!state?.source.subscribe) {
			return;
		}

		const wanted = enabled && hasTriggers(sourceKey);
		if (wanted && !state.unsubscribe) {
			state.unsubscribe = state.source.subscribe((item) => void check(sourceKey, item));
		} else if (!wanted && state.unsubscribe) {
			state.unsubscribe();
			state.unsubscribe = null;
		}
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
			case 'not-allowed':
				pausedForAuth = true;
				break;
			case 'busy':
			case 'rate-limited':
				pausedUntil = now + BUSY_PAUSE_MS;
				break;
		}
	}

	async function check(sourceKey: string, item: IntentText): Promise<string[]> {
		const state = sources.get(sourceKey);
		const text = item.text.trim();
		const now = Date.now();
		if (!enabled || !state || !text || pausedForAuth || now < pausedUntil) {
			return [];
		}

		// Cheap checks first: no eligible trigger means no AI call.
		const { source } = state;
		const eligible = [...registrations.values()].filter(
			(registration) =>
				registration.sourceKey === sourceKey &&
				readIntent(registration.trigger) !== '' &&
				(source.passesFilters?.(registration.trigger.conditions, item) ?? true) &&
				!isCoolingDown(registration, item.actorId, now)
		);
		if (eligible.length === 0) {
			return [];
		}

		state.recentChecks = state.recentChecks.filter((time) => now - time < 60_000);
		const checksPerMinute = source.maxChecksPerMinute?.() ?? DEFAULT_CHECKS_PER_MINUTE;
		if (
			state.inFlight >= (source.maxInFlight ?? DEFAULT_MAX_IN_FLIGHT) ||
			state.recentChecks.length >= checksPerMinute
		) {
			return [];
		}

		const labelByIntent = new Map<string, string>();
		const labels: { key: string; description: string }[] = [];
		for (const registration of eligible) {
			const intent = readIntent(registration.trigger);
			const normalized = normalizeIntent(intent);
			if (labelByIntent.has(normalized)) {
				continue;
			}
			if (labels.length >= MAX_INTENTS) {
				if (!state.warnedTooManyIntents) {
					state.warnedTooManyIntents = true;
					console.warn(
						`Intents (${sourceKey}): only the first ${MAX_INTENTS} are checked`
					);
				}
				continue;
			}
			const key = `i${labels.length + 1}`;
			labelByIntent.set(normalized, key);
			labels.push({ key, description: intent });
		}

		state.inFlight += 1;
		state.recentChecks.push(now);

		let result: { label: string | null; confidence: number };
		try {
			result = await app.ai.classify({
				text: text.slice(0, 2000),
				labels,
				instructions: source.instructions,
				signal: AbortSignal.timeout(CLASSIFY_TIMEOUT_MS)
			});
		} catch (error) {
			pause(error, Date.now());
			console.error(`Intent check (${sourceKey}) failed`, error);
			showAiErrorToast(app, source.pausedTitle(), error);
			return [];
		} finally {
			state.inFlight -= 1;
		}

		if (!result.label || !enabled) {
			return [];
		}

		const fired: string[] = [];
		const firedAt = Date.now();
		for (const registration of eligible) {
			const intent = readIntent(registration.trigger);
			if (
				labelByIntent.get(normalizeIntent(intent)) !== result.label ||
				result.confidence < readMinConfidence(registration.trigger) ||
				registrations.get(registration.trigger) !== registration ||
				isCoolingDown(registration, item.actorId, firedAt)
			) {
				continue;
			}

			registration.lastFired = firedAt;
			if (item.actorId !== undefined) {
				registration.actorLastFired.set(item.actorId, firedAt);
			}
			registration.action.fire(registration.trigger, {
				...item.data,
				intent,
				confidence: result.confidence
			});
			fired.push(registration.action.name);
		}
		return fired;
	}

	return {
		registerSource(source) {
			sources.get(source.key)?.unsubscribe?.();
			const state: SourceState = {
				source,
				unsubscribe: null,
				recentChecks: [],
				inFlight: 0,
				warnedTooManyIntents: false
			};
			sources.set(source.key, state);
			syncSubscription(source.key);

			return () => {
				if (sources.get(source.key) === state) {
					state.unsubscribe?.();
					sources.delete(source.key);
				}
			};
		},
		register(sourceKey, action, trigger) {
			registrations.set(trigger, {
				sourceKey,
				action,
				trigger,
				lastFired: 0,
				actorLastFired: new Map()
			});
			syncSubscription(sourceKey);
		},
		unregister(trigger) {
			const registration = registrations.get(trigger);
			registrations.delete(trigger);
			if (registration) {
				syncSubscription(registration.sourceKey);
			}
		},
		submit: check,
		/** Stops all checks while the AI plugin is disabled; registrations are kept. */
		suspend(): void {
			enabled = false;
			for (const key of sources.keys()) {
				syncSubscription(key);
			}
		},
		resume(): void {
			enabled = true;
			for (const key of sources.keys()) {
				syncSubscription(key);
			}
		}
	} satisfies IntentHubApi & { suspend(): void; resume(): void };
}

export type IntentHub = ReturnType<typeof createIntentHub>;
