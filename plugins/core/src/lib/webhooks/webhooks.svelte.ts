import type {
	PluginAppApi,
	WebhookListenerResult,
	WebhookRequest,
	WebhookResponse
} from '@stream-kit/plugin';

import type { WebhookEventContext } from '../../contexts';
import {
	clampResponseTimeout,
	createWebhookId,
	normalizeWebhookPath,
	type WebhookRecord
} from './types';

/** Not `webhooks`: record change events are matched by collection name across plugins. */
const RECORDS_COLLECTION = 'core-webhooks';

export type WebhookInput = Pick<
	WebhookRecord,
	'name' | 'path' | 'secret' | 'responseMode' | 'responseTimeoutSeconds'
>;

type WebhookSubscriber = (context: WebhookEventContext) => void;

type PendingRequest = {
	respond: (response: WebhookResponse) => void;
};

/**
 * User-defined webhooks. Registers one API server route per webhook, fans incoming requests out
 * to Webhook triggers and keeps waiting requests so Respond to webhook can answer them.
 */
export class Webhooks {
	items: WebhookRecord[] = $state([]);
	private app?: PluginAppApi;
	private unsubscribeRecords?: () => void;
	private unregisterRoutes: Array<() => void> = [];
	private readonly subscribers = new Map<string, Set<WebhookSubscriber>>();
	private readonly pending = new Map<string, PendingRequest[]>();

	bind(app: PluginAppApi): void {
		if (this.app === app) {
			return;
		}

		this.unsubscribeRecords?.();
		this.app = app;
		this.unsubscribeRecords = this.records().onChange(() => {
			void this.load();
		});
	}

	unbind(): void {
		this.unsubscribeRecords?.();
		this.unsubscribeRecords = undefined;
		this.clearRoutes();
		this.app = undefined;
	}

	get isReady(): boolean {
		return this.app != null;
	}

	requireApp(): PluginAppApi {
		if (!this.app) {
			throw new Error('Webhooks service has not been bound to the app');
		}

		return this.app;
	}

	private records() {
		return this.requireApp().records.open<WebhookRecord>(RECORDS_COLLECTION);
	}

	async load(): Promise<void> {
		await this.requireApp().waitForConfigSync();
		this.items = await this.records().list<WebhookRecord>();
		this.registerRoutes();
	}

	find(id: string): WebhookRecord | undefined {
		return this.items.find((webhook) => webhook.id === id);
	}

	isPathTaken(path: string, exceptId?: string): boolean {
		const normalized = normalizeWebhookPath(path);

		return this.items.some((webhook) => webhook.id !== exceptId && webhook.path === normalized);
	}

	/** Creates the webhook when `id` is unknown, otherwise updates it. */
	async save(id: string | undefined, input: WebhookInput): Promise<WebhookRecord> {
		const now = new Date().toISOString();
		const data = {
			name: input.name.trim(),
			path: normalizeWebhookPath(input.path),
			secret: input.secret,
			responseMode: input.responseMode,
			responseTimeoutSeconds: clampResponseTimeout(input.responseTimeoutSeconds),
			updatedAt: now
		};
		const existing = id ? this.find(id) : undefined;

		const saved = existing
			? await this.records().update<WebhookRecord>(existing.id, data)
			: await this.records().create<WebhookRecord>({
					...data,
					id: createWebhookId(),
					createdAt: now
				});

		this.items = existing
			? this.items.map((webhook) => (webhook.id === saved.id ? saved : webhook))
			: [...this.items, saved];
		this.registerRoutes();

		return saved;
	}

	async delete(id: string): Promise<void> {
		await this.records().delete(id);
		this.items = this.items.filter((webhook) => webhook.id !== id);
		this.registerRoutes();
	}

	/** Runs `subscriber` for every request on the webhook. Returns an unsubscribe function. */
	subscribe(webhookId: string, subscriber: WebhookSubscriber): () => void {
		let subscribers = this.subscribers.get(webhookId);
		if (!subscribers) {
			subscribers = new Set();
			this.subscribers.set(webhookId, subscribers);
		}
		subscribers.add(subscriber);

		return () => {
			subscribers.delete(subscriber);
			if (subscribers.size === 0) {
				this.subscribers.delete(webhookId);
			}
		};
	}

	/** Answers the oldest request still waiting on this webhook. Returns false when none waits. */
	respondToOldest(webhookId: string, response: WebhookResponse): boolean {
		const oldest = this.pending.get(webhookId)?.[0];

		if (!oldest) {
			return false;
		}

		oldest.respond(response);
		return true;
	}

	private clearRoutes(): void {
		for (const unregister of this.unregisterRoutes) {
			unregister();
		}
		this.unregisterRoutes = [];
	}

	private registerRoutes(): void {
		const app = this.requireApp();
		this.clearRoutes();

		for (const webhook of this.items) {
			if (!webhook.path) {
				continue;
			}

			const webhookId = webhook.id;
			this.unregisterRoutes.push(
				app.api.registerWebhook(webhook.path, (request) => this.handleRequest(webhookId, request), {
					secret: webhook.secret
				})
			);
		}
	}

	private removePending(webhookId: string, entry: PendingRequest): void {
		const queue = this.pending.get(webhookId);
		if (!queue) {
			return;
		}

		const next = queue.filter((item) => item !== entry);
		if (next.length > 0) {
			this.pending.set(webhookId, next);
		} else {
			this.pending.delete(webhookId);
		}
	}

	private handleRequest(webhookId: string, request: WebhookRequest): WebhookListenerResult {
		const webhook = this.find(webhookId);

		if (!webhook) {
			return;
		}

		const wait = webhook.responseMode === 'wait';
		const timeoutMs = clampResponseTimeout(webhook.responseTimeoutSeconds) * 1_000;
		let answered = false;
		let timer: ReturnType<typeof setTimeout> | undefined;

		const entry: PendingRequest = {
			respond: (response) => {
				if (answered) {
					return;
				}
				answered = true;
				clearTimeout(timer);
				this.removePending(webhookId, entry);
				request.respond(response);
			}
		};

		if (wait) {
			this.pending.set(webhookId, [...(this.pending.get(webhookId) ?? []), entry]);
			// The host answers 504 at the same moment; just forget the request here.
			timer = setTimeout(() => {
				answered = true;
				this.removePending(webhookId, entry);
			}, timeoutMs);
		}

		const context: WebhookEventContext = {
			webhookId,
			webhookName: webhook.name,
			webhookMethod: request.method,
			webhookPath: request.path,
			webhookQuery: request.query,
			webhookHeaders: request.headers,
			webhookBody: request.body,
			webhookRemoteAddress: request.remoteAddr,
			respond: entry.respond
		};

		for (const subscriber of this.subscribers.get(webhookId) ?? []) {
			try {
				subscriber(context);
			} catch (error) {
				console.error('Webhook trigger failed', error);
			}
		}

		return wait ? { timeoutMs } : undefined;
	}
}

export const webhooks = new Webhooks();
