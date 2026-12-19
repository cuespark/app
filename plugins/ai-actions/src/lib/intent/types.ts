import type { Action, ActionTrigger, ConditionGroupNode } from '@cuespark/plugin';

/** One piece of text to check against the active intents of a source. */
export type IntentText = {
	text: string;
	/** Who said it, for per-user cooldowns. */
	actorId?: string;
	/** Trigger data; the hub adds `intent` and `confidence` when it fires. */
	data: Record<string, unknown>;
};

/**
 * Where intent text comes from (chat, voice, …). A source either pushes text with
 * `submit`, or gives `subscribe`, which the hub calls while the source has active triggers.
 */
export type IntentSource = {
	key: string;
	/** Context for the AI, for example "A chat message from a viewer". Up to 500 characters. */
	instructions: string;
	/** Toast title when checks pause on an AI error. */
	pausedTitle(): string;
	subscribe?(handler: (item: IntentText) => void): () => void;
	/** Checks that need no AI call, such as role or length filters. */
	passesFilters?(conditions: ConditionGroupNode, item: IntentText): boolean;
	/** Checks per minute before text is skipped; default 20. */
	maxChecksPerMinute?(): number;
	/** Checks running at once before text is skipped; default 2. */
	maxInFlight?: number;
};

/**
 * Public API of the AI plugin (`app.plugins.tryGet('ai-actions').intents`): one classify call
 * per text covers every active intent trigger of that source.
 */
export type IntentHubApi = {
	/** Add a text source. Returns a function that removes it. */
	registerSource(source: IntentSource): () => void;
	/** Start checking text of `sourceKey` against this trigger's `intent` condition. */
	register(sourceKey: string, action: Action, trigger: ActionTrigger): void;
	unregister(trigger: ActionTrigger): void;
	/** Check one text now. Resolves with the names of the actions that fired. */
	submit(sourceKey: string, item: IntentText): Promise<string[]>;
};
