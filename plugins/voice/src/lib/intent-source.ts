import type { VoiceCommandContext } from '../contexts';
import type { IntentChecker } from './command-hub';
import type { Action, ActionTrigger, ConditionGroupNode, PluginAppApi } from '@cuespark/plugin';

import { findConditionValue } from './conditions';
import { currentSettings } from './settings';

/** The parts of the AI plugin's `intents` API that Voice uses (plugins don't import each other). */
type IntentText = { text: string; actorId?: string; data: Record<string, unknown> };
type IntentHubApi = {
	registerSource(source: {
		key: string;
		instructions: string;
		pausedTitle(): string;
		passesFilters?(conditions: ConditionGroupNode, item: IntentText): boolean;
		maxChecksPerMinute?(): number;
		maxInFlight?: number;
	}): () => void;
	register(sourceKey: string, action: Action, trigger: ActionTrigger): void;
	unregister(trigger: ActionTrigger): void;
	submit(sourceKey: string, item: IntentText): Promise<string[]>;
};

const SOURCE_KEY = 'voice';
/** How often to look for the AI plugin while Voice intent triggers wait for it. */
const RETRY_MS = 5_000;

/**
 * Connects Voice intent triggers to the AI plugin's intent checks: Voice turns speech into
 * commands, the AI plugin classifies them (shared credits, pausing and caps).
 */
export class VoiceIntents {
	#app: PluginAppApi;
	#hub: IntentHubApi | null = null;
	#unregisterSource: (() => void) | null = null;
	#triggers = new Map<ActionTrigger, Action>();
	#retryTimer: ReturnType<typeof setInterval> | null = null;
	#warnedMissing = false;

	constructor(app: PluginAppApi) {
		this.#app = app;
	}

	register(action: Action, trigger: ActionTrigger): void {
		this.#triggers.set(trigger, action);
		if (this.#hub) {
			this.#hub.register(SOURCE_KEY, action, trigger);
		} else if (!this.#connect()) {
			this.#waitForAiPlugin();
		}
	}

	unregister(trigger: ActionTrigger): void {
		this.#triggers.delete(trigger);
		this.#hub?.unregister(trigger);
		if (this.#triggers.size === 0) {
			this.#stopRetry();
		}
	}

	/** For the command hub: runs when no Voice command phrase matched. */
	readonly check: IntentChecker = async (command) => {
		if (this.#triggers.size === 0 || !this.#connect()) {
			return [];
		}
		return this.#hub!.submit(SOURCE_KEY, { text: command.text, data: command });
	};

	dispose(): void {
		this.#stopRetry();
		for (const trigger of this.#triggers.keys()) {
			this.#hub?.unregister(trigger);
		}
		this.#triggers.clear();
		this.#unregisterSource?.();
		this.#unregisterSource = null;
		this.#hub = null;
	}

	/** Finds the AI plugin and registers the source and waiting triggers. */
	#connect(): boolean {
		if (this.#hub) {
			return true;
		}

		const hub = this.#app.plugins.tryGet<{ intents?: IntentHubApi }>('ai-actions')?.intents;
		if (!hub) {
			return false;
		}

		this.#hub = hub;
		this.#unregisterSource = hub.registerSource({
			key: SOURCE_KEY,
			instructions:
				'A spoken voice command from a live streamer to their streaming software. Each label describes what the streamer might want to happen.',
			pausedTitle: () => this.#app.i18n.translate('Voice intents paused'),
			// Commands are spoken one at a time; a second check would only race the first.
			maxInFlight: 1,
			maxChecksPerMinute: () => currentSettings(this.#app).maxIntentChecksPerMinute,
			passesFilters: (conditions, item) => {
				const wanted = findConditionValue(conditions, 'source');
				const source = (item.data as Partial<VoiceCommandContext>).source;
				return (
					typeof wanted !== 'string' || !wanted || wanted === 'any' || wanted === source
				);
			}
		});
		for (const [trigger, action] of this.#triggers) {
			hub.register(SOURCE_KEY, action, trigger);
		}
		this.#stopRetry();
		return true;
	}

	#waitForAiPlugin(): void {
		if (!this.#warnedMissing) {
			this.#warnedMissing = true;
			this.#app.toast.create({
				title: this.#app.i18n.translate('Voice intent needs the AI plugin'),
				description: this.#app.i18n.translate(
					'Enable or update the AI plugin. Voice intent triggers start as soon as it is running.'
				),
				variant: 'warning'
			});
		}
		// There is no "plugin loaded" event, so keep looking while triggers are waiting.
		this.#retryTimer ??= setInterval(() => this.#connect(), RETRY_MS);
	}

	#stopRetry(): void {
		if (this.#retryTimer) {
			clearInterval(this.#retryTimer);
			this.#retryTimer = null;
		}
	}
}
