import type {
	GitHubCommentContext,
	GitHubCommitContext,
	GitHubForkContext,
	GitHubIssueContext,
	GitHubPullRequestContext,
	GitHubReleaseContext,
	GitHubStarContext,
	GitHubWorkflowRunContext
} from '../contexts';
import type { GitHubClient, GitHubResponse } from './api-client';
import type {
	GitHubCommit,
	GitHubIssue,
	GitHubIssueComment,
	GitHubPullRequest,
	GitHubRelease,
	GitHubRepository,
	GitHubStargazer,
	GitHubUser,
	GitHubWorkflowRun
} from './types';

import { subscribe } from './event-hub';

export const GITHUB_EVENTS = {
	NEW_COMMIT: 'new-commit',
	PULL_REQUEST_OPENED: 'pull-request-opened',
	PULL_REQUEST_CLOSED: 'pull-request-closed',
	PULL_REQUEST_MERGED: 'pull-request-merged',
	ISSUE_OPENED: 'issue-opened',
	ISSUE_CLOSED: 'issue-closed',
	COMMENT_CREATED: 'comment-created',
	RELEASE_PUBLISHED: 'release-published',
	WORKFLOW_RUN_COMPLETED: 'workflow-run-completed',
	NEW_STAR: 'new-star',
	NEW_FORK: 'new-fork'
} as const;

export type GitHubEventName = (typeof GITHUB_EVENTS)[keyof typeof GITHUB_EVENTS];

type Resource =
	'commits' | 'pulls' | 'issues' | 'comments' | 'releases' | 'runs' | 'stars' | 'forks';

const EVENT_RESOURCES: Record<GitHubEventName, Resource> = {
	'new-commit': 'commits',
	'pull-request-opened': 'pulls',
	'pull-request-closed': 'pulls',
	'pull-request-merged': 'pulls',
	'issue-opened': 'issues',
	'issue-closed': 'issues',
	'comment-created': 'comments',
	'release-published': 'releases',
	'workflow-run-completed': 'runs',
	'new-star': 'stars',
	'new-fork': 'forks'
};

type EmittedEvent = { event: GitHubEventName; context: unknown };

type PollResult = { events: EmittedEvent[]; pollInterval?: number };

/** Polls one resource of one repository. The first poll records a baseline and emits nothing. */
type Watcher = { poll(client: GitHubClient): Promise<PollResult> };

export type PollerRuntime = {
	getClient(): GitHubClient | undefined;
	getIntervalMs(): number;
};

let runtime: PollerRuntime = {
	getClient: () => undefined,
	getIntervalMs: () => 60_000
};

export function configurePoller(next: PollerRuntime): void {
	runtime = next;
}

/** Bounded memory of ids or states per item; old entries drop out first. */
const MAX_TRACKED_ITEMS = 500;

function remember<K, V>(map: Map<K, V>, key: K, value: V): void {
	map.delete(key);
	map.set(key, value);

	if (map.size > MAX_TRACKED_ITEMS) {
		map.delete(map.keys().next().value as K);
	}
}

function serverTime(response: GitHubResponse<unknown>): number {
	const parsed = Date.parse(response.headers.date ?? '');

	return Number.isFinite(parsed) ? parsed : Date.now();
}

function repositoryContext(repository: string, user: GitHubUser | null | undefined) {
	return {
		repository,
		repositoryUrl: `https://github.com/${repository}`,
		user: user?.login ?? '',
		userAvatarUrl: user?.avatar_url ?? ''
	};
}

function labelNames(labels: (string | { name: string })[]): string {
	return labels.map((label) => (typeof label === 'string' ? label : label.name)).join(', ');
}

/** Wraps a list endpoint with ETag handling; `onItems` sees the list only when it changed. */
function createListWatcher<T>(
	path: string,
	query: Record<string, string | number>,
	onItems: (items: T[], response: GitHubResponse<T[]>, isBaseline: boolean) => EmittedEvent[],
	accept?: string
): Watcher {
	let etag: string | undefined;
	let isBaseline = true;

	return {
		async poll(client) {
			const response = await client.request<T[]>(path, { query, etag, accept });

			if (response.notModified) {
				return { events: [], pollInterval: response.pollInterval };
			}

			etag = response.etag;
			const events = onItems(response.data ?? [], response, isBaseline);
			isBaseline = false;

			return { events, pollInterval: response.pollInterval };
		}
	};
}

/** Emits `onNew` for ids not seen before, oldest first. */
function createSeenIdsWatcher<T>(
	path: string,
	query: Record<string, string | number>,
	getId: (item: T) => string | number,
	onNew: (item: T) => EmittedEvent | undefined
): Watcher {
	const seen = new Map<string | number, true>();

	return createListWatcher<T>(path, query, (items, _response, isBaseline) => {
		const events: EmittedEvent[] = [];

		for (const item of [...items].reverse()) {
			const id = getId(item);

			if (seen.has(id)) {
				continue;
			}

			remember(seen, id, true);

			if (!isBaseline) {
				const event = onNew(item);

				if (event) {
					events.push(event);
				}
			}
		}

		return events;
	});
}

type ItemStatus = 'open' | 'closed' | 'merged';

/**
 * Detects opened and closed transitions on issues or pull requests from snapshots.
 * Items that weren't in an earlier snapshot fall back to their timestamps.
 */
function createStatusTracker() {
	const statuses = new Map<number, ItemStatus>();
	let baselineAt = 0;
	let lastPollAt = 0;

	return (
		items: { number: number; status: ItemStatus; createdAt: string; closedAt: string | null }[],
		pollAt: number,
		isBaseline: boolean
	) => {
		const changes: { number: number; opened: boolean; closed: boolean }[] = [];

		if (isBaseline) {
			baselineAt = pollAt;
		}

		for (const item of [...items].reverse()) {
			let previous = statuses.get(item.number);
			remember(statuses, item.number, item.status);

			if (isBaseline) {
				continue;
			}

			let opened = false;

			if (previous === undefined) {
				if (Date.parse(item.createdAt) >= baselineAt) {
					opened = true;
					previous = 'open';
				} else {
					const closedRecently = item.closedAt && Date.parse(item.closedAt) >= lastPollAt;
					previous = closedRecently ? 'open' : item.status;
				}
			}

			const closed = previous === 'open' && item.status !== 'open';

			if (opened || closed) {
				changes.push({ number: item.number, opened, closed });
			}
		}

		lastPollAt = pollAt;

		return changes;
	};
}

function createCommitsWatcher(repository: string, branch: string): Watcher {
	let resolvedBranch = branch;
	const seen = createSeenIdsWatcher<GitHubCommit>(
		`/repos/${repository}/commits`,
		branch ? { sha: branch, per_page: 20 } : { per_page: 20 },
		(commit) => commit.sha,
		(commit) => ({
			event: GITHUB_EVENTS.NEW_COMMIT,
			context: {
				...repositoryContext(repository, commit.author),
				user: commit.author?.login ?? commit.commit.author?.name ?? '',
				branch: resolvedBranch,
				sha: commit.sha,
				shortSha: commit.sha.slice(0, 7),
				message: commit.commit.message,
				url: commit.html_url
			} satisfies GitHubCommitContext
		})
	);

	return {
		async poll(client) {
			if (!resolvedBranch) {
				const response = await client.request<GitHubRepository>(`/repos/${repository}`);
				resolvedBranch = response.data?.default_branch ?? '';
			}

			return seen.poll(client);
		}
	};
}

function createPullsWatcher(repository: string): Watcher {
	const track = createStatusTracker();

	return createListWatcher<GitHubPullRequest>(
		`/repos/${repository}/pulls`,
		{ state: 'all', sort: 'updated', direction: 'desc', per_page: 30 },
		(pulls, response, isBaseline) => {
			const byNumber = new Map(pulls.map((pull) => [pull.number, pull]));
			const changes = track(
				pulls.map((pull) => ({
					number: pull.number,
					status: pull.merged_at ? 'merged' : pull.state,
					createdAt: pull.created_at,
					closedAt: pull.closed_at
				})),
				serverTime(response),
				isBaseline
			);
			const events: EmittedEvent[] = [];

			for (const change of changes) {
				const pull = byNumber.get(change.number)!;
				const context: GitHubPullRequestContext = {
					...repositoryContext(repository, pull.user),
					number: pull.number,
					title: pull.title,
					body: pull.body ?? '',
					url: pull.html_url,
					state: pull.state,
					merged: pull.merged_at != null,
					draft: pull.draft ?? false,
					baseBranch: pull.base.ref,
					headBranch: pull.head.ref,
					labels: labelNames(pull.labels)
				};

				if (change.opened) {
					events.push({ event: GITHUB_EVENTS.PULL_REQUEST_OPENED, context });
				}

				if (change.closed) {
					events.push({ event: GITHUB_EVENTS.PULL_REQUEST_CLOSED, context });

					if (context.merged) {
						events.push({ event: GITHUB_EVENTS.PULL_REQUEST_MERGED, context });
					}
				}
			}

			return events;
		}
	);
}

function createIssuesWatcher(repository: string): Watcher {
	const track = createStatusTracker();

	return createListWatcher<GitHubIssue>(
		`/repos/${repository}/issues`,
		{ state: 'all', sort: 'updated', direction: 'desc', per_page: 30 },
		(items, response, isBaseline) => {
			// The issues endpoint also returns pull requests; those have their own watcher.
			const issues = items.filter((issue) => !issue.pull_request);
			const byNumber = new Map(issues.map((issue) => [issue.number, issue]));
			const changes = track(
				issues.map((issue) => ({
					number: issue.number,
					status: issue.state,
					createdAt: issue.created_at,
					closedAt: issue.closed_at
				})),
				serverTime(response),
				isBaseline
			);
			const events: EmittedEvent[] = [];

			for (const change of changes) {
				const issue = byNumber.get(change.number)!;
				const context: GitHubIssueContext = {
					...repositoryContext(repository, issue.user),
					number: issue.number,
					title: issue.title,
					body: issue.body ?? '',
					url: issue.html_url,
					state: issue.state,
					labels: labelNames(issue.labels)
				};

				if (change.opened) {
					events.push({ event: GITHUB_EVENTS.ISSUE_OPENED, context });
				}

				if (change.closed) {
					events.push({ event: GITHUB_EVENTS.ISSUE_CLOSED, context });
				}
			}

			return events;
		}
	);
}

function createCommentsWatcher(repository: string): Watcher {
	return createSeenIdsWatcher<GitHubIssueComment>(
		`/repos/${repository}/issues/comments`,
		{ sort: 'created', direction: 'desc', per_page: 30 },
		(comment) => comment.id,
		(comment) => ({
			event: GITHUB_EVENTS.COMMENT_CREATED,
			context: {
				...repositoryContext(repository, comment.user),
				number: Number(comment.issue_url.split('/').pop()),
				commentId: comment.id,
				body: comment.body,
				url: comment.html_url,
				isPullRequest: comment.html_url.includes('/pull/')
			} satisfies GitHubCommentContext
		})
	);
}

function createReleasesWatcher(repository: string): Watcher {
	// Drafts are skipped, so a draft that gets published later still counts as new.
	return createSeenIdsWatcher<GitHubRelease>(
		`/repos/${repository}/releases`,
		{ per_page: 10 },
		(release) => (release.draft ? `draft-${release.id}` : release.id),
		(release) =>
			release.draft
				? undefined
				: {
						event: GITHUB_EVENTS.RELEASE_PUBLISHED,
						context: {
							...repositoryContext(repository, release.author),
							tagName: release.tag_name,
							name: release.name ?? release.tag_name,
							body: release.body ?? '',
							url: release.html_url,
							prerelease: release.prerelease
						} satisfies GitHubReleaseContext
					}
	);
}

/** The runs endpoint wraps its list in `{ workflow_runs }`, so it can't use the list watcher. */
function createRunsWatcher(repository: string): Watcher {
	const statuses = new Map<number, string>();
	let etag: string | undefined;
	let baselineAt = 0;
	let isBaseline = true;

	return {
		async poll(client) {
			const response = await client.request<{ workflow_runs: GitHubWorkflowRun[] }>(
				`/repos/${repository}/actions/runs`,
				{ query: { per_page: 20 }, etag }
			);

			if (response.notModified) {
				return { events: [] };
			}

			etag = response.etag;
			const events: EmittedEvent[] = [];

			if (isBaseline) {
				baselineAt = serverTime(response);
			}

			for (const run of [...(response.data?.workflow_runs ?? [])].reverse()) {
				const previous = statuses.get(run.id);
				const status = run.status ?? '';
				remember(statuses, run.id, status);

				if (isBaseline || status !== 'completed' || previous === 'completed') {
					continue;
				}

				if (previous === undefined && Date.parse(run.updated_at) < baselineAt) {
					continue;
				}

				events.push({
					event: GITHUB_EVENTS.WORKFLOW_RUN_COMPLETED,
					context: {
						...repositoryContext(repository, run.actor),
						workflowName: run.name ?? '',
						runId: run.id,
						runNumber: run.run_number,
						status,
						conclusion: run.conclusion ?? '',
						branch: run.head_branch ?? '',
						sha: run.head_sha,
						event: run.event,
						url: run.html_url
					} satisfies GitHubWorkflowRunContext
				});
			}

			isBaseline = false;

			return { events };
		}
	};
}

const STARGAZERS_PER_PAGE = 100;

function createStarsWatcher(repository: string): Watcher {
	let etag: string | undefined;
	let stars: number | undefined;
	const seen = new Map<string, true>();

	async function fetchStargazerPage(client: GitHubClient, page: number) {
		const response = await client.request<GitHubStargazer[]>(
			`/repos/${repository}/stargazers`,
			{
				query: { per_page: STARGAZERS_PER_PAGE, page },
				accept: 'application/vnd.github.star+json'
			}
		);

		return response.data ?? [];
	}

	return {
		async poll(client) {
			const response = await client.request<GitHubRepository>(`/repos/${repository}`, {
				etag
			});

			if (response.notModified || !response.data) {
				return { events: [] };
			}

			etag = response.etag;
			const count = response.data.stargazers_count;
			const previous = stars;
			stars = count;

			if (count === 0) {
				return { events: [] };
			}

			if (previous !== undefined && count <= previous) {
				return { events: [] };
			}

			// Stargazers are listed oldest first, so new stars are on the last page.
			const lastPage = Math.ceil(count / STARGAZERS_PER_PAGE);
			let stargazers = await fetchStargazerPage(client, lastPage);

			if (previous !== undefined && lastPage > 1 && stargazers.length < count - previous) {
				stargazers = [...(await fetchStargazerPage(client, lastPage - 1)), ...stargazers];
			}

			const events: EmittedEvent[] = [];

			for (const stargazer of stargazers) {
				const login = stargazer.user.login;

				if (seen.has(login)) {
					continue;
				}

				remember(seen, login, true);

				if (previous !== undefined) {
					events.push({
						event: GITHUB_EVENTS.NEW_STAR,
						context: {
							...repositoryContext(repository, stargazer.user),
							stars: count
						} satisfies GitHubStarContext
					});
				}
			}

			return { events };
		}
	};
}

function createForksWatcher(repository: string): Watcher {
	return createSeenIdsWatcher<GitHubRepository>(
		`/repos/${repository}/forks`,
		{ sort: 'newest', per_page: 10 },
		(fork) => fork.id,
		(fork) => ({
			event: GITHUB_EVENTS.NEW_FORK,
			context: {
				...repositoryContext(repository, fork.owner),
				fork: fork.full_name,
				forkUrl: fork.html_url
			} satisfies GitHubForkContext
		})
	);
}

function createWatcher(resource: Resource, repository: string, param: string): Watcher {
	switch (resource) {
		case 'commits':
			return createCommitsWatcher(repository, param);
		case 'pulls':
			return createPullsWatcher(repository);
		case 'issues':
			return createIssuesWatcher(repository);
		case 'comments':
			return createCommentsWatcher(repository);
		case 'releases':
			return createReleasesWatcher(repository);
		case 'runs':
			return createRunsWatcher(repository);
		case 'stars':
			return createStarsWatcher(repository);
		case 'forks':
			return createForksWatcher(repository);
	}
}

function startPolling(
	resource: Resource,
	repository: string,
	param: string,
	emit: (event: EmittedEvent) => void
): () => void {
	const watcher = createWatcher(resource, repository, param);
	let stopped = false;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let lastError: string | undefined;

	const tick = async () => {
		let delay = runtime.getIntervalMs();
		const client = runtime.getClient();

		if (client && !client.isRateLimited) {
			try {
				const result = await watcher.poll(client);
				lastError = undefined;

				if (result.pollInterval) {
					delay = Math.max(delay, result.pollInterval * 1000);
				}

				if (!stopped) {
					for (const event of result.events) {
						emit(event);
					}
				}
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);

				// Log a failure once instead of on every poll while it keeps failing.
				if (message !== lastError) {
					console.warn(`[github] Polling ${resource} for ${repository} failed`, error);
					lastError = message;
				}
			}
		}

		if (!stopped) {
			timer = setTimeout(() => void tick(), delay);
		}
	};

	void tick();

	return () => {
		stopped = true;
		clearTimeout(timer);
	};
}

/**
 * Listen for one GitHub event on a repository. Polling for the underlying resource runs
 * while at least one listener for that repository (and branch, for commits) is subscribed.
 */
export function subscribeGitHubEvent<T>(
	repository: string,
	event: GitHubEventName,
	handler: (context: T) => void,
	param = ''
): () => void {
	const resource = EVENT_RESOURCES[event];
	const key = `github:${repository.toLowerCase()}:${resource}:${param}`;

	return subscribe<EmittedEvent>(
		key,
		(emit) => startPolling(resource, repository, param, emit),
		(emitted) => {
			if (emitted.event === event) {
				handler(emitted.context as T);
			}
		}
	);
}
