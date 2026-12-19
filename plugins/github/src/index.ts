import type { GitHubPluginApi, GitHubPluginController } from './lib/github';
import type { Plugin } from '@cuespark/plugin';

import { configureFieldValueResolver } from './get-field-value';
import { createRerunWorkflowHandler } from './handler/actions/rerun-workflow';
import { createRunWorkflowHandler } from './handler/actions/run-workflow';
import { createAddCommentHandler } from './handler/issue/add-comment';
import { createAddLabelsHandler } from './handler/issue/add-labels';
import { createCloseIssueHandler } from './handler/issue/close-issue';
import { createCreateIssueHandler } from './handler/issue/create-issue';
import { createRemoveLabelHandler } from './handler/issue/remove-label';
import { createReopenIssueHandler } from './handler/issue/reopen-issue';
import { createMergePullRequestHandler } from './handler/pull-request/merge-pull-request';
import { createRequestReviewersHandler } from './handler/pull-request/request-reviewers';
import { createCreateReleaseHandler } from './handler/release/create-release';
import { createGetRepositoryHandler } from './handler/repository/get-repository';
import { createGitHubPluginApi } from './lib/github';
import { configurePoller } from './lib/poller';
import { createWorkflowRunCompletedTrigger } from './trigger/actions/workflow-run';
import { createNewCommitTrigger } from './trigger/code/commit';
import { createIssueClosedTrigger } from './trigger/issue/closed';
import { createNewCommentTrigger } from './trigger/issue/comment';
import { createIssueOpenedTrigger } from './trigger/issue/opened';
import { createPullRequestClosedTrigger } from './trigger/pull-request/closed';
import { createPullRequestMergedTrigger } from './trigger/pull-request/merged';
import { createPullRequestOpenedTrigger } from './trigger/pull-request/opened';
import { createReleasePublishedTrigger } from './trigger/release/published';
import { createNewForkTrigger } from './trigger/repository/fork';
import { createNewStarTrigger } from './trigger/repository/star';

export type {
	GitHubCommentContext,
	GitHubCommitContext,
	GitHubForkContext,
	GitHubBaseContext,
	GitHubIssueContext,
	GitHubPullRequestContext,
	GitHubReleaseContext,
	GitHubStarContext,
	GitHubWorkflowRunContext
} from './contexts';
export type { GitHubOrganizationAccess, GitHubPluginApi } from './lib/github';

const DEFAULT_POLL_INTERVAL_SECONDS = 60;
const MIN_POLL_INTERVAL_SECONDS = 30;
const MAX_POLL_INTERVAL_SECONDS = 300;

const plugin: Plugin = (app) => {
	configureFieldValueResolver(app);
	let githubApi: GitHubPluginController | undefined;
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
			title: app.i18n.translate('GitHub plugin unavailable'),
			description: app.i18n.translate(
				'The GitHub plugin is disabled or could not be started.'
			),
			variant: 'warning'
		});
	};
	const publicApi: GitHubPluginApi = {
		get isConnected() {
			return githubApi?.isConnected ?? false;
		},
		get isAuthenticating() {
			return githubApi?.isAuthenticating ?? false;
		},
		get userCode() {
			return githubApi?.userCode;
		},
		get login() {
			return githubApi?.login;
		},
		get avatarUrl() {
			return githubApi?.avatarUrl;
		},
		get client() {
			return githubApi?.client;
		},
		connect: async () => {
			if (!githubApi) {
				warnUnavailable();
				return;
			}

			await githubApi.connect();
		},
		cancelConnect: () => githubApi?.cancelConnect(),
		disconnect: async () => {
			await githubApi?.disconnect();
		},
		listRepositories: async (options) => (await githubApi?.listRepositories(options)) ?? [],
		listOrganizations: async (options) => (await githubApi?.listOrganizations(options)) ?? [],
		refreshLists: () => githubApi?.refreshLists(),
		openOrganizationAccess: async () => {
			await githubApi?.openOrganizationAccess();
		},
		request: async (method, path, body) => {
			if (!githubApi) {
				throw new Error('The GitHub plugin is disabled');
			}

			return githubApi.request(method, path, body);
		},
		subscribe: (listener) => {
			stateListeners.add(listener);
			return () => {
				stateListeners.delete(listener);
			};
		}
	};

	return {
		name: 'GitHub',
		description:
			'Connect GitHub to react to repository activity and manage issues and releases.',
		icon: 'ri:github-line',
		api: publicApi,
		isConfigured: () => publicApi.isConnected,
		settings: [
			{
				type: 'alert',
				name: 'Connected',
				description: 'Your GitHub account is connected.',
				variant: 'success',
				visible: () => publicApi.isConnected
			},
			{
				type: 'alert',
				name: 'Not connected',
				description: 'Connect your GitHub account to use GitHub triggers and handlers.',
				variant: 'warning',
				visible: () => !publicApi.isConnected && !publicApi.isAuthenticating
			},
			{
				type: 'alert',
				name: 'Waiting for GitHub',
				description:
					'Enter the code below on the GitHub page that opened and approve Cuespark. Grant access to your organizations on that page too.',
				variant: 'default',
				visible: () => publicApi.isAuthenticating
			},
			{
				type: 'table',
				key: 'sign-in-code',
				name: 'Sign-in code',
				visible: () => publicApi.userCode !== undefined,
				columns: [{ key: 'code', header: 'Code', mono: true }],
				actions: [
					{ type: 'copy', key: 'copy-code', columnKey: 'code', ariaLabel: 'Copy code' }
				],
				rows: () => (publicApi.userCode ? [{ code: publicApi.userCode }] : [])
			},
			{
				type: 'table',
				key: 'account',
				name: 'Account',
				visible: () => publicApi.isConnected && publicApi.login !== undefined,
				columns: [{ key: 'login', header: 'Signed in as' }],
				rows: () => (publicApi.login ? [{ login: publicApi.login }] : [])
			},
			{
				type: 'button',
				name: 'Connect your GitHub account',
				variant: 'outline',
				visible: () => !publicApi.isConnected && !publicApi.isAuthenticating,
				onClick: () => publicApi.connect()
			},
			{
				type: 'button',
				name: 'Cancel sign-in',
				variant: 'outline',
				visible: () => publicApi.isAuthenticating,
				onClick: () => publicApi.cancelConnect()
			},
			{
				type: 'section',
				title: 'Organizations',
				description:
					'Organizations that restrict OAuth Apps need an owner to approve Cuespark before their repositories appear. Members can request access; owners can grant it.',
				icon: 'ri:building-line',
				visible: () => publicApi.isConnected,
				fields: [
					{
						type: 'table',
						key: 'organizations',
						name: 'Organizations',
						emptyLabel: 'Your account is not a member of any organization.',
						loadingPlaceholder: 'Loading organizations…',
						columns: [
							{ key: 'organization', header: 'Organization' },
							{ key: 'access', header: 'Access' }
						],
						rows: async () => {
							try {
								const organizations = await publicApi.listOrganizations();

								return organizations.map((organization) => ({
									organization: organization.login,
									access: organization.hasAccess ? 'Granted' : 'Needs approval'
								}));
							} catch (error) {
								console.warn('[github] Could not load organizations', error);
								return [];
							}
						}
					},
					{
						type: 'button',
						name: 'Request or grant organization access',
						variant: 'outline',
						onClick: () => publicApi.openOrganizationAccess()
					},
					{
						type: 'button',
						name: 'Refresh repositories and organizations',
						variant: 'ghost',
						onClick: () => publicApi.refreshLists()
					}
				]
			},
			{
				type: 'slider',
				key: 'poll-interval',
				name: 'Check for changes every',
				min: MIN_POLL_INTERVAL_SECONDS,
				max: MAX_POLL_INTERVAL_SECONDS,
				step: 15,
				unit: 's',
				defaultValue: DEFAULT_POLL_INTERVAL_SECONDS
			},
			{
				type: 'button',
				name: 'Disconnect your GitHub account',
				variant: 'outline',
				visible: () => publicApi.isConnected,
				onClick: () => publicApi.disconnect()
			}
		],
		triggers: [
			{
				name: 'GitHub',
				children: [
					{
						name: 'Code',
						children: [createNewCommitTrigger(app)]
					},
					{
						name: 'Pull Requests',
						children: [
							createPullRequestOpenedTrigger(app),
							createPullRequestClosedTrigger(app),
							createPullRequestMergedTrigger(app)
						]
					},
					{
						name: 'Issues',
						children: [
							createIssueOpenedTrigger(app),
							createIssueClosedTrigger(app),
							createNewCommentTrigger(app)
						]
					},
					{
						name: 'Releases',
						children: [createReleasePublishedTrigger(app)]
					},
					{
						name: 'Actions',
						children: [createWorkflowRunCompletedTrigger(app)]
					},
					{
						name: 'Repository',
						children: [createNewStarTrigger(app), createNewForkTrigger(app)]
					}
				]
			}
		],
		handlers: [
			{
				name: 'GitHub',
				children: [
					{
						name: 'Issues',
						children: [
							createCreateIssueHandler(app),
							createAddCommentHandler(app),
							createCloseIssueHandler(app),
							createReopenIssueHandler(app),
							createAddLabelsHandler(app),
							createRemoveLabelHandler(app)
						]
					},
					{
						name: 'Pull Requests',
						children: [
							createMergePullRequestHandler(app),
							createRequestReviewersHandler(app)
						]
					},
					{
						name: 'Releases',
						children: [createCreateReleaseHandler(app)]
					},
					{
						name: 'Actions',
						children: [createRunWorkflowHandler(app), createRerunWorkflowHandler(app)]
					},
					{
						name: 'Repository',
						children: [createGetRepositoryHandler(app)]
					}
				]
			}
		],
		onEnable: async ({ store, getValue }) => {
			githubApi = createGitHubPluginApi(app, store);
			configurePoller({
				getClient: () => githubApi?.client,
				getIntervalMs: () => {
					const seconds =
						Number(getValue('poll-interval')) || DEFAULT_POLL_INTERVAL_SECONDS;

					return (
						Math.min(
							Math.max(seconds, MIN_POLL_INTERVAL_SECONDS),
							MAX_POLL_INTERVAL_SECONDS
						) * 1000
					);
				}
			});
			unsubscribeController = githubApi.subscribe(notifyState);
			notifyState();
			await githubApi.boot();
		},
		onDisable: async () => {
			const controller = githubApi;
			githubApi = undefined;
			unsubscribeController?.();
			unsubscribeController = undefined;
			notifyState();
			await controller?.shutdown();
		}
	};
};

export default plugin;
