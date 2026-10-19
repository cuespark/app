import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';

import type { App } from '../app.svelte';
import type { ActionQueueEvent } from '../action-queue/types';
import type { CorePluginApi } from '#lib/types/core-plugin-api.js';
import { translate } from '#lib/i18n.js';

import { registerBuiltinApiMethods } from './builtin-methods';
import { clientSubscribed } from './events';
import { ApiMethodRouter } from './method-router';
import { loadApiServerSettings, saveApiServerSettings } from './settings-store';
import {
	createDefaultApiServerSettings,
	generateApiServerToken,
	normalizeWebhookPath,
	type ApiClientLifecycleEvent,
	type ApiEventFrame,
	type ApiIncomingRequest,
	type ApiMethodHandler,
	type ApiRequestFrame,
	type ApiResponseFrame,
	type ApiServerSettings,
	type ApiServerStatus,
	type ApiWebhookIncoming,
	type WebhookListener,
	type WebhookRegisterOptions,
	type WebhookResponse
} from './types';

/** Upper bound for listener timeouts; the Rust server gives up at 35 seconds. */
const MAX_WEBHOOK_TIMEOUT_MS = 30_000;

const JSON_HEADERS = { 'content-type': 'application/json' };

type WebhookRegistration = {
	listener: WebhookListener;
	secret?: string;
};

const QUEUE_EVENTS: ActionQueueEvent[] = [
	'paused',
	'resumed',
	'idle',
	'job_enqueued',
	'job_started',
	'job_completed'
];

function emptyStatus(): ApiServerStatus {
	return {
		running: false,
		port: 0,
		bind: '',
		baseUrl: '',
		wsUrl: ''
	};
}

function errorCode(error: unknown): string {
	if (error && typeof error === 'object' && 'code' in error) {
		const code = (error as { code?: unknown }).code;
		if (typeof code === 'string' && code.trim()) {
			return code;
		}
	}

	return 'internal_error';
}

function errorMessage(error: unknown): string {
	if (error instanceof Error && error.message) {
		return error.message;
	}

	return translate('Unknown API server error.');
}

export class ApiServerService {
	settings = $state<ApiServerSettings>(createDefaultApiServerSettings());
	status = $state<ApiServerStatus>(emptyStatus());

	private app: App | null = null;
	private readonly router = new ApiMethodRouter();
	private readonly subscriptions = new Map<string, Set<string>>();
	private unlistenRequest: UnlistenFn | undefined;
	private unlistenClient: UnlistenFn | undefined;
	private unlistenWebhook: UnlistenFn | undefined;
	private readonly webhooks = new Map<string, Set<WebhookRegistration>>();
	private webhookSyncQueued = false;
	private domainUnsubscribers: Array<() => void> = [];
	private hasLoaded = false;
	private builtinsRegistered = false;

	async init(app: App): Promise<void> {
		this.app = app;
		await this.loadSettings();
		this.registerBuiltins();
		await this.ensureListeners();
		this.bindDomainEvents();

		if (this.settings.enabled) {
			await this.start();
		} else {
			this.status = await invoke<ApiServerStatus>('api_server_status').catch(() => emptyStatus());
		}
	}

	private getApp(): App {
		if (!this.app) {
			throw new Error('ApiServerService has not been initialized yet');
		}

		return this.app;
	}

	async loadSettings(): Promise<void> {
		this.settings = await loadApiServerSettings();
		this.hasLoaded = true;
	}

	async saveSettings(next: ApiServerSettings): Promise<void> {
		const normalized: ApiServerSettings = {
			...next,
			token: next.token.trim(),
			port: Math.max(1, Math.floor(next.port))
		};

		if (normalized.enabled && !normalized.token) {
			normalized.token = generateApiServerToken();
		}

		this.settings = normalized;
		await saveApiServerSettings(normalized);

		if (normalized.enabled) {
			await this.restart();
		} else {
			await this.stop();
		}
	}

	async setEnabled(enabled: boolean): Promise<void> {
		await this.saveSettings({ ...this.settings, enabled });
	}

	async regenerateToken(): Promise<string> {
		const token = generateApiServerToken();
		await this.saveSettings({ ...this.settings, token });
		return token;
	}

	registerMethod(name: string, handler: ApiMethodHandler, ownerPluginKey?: string): void {
		this.router.register(name, handler, ownerPluginKey);
	}

	unregisterMethodsByOwner(ownerPluginKey: string): void {
		this.router.unregisterByOwner(ownerPluginKey);
	}

	/**
	 * Listen for HTTP requests on `/webhook/<path>`. Paths are matched case-insensitively and
	 * without leading/trailing slashes. Returns an unsubscribe function.
	 */
	registerWebhook(
		path: string,
		listener: WebhookListener,
		options: WebhookRegisterOptions = {}
	): () => void {
		const key = normalizeWebhookPath(path);
		const registration: WebhookRegistration = {
			listener,
			secret: options.secret?.trim() || undefined
		};
		let registrations = this.webhooks.get(key);
		if (!registrations) {
			registrations = new Set();
			this.webhooks.set(key, registrations);
		}
		registrations.add(registration);
		this.queueWebhookRouteSync();

		return () => {
			registrations.delete(registration);
			if (registrations.size === 0 && this.webhooks.get(key) === registrations) {
				this.webhooks.delete(key);
			}
			this.queueWebhookRouteSync();
		};
	}

	/** Full URL for a webhook path, or `null` while the server is stopped. */
	getWebhookUrl(path: string): string | null {
		if (!this.status.running || !this.status.baseUrl) {
			return null;
		}

		return `${this.status.baseUrl}/webhook/${normalizeWebhookPath(path)}`;
	}

	/** Tells the Rust server which paths and secrets to accept; batched per tick. */
	private queueWebhookRouteSync(): void {
		if (this.webhookSyncQueued) {
			return;
		}
		this.webhookSyncQueued = true;

		queueMicrotask(() => {
			this.webhookSyncQueued = false;
			const routes = [...this.webhooks].flatMap(([path, registrations]) =>
				[...registrations].map((registration) => ({ path, secret: registration.secret ?? null }))
			);

			void invoke('api_server_set_webhooks', { routes }).catch((error) => {
				console.error('Failed to sync webhook routes', error);
			});
		});
	}

	async emit(event: string, payload?: unknown, clientIds?: string[]): Promise<void> {
		const frame: ApiEventFrame = {
			type: 'event',
			event,
			payload: payload ?? {}
		};

		if (clientIds && clientIds.length > 0) {
			await invoke('api_server_send', { clientIds, data: JSON.stringify(frame) });
			return;
		}

		const targets: string[] = [];
		for (const [clientId, patterns] of this.subscriptions) {
			if (clientSubscribed(patterns, event)) {
				targets.push(clientId);
			}
		}

		if (targets.length === 0) {
			return;
		}

		await invoke('api_server_send', { clientIds: targets, data: JSON.stringify(frame) });
	}

	private registerBuiltins(): void {
		if (this.builtinsRegistered) {
			return;
		}

		registerBuiltinApiMethods(this.router, this.getApp(), {
			getSubscriptions: (clientId) => {
				let set = this.subscriptions.get(clientId);
				if (!set) {
					set = new Set();
					this.subscriptions.set(clientId, set);
				}
				return set;
			},
			emitEvent: (event, payload, clientIds) => this.emit(event, payload, clientIds)
		});

		this.builtinsRegistered = true;
	}

	private async ensureListeners(): Promise<void> {
		if (!this.unlistenRequest) {
			this.unlistenRequest = await listen<ApiIncomingRequest>('api-server-request', (event) => {
				void this.handleIncoming(event.payload);
			});
		}

		if (!this.unlistenWebhook) {
			this.unlistenWebhook = await listen<ApiWebhookIncoming>('api-server-webhook', (event) => {
				this.handleWebhook(event.payload);
			});
		}

		if (!this.unlistenClient) {
			this.unlistenClient = await listen<ApiClientLifecycleEvent>(
				'api-server-client',
				(event) => {
					void this.handleClientLifecycle(event.payload);
				}
			);
		}
	}

	private bindDomainEvents(): void {
		for (const unsub of this.domainUnsubscribers) {
			unsub();
		}
		this.domainUnsubscribers = [];

		const app = this.getApp();

		for (const queueEvent of QUEUE_EVENTS) {
			this.domainUnsubscribers.push(
				app.actionQueues.on(queueEvent, (context) => {
					void this.emit(`queues.${queueEvent}`, context);
				})
			);
		}

		const core = app.plugins.tryGet<CorePluginApi>('core');
		if (!core) {
			return;
		}

		this.domainUnsubscribers.push(
			core.collections.subscribe('created', (context) => {
				void this.emit('collections.created', context);
			}),
			core.collections.subscribe('changed', (context) => {
				void this.emit('collections.changed', context);
			}),
			core.collections.subscribe('deleted', (context) => {
				void this.emit('collections.deleted', context);
			})
		);
	}

	private async handleClientLifecycle(payload: ApiClientLifecycleEvent): Promise<void> {
		if (payload.event === 'connected') {
			this.subscriptions.set(payload.clientId, new Set());
			await this.emit(
				'server.clientConnected',
				{ clientId: payload.clientId, timestamp: payload.timestamp },
				undefined
			);
			return;
		}

		if (payload.event === 'disconnected') {
			this.subscriptions.delete(payload.clientId);
			await this.emit(
				'server.clientDisconnected',
				{ clientId: payload.clientId, timestamp: payload.timestamp },
				undefined
			);
		}
	}

	private async handleIncoming(incoming: ApiIncomingRequest): Promise<void> {
		let frame: ApiRequestFrame;

		try {
			frame = JSON.parse(incoming.raw) as ApiRequestFrame;
		} catch {
			await this.sendResponse(incoming.clientId, {
				id: '',
				type: 'response',
				ok: false,
				error: { code: 'invalid_request', message: 'Request must be valid JSON.' }
			});
			return;
		}

		if (frame?.type !== 'request' || typeof frame.id !== 'string' || typeof frame.method !== 'string') {
			await this.sendResponse(incoming.clientId, {
				id: typeof frame?.id === 'string' ? frame.id : '',
				type: 'response',
				ok: false,
				error: {
					code: 'invalid_request',
					message: 'Expected { id, type: "request", method, params? }.'
				}
			});
			return;
		}

		try {
			const result = await this.router.invoke(frame.method, frame.params, {
				clientId: incoming.clientId
			});

			await this.sendResponse(incoming.clientId, {
				id: frame.id,
				type: 'response',
				ok: true,
				result
			});
		} catch (error) {
			await this.sendResponse(incoming.clientId, {
				id: frame.id,
				type: 'response',
				ok: false,
				error: {
					code: errorCode(error),
					message: errorMessage(error)
				}
			});
		}
	}

	/**
	 * Hands the request to every listener on its path. Answers 404 without listeners, 202 when
	 * no listener waits, otherwise the first `respond()` or 504 after the longest listener timeout.
	 */
	private handleWebhook(incoming: ApiWebhookIncoming): void {
		const { requestId, ...request } = incoming;
		const registrations = [...(this.webhooks.get(normalizeWebhookPath(request.path)) ?? [])];

		if (registrations.length === 0) {
			void this.sendWebhookResponse(requestId, {
				status: 404,
				headers: JSON_HEADERS,
				body: JSON.stringify({ error: 'No webhook on this path.' })
			});
			return;
		}

		let answered = false;
		let timer: ReturnType<typeof setTimeout> | undefined;
		const respond = (response: WebhookResponse): void => {
			if (answered) {
				return;
			}
			answered = true;
			clearTimeout(timer);
			void this.sendWebhookResponse(requestId, response);
		};

		let timeoutMs = 0;
		for (const { listener } of registrations) {
			try {
				const result = listener({ ...request, respond });
				if (result) {
					timeoutMs = Math.max(timeoutMs, result.timeoutMs);
				}
			} catch (error) {
				console.error('Webhook listener failed', error);
			}
		}

		if (answered) {
			return;
		}

		if (timeoutMs <= 0) {
			respond({ status: 202, headers: JSON_HEADERS, body: JSON.stringify({ ok: true }) });
			return;
		}

		timer = setTimeout(
			() =>
				respond({
					status: 504,
					headers: JSON_HEADERS,
					body: JSON.stringify({ error: 'The action did not respond in time.' })
				}),
			Math.min(timeoutMs, MAX_WEBHOOK_TIMEOUT_MS)
		);
	}

	private async sendWebhookResponse(requestId: string, response: WebhookResponse): Promise<void> {
		await invoke('api_server_webhook_respond', {
			requestId,
			response: {
				status: response.status ?? 200,
				headers: response.headers ?? {},
				body: response.body ?? ''
			}
		}).catch((error) => {
			console.error('Failed to send webhook response', error);
		});
	}

	private async sendResponse(clientId: string, frame: ApiResponseFrame): Promise<void> {
		if (!this.status.running) {
			return;
		}

		await invoke('api_server_send', {
			clientIds: [clientId],
			data: JSON.stringify(frame)
		}).catch((error) => {
			console.error('Failed to send API response', error);
		});
	}

	async start(): Promise<ApiServerStatus> {
		if (!this.hasLoaded) {
			await this.loadSettings();
		}

		if (!this.settings.token.trim()) {
			this.settings = {
				...this.settings,
				token: generateApiServerToken()
			};
			await saveApiServerSettings(this.settings);
		}

		this.status = await invoke<ApiServerStatus>('api_server_start', {
			options: {
				port: this.settings.port,
				bind: this.settings.bind,
				token: this.settings.token
			}
		});

		return this.status;
	}

	async stop(): Promise<void> {
		await invoke('api_server_stop');
		this.status = emptyStatus();
		this.subscriptions.clear();
	}

	async restart(): Promise<void> {
		// Stop without clearing UI status first — avoids stopped/running flicker on token regen.
		await invoke('api_server_stop').catch(() => undefined);
		this.subscriptions.clear();

		if (this.settings.enabled) {
			await this.start();
			return;
		}

		this.status = emptyStatus();
	}

	get wsUrlWithToken(): string {
		if (!this.status.wsUrl || !this.settings.token) {
			return this.status.wsUrl;
		}

		const separator = this.status.wsUrl.includes('?') ? '&' : '?';
		return `${this.status.wsUrl}${separator}token=${encodeURIComponent(this.settings.token)}`;
	}
}
