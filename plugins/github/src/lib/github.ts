import type { GitHubOrganization, GitHubRepository, GitHubUser } from './types';
import type { PluginAppApi, PluginStore } from '@cuespark/plugin';

import { GITHUB_CLIENT_ID } from '../config';
import { GitHubApiError, GitHubClient, isOAuthRestrictionError } from './api-client';
import { DeviceFlowError, pollDeviceToken, requestDeviceCode } from './device-flow';

type GitHubStateListener = () => void;

const ACCESS_TOKEN_KEY = 'access_token';
const LOGIN_KEY = 'login';
const AVATAR_URL_KEY = 'avatar_url';

/** `repo` covers private and organization repositories, issues, releases and workflow runs. */
const SCOPES = ['repo', 'read:org'];

const LIST_CACHE_MS = 5 * 60_000;
/** Retry delay when the token couldn't be checked because GitHub was unreachable. */
const VALIDATE_RETRY_MS = 60_000;
const DEVICE_CODE_TOAST_ID = 'github-device-code';

export type GitHubOrganizationAccess = {
	login: string;
	avatarUrl: string;
	/** False when the organization restricts OAuth Apps and hasn't approved Cuespark yet. */
	hasAccess: boolean;
};

export type GitHubPluginApi = {
	readonly isConnected: boolean;
	readonly isAuthenticating: boolean;
	/** Code to enter on github.com while a sign-in is pending. */
	readonly userCode: string | undefined;
	readonly login: string | undefined;
	readonly avatarUrl: string | undefined;
	readonly client: GitHubClient | undefined;
	connect(): Promise<void>;
	cancelConnect(): void;
	disconnect(): Promise<void>;
	/** Repositories the account can see, including organization repositories (cached 5 min). */
	listRepositories(options?: { refresh?: boolean }): Promise<GitHubRepository[]>;
	listOrganizations(options?: { refresh?: boolean }): Promise<GitHubOrganizationAccess[]>;
	/** Forget cached repositories and organizations, for example after an org approved access. */
	refreshLists(): void;
	/** Open the GitHub page where organization access for Cuespark is granted or requested. */
	openOrganizationAccess(): Promise<void>;
	/**
	 * Call any GitHub REST endpoint, for example `request('GET', '/repos/owner/name')`.
	 * Rejects with the GitHub error message on non-2xx responses.
	 */
	request(method: string, path: string, body?: unknown): Promise<unknown>;
	subscribe(listener: GitHubStateListener): () => void;
};

export type GitHubPluginController = GitHubPluginApi & {
	boot(): Promise<void>;
	/** Stop timers and pending sign-in (plugin disabled) without forgetting the token. */
	shutdown(): Promise<void>;
};

export function createGitHubPluginApi(
	app: PluginAppApi,
	store: PluginStore
): GitHubPluginController {
	const listeners = new Set<GitHubStateListener>();
	let isConnected = false;
	let accessToken: string | undefined;
	let login: string | undefined;
	let avatarUrl: string | undefined;
	let userCode: string | undefined;
	let deviceFlowAbort: AbortController | undefined;
	let validateTimer: ReturnType<typeof setTimeout> | undefined;
	let repositoriesCache: { at: number; items: Promise<GitHubRepository[]> } | undefined;
	let organizationsCache: { at: number; items: Promise<GitHubOrganizationAccess[]> } | undefined;

	const client = new GitHubClient(
		app,
		() => accessToken,
		() => {
			void handleRevokedToken();
		}
	);

	function notify(): void {
		for (const listener of listeners) {
			listener();
		}
	}

	function clearValidateTimer(): void {
		if (validateTimer) {
			clearTimeout(validateTimer);
			validateTimer = undefined;
		}
	}

	function clearCaches(): void {
		repositoriesCache = undefined;
		organizationsCache = undefined;
	}

	async function handleRevokedToken(): Promise<void> {
		if (!isConnected) {
			return;
		}

		app.toast.create({
			id: 'github-session-expired',
			title: app.i18n.translate('GitHub access was revoked'),
			description: app.i18n.translate(
				'Reconnect your GitHub account in the GitHub plugin settings.'
			),
			variant: 'warning'
		});
		await disconnect();
	}

	/** Load the account behind the token. A 401 is handled by the client (disconnect). */
	async function validate(): Promise<void> {
		clearValidateTimer();

		try {
			const response = await client.request<GitHubUser>('/user');

			if (response.data) {
				login = response.data.login;
				avatarUrl = response.data.avatar_url;
				await store.set(LOGIN_KEY, login);
				await store.set(AVATAR_URL_KEY, avatarUrl);
				notify();
			}
		} catch (error) {
			if (error instanceof GitHubApiError && error.status === 401) {
				return;
			}

			console.warn('[github] Could not check the GitHub account, retrying', error);
			validateTimer = setTimeout(() => void validate(), VALIDATE_RETRY_MS);
		}
	}

	async function useToken(token: string): Promise<void> {
		accessToken = token;
		isConnected = true;
		clearCaches();
		notify();
		await validate();
		app.actions.reactivateAll();
	}

	function stopDeviceFlow(): void {
		deviceFlowAbort?.abort();
		deviceFlowAbort = undefined;
		userCode = undefined;
		app.toast.dismiss(DEVICE_CODE_TOAST_ID);
	}

	async function disconnect(): Promise<void> {
		stopDeviceFlow();
		clearValidateTimer();
		clearCaches();

		await store.delete(ACCESS_TOKEN_KEY);
		await store.delete(LOGIN_KEY);
		await store.delete(AVATAR_URL_KEY);

		isConnected = false;
		accessToken = undefined;
		login = undefined;
		avatarUrl = undefined;
		notify();
	}

	async function connect(): Promise<void> {
		if (!GITHUB_CLIENT_ID) {
			app.toast.create({
				title: app.i18n.translate('GitHub not configured'),
				description: app.i18n.translate(
					'Set GITHUB_CLIENT_ID in plugins/github/src/config.ts.'
				),
				variant: 'warning'
			});
			return;
		}

		stopDeviceFlow();
		const abort = new AbortController();
		deviceFlowAbort = abort;

		try {
			const code = await requestDeviceCode(app, GITHUB_CLIENT_ID, SCOPES);

			if (abort.signal.aborted) {
				return;
			}

			userCode = code.userCode;
			notify();

			let copied = false;

			try {
				await navigator.clipboard.writeText(code.userCode);
				copied = true;
			} catch {
				// Clipboard access can be denied; the code is still shown in the toast and settings.
			}

			app.toast.create({
				id: DEVICE_CODE_TOAST_ID,
				title: app.i18n.translate('GitHub code: {code}', { code: code.userCode }),
				description: copied
					? app.i18n.translate(
							'The code is copied. Paste it on the GitHub page that opened.'
						)
					: app.i18n.translate('Enter this code on the GitHub page that opened.'),
				duration: 0
			});

			await app.opener.openUrl(code.verificationUri);

			const result = await pollDeviceToken(app, GITHUB_CLIENT_ID, code, abort.signal);

			stopDeviceFlow();
			await store.set(ACCESS_TOKEN_KEY, result.accessToken);
			await useToken(result.accessToken);

			app.toast.create({
				title: app.i18n.translate('GitHub connected'),
				description: login
					? app.i18n.translate('Signed in as {login}.', { login })
					: undefined,
				variant: 'success'
			});
		} catch (error) {
			if (deviceFlowAbort === abort) {
				stopDeviceFlow();
			}

			if (error instanceof DeviceFlowError && error.code === 'cancelled') {
				return;
			}

			console.error('[github] Sign-in failed', error);
			app.toast.create({
				id: 'github-sign-in-failed',
				title: app.i18n.translate('GitHub sign-in failed'),
				description:
					error instanceof DeviceFlowError && error.code === 'expired_token'
						? app.i18n.translate('The code expired. Click Connect to try again.')
						: error instanceof DeviceFlowError && error.code === 'access_denied'
							? app.i18n.translate('The request was declined on GitHub.')
							: error instanceof Error
								? error.message
								: String(error),
				variant: 'error'
			});
		} finally {
			notify();
		}
	}

	function listRepositories(options?: { refresh?: boolean }): Promise<GitHubRepository[]> {
		if (!isConnected) {
			return Promise.resolve([]);
		}

		if (
			!options?.refresh &&
			repositoriesCache &&
			Date.now() - repositoriesCache.at < LIST_CACHE_MS
		) {
			return repositoriesCache.items;
		}

		const items = client
			.paginate<GitHubRepository>('/user/repos', {
				affiliation: 'owner,collaborator,organization_member',
				sort: 'full_name'
			})
			.catch((error: unknown) => {
				repositoriesCache = undefined;
				throw error;
			});

		repositoriesCache = { at: Date.now(), items };

		return items;
	}

	async function checkOrganizationAccess(organization: GitHubOrganization): Promise<boolean> {
		try {
			await client.request(`/orgs/${organization.login}/repos`, { query: { per_page: 1 } });
			return true;
		} catch (error) {
			if (isOAuthRestrictionError(error)) {
				return false;
			}

			throw error;
		}
	}

	function listOrganizations(options?: {
		refresh?: boolean;
	}): Promise<GitHubOrganizationAccess[]> {
		if (!isConnected) {
			return Promise.resolve([]);
		}

		if (
			!options?.refresh &&
			organizationsCache &&
			Date.now() - organizationsCache.at < LIST_CACHE_MS
		) {
			return organizationsCache.items;
		}

		const items = client
			.paginate<GitHubOrganization>('/user/orgs')
			.then((organizations) =>
				Promise.all(
					organizations.map(async (organization) => ({
						login: organization.login,
						avatarUrl: organization.avatar_url,
						hasAccess: await checkOrganizationAccess(organization)
					}))
				)
			)
			.catch((error: unknown) => {
				organizationsCache = undefined;
				throw error;
			});

		organizationsCache = { at: Date.now(), items };

		return items;
	}

	const api: GitHubPluginController = {
		get isConnected() {
			return isConnected;
		},
		get isAuthenticating() {
			return deviceFlowAbort !== undefined;
		},
		get userCode() {
			return userCode;
		},
		get login() {
			return login;
		},
		get avatarUrl() {
			return avatarUrl;
		},
		get client() {
			return isConnected ? client : undefined;
		},
		connect,
		cancelConnect() {
			stopDeviceFlow();
			notify();
		},
		disconnect,
		listRepositories,
		listOrganizations,
		refreshLists() {
			clearCaches();
			notify();
		},
		async openOrganizationAccess() {
			await app.opener.openUrl(
				`https://github.com/settings/connections/applications/${GITHUB_CLIENT_ID}`
			);
		},
		async request(method: string, path: string, body?: unknown) {
			if (!isConnected) {
				throw new Error('GitHub is not connected');
			}

			const response = await client.request<unknown>(path, {
				method: method.toUpperCase(),
				body
			});

			return response.data;
		},
		subscribe(listener) {
			listeners.add(listener);

			return () => {
				listeners.delete(listener);
			};
		},
		async boot() {
			const token = await store.get<string>(ACCESS_TOKEN_KEY);

			if (!token) {
				return;
			}

			login = (await store.get<string>(LOGIN_KEY)) ?? undefined;
			avatarUrl = (await store.get<string>(AVATAR_URL_KEY)) ?? undefined;
			await useToken(token);
		},
		async shutdown() {
			stopDeviceFlow();
			clearValidateTimer();
			isConnected = false;
			notify();
		}
	};

	return api;
}
