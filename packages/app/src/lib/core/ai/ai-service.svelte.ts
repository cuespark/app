import type { Auth } from '../auth';
import type {
	AiClassifyOptions,
	AiClassifyResult,
	AiExtractOptions,
	AiExtractResult,
	AiGenerateScriptOptions,
	AiGenerateScriptResult,
	AiGenerateTextOptions,
	AiGenerateTextResult,
	AiProvider,
	AiTask,
	AiTranslateOptions,
	AiTranslateResult,
	AiUsage
} from './types';

import { translate } from '#lib/i18n.js';

import { createAiError, isAiError } from './ai-error';
import { CloudAiProvider } from './cloud-ai-provider';

/** Mirrors `CREDIT_COSTS` on the server; only used to skip calls that would fail anyway. */
const CREDIT_COSTS: Record<AiTask, number> = {
	classify: 1,
	extract: 1,
	'generate-text': 2,
	// Charged per 1000 characters on the server; at least one credit must be left.
	translate: 1,
	'generate-script': 10
};

/** Per-origin (plugin) limits, so one plugin can't burn the user's credits in a loop. */
const MAX_CALLS_PER_MINUTE = 60;
const MAX_CONCURRENT_CALLS = 4;

type OriginState = { inFlight: number; startedAt: number[] };

export type AiUsageChangeHandler = (usage: AiUsage | null) => void;

/** Resolves whether a caller (plugin key) may spend AI credits; may ask the user. */
export type AiAccessCheck = (origin: string) => Promise<boolean>;

/**
 * AI tasks (generate text, classify, extract, translate) for the app and plugins.
 * Calls are metered in daily AI credits of the signed-in Cuespark account.
 */
export class AiService {
	#auth: Auth;
	#provider: AiProvider;
	#checkAccess: AiAccessCheck;
	#userId: string | null = null;
	#listeners = new Set<AiUsageChangeHandler>();
	#origins = new Map<string, OriginState>();

	/** Last known usage, or `null` before the first call or after signing out. */
	usage = $state.raw<AiUsage | null>(null);

	constructor(
		auth: Auth,
		checkAccess: AiAccessCheck = async () => true,
		provider: AiProvider = new CloudAiProvider(auth)
	) {
		this.#auth = auth;
		this.#checkAccess = checkAccess;
		this.#provider = provider;

		auth.onChange((user) => {
			const userId = user?.id ?? null;
			if (userId !== this.#userId) {
				this.#userId = userId;
				this.#setUsage(null);
			}
		});
	}

	/** Whether AI calls can succeed: signed in, on a plan that includes AI, and a provider is ready. */
	get available(): boolean {
		return this.#auth.user?.subscription?.aiEnabled === true && this.#provider.isReady();
	}

	generateText(options: AiGenerateTextOptions, origin: string): Promise<AiGenerateTextResult> {
		return this.#run('generate-text', origin, () =>
			this.#provider.generateText({ ...options, origin })
		);
	}

	classify(options: AiClassifyOptions, origin: string): Promise<AiClassifyResult> {
		return this.#run('classify', origin, () => this.#provider.classify({ ...options, origin }));
	}

	extract(options: AiExtractOptions, origin: string): Promise<AiExtractResult> {
		return this.#run('extract', origin, () => this.#provider.extract({ ...options, origin }));
	}

	translate(options: AiTranslateOptions, origin: string): Promise<AiTranslateResult> {
		return this.#run('translate', origin, () =>
			this.#provider.translate({ ...options, origin })
		);
	}

	/** Writes or changes a Run script. App-only for now: not on the plugin API. */
	generateScript(
		options: AiGenerateScriptOptions,
		origin: string
	): Promise<AiGenerateScriptResult> {
		return this.#run('generate-script', origin, () =>
			this.#provider.generateScript({ ...options, origin })
		);
	}

	/** Fetches today's usage. Resolves `null` when AI isn't available to this account. */
	async getUsage(signal?: AbortSignal): Promise<AiUsage | null> {
		if (!this.available) {
			this.#setUsage(null);
			return null;
		}

		const usage = await this.#provider.getUsage(signal);
		this.#setUsage(usage);
		return usage;
	}

	/** Invoked immediately with the last known usage. Returns an unsubscribe function. */
	onUsageChange(handler: AiUsageChangeHandler): () => void {
		this.#listeners.add(handler);
		handler(this.usage);
		return () => {
			this.#listeners.delete(handler);
		};
	}

	async #run<T extends { usage: AiUsage }>(
		task: AiTask,
		origin: string,
		call: () => Promise<T>
	): Promise<T> {
		this.#assertCanCall(task);

		if (!(await this.#checkAccess(origin))) {
			throw createAiError('not-allowed');
		}

		const state = this.#acquire(origin);
		try {
			const result = await call();
			this.#setUsage(result.usage);
			return result;
		} catch (error) {
			if (isAiError(error) && error.code === 'quota-exceeded') {
				void this.getUsage().catch(() => {});
			}
			throw error;
		} finally {
			state.inFlight -= 1;
		}
	}

	#assertCanCall(task: AiTask): void {
		if (!this.#provider.isReady()) {
			throw createAiError('unavailable');
		}
		if (!this.#auth.user) {
			throw createAiError('unauthenticated');
		}
		if (this.#auth.user.subscription == null) {
			throw createAiError('subscription-required');
		}
		if (!this.#auth.user.subscription.aiEnabled) {
			throw createAiError(
				'subscription-required',
				translate('Your Cuespark plan does not include AI.')
			);
		}

		const usage = this.usage;
		if (
			usage &&
			usage.remaining < CREDIT_COSTS[task] &&
			Date.now() < Date.parse(usage.resetsAt)
		) {
			throw createAiError('quota-exceeded');
		}
	}

	#acquire(origin: string): OriginState {
		let state = this.#origins.get(origin);
		if (!state) {
			state = { inFlight: 0, startedAt: [] };
			this.#origins.set(origin, state);
		}

		const now = Date.now();
		state.startedAt = state.startedAt.filter((time) => now - time < 60_000);
		if (
			state.inFlight >= MAX_CONCURRENT_CALLS ||
			state.startedAt.length >= MAX_CALLS_PER_MINUTE
		) {
			throw createAiError('rate-limited');
		}

		state.inFlight += 1;
		state.startedAt.push(now);
		return state;
	}

	#setUsage(usage: AiUsage | null): void {
		this.usage = usage;
		for (const listener of this.#listeners) {
			listener(usage);
		}
	}
}
