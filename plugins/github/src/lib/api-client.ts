import type { PluginAppApi } from '@cuespark/plugin';

const API_BASE_URL = 'https://api.github.com';
const API_VERSION = '2022-11-28';
const DEFAULT_ACCEPT = 'application/vnd.github+json';
/** Stop polling when fewer requests than this are left in the rate limit window. */
const RATE_LIMIT_RESERVE = 50;

export type GitHubQuery = Record<string, string | number | boolean | undefined>;

export type GitHubRequestOptions = {
	method?: string;
	query?: GitHubQuery;
	body?: unknown;
	/** ETag of an earlier response; a `304 Not Modified` doesn't count against the rate limit. */
	etag?: string;
	accept?: string;
};

export type GitHubResponse<T> = {
	status: number;
	/** Undefined for `204 No Content` and `304 Not Modified`. */
	data: T | undefined;
	notModified: boolean;
	etag?: string;
	/** Seconds GitHub asks clients to wait between polls (`X-Poll-Interval`). */
	pollInterval?: number;
	headers: Record<string, string>;
};

export class GitHubApiError extends Error {
	readonly status: number;

	constructor(status: number, message: string) {
		super(message);
		this.name = 'GitHubApiError';
		this.status = status;
	}
}

/** True when an organization blocks this OAuth App until an owner approves it. */
export function isOAuthRestrictionError(error: unknown): boolean {
	return (
		error instanceof GitHubApiError &&
		error.status === 403 &&
		/oauth app access restrictions/i.test(error.message)
	);
}

function buildUrl(path: string, query?: GitHubQuery): string {
	const url = new URL(path.startsWith('http') ? path : `${API_BASE_URL}${path}`);

	for (const [key, value] of Object.entries(query ?? {})) {
		if (value !== undefined) {
			url.searchParams.set(key, String(value));
		}
	}

	return url.toString();
}

function parseNextLink(link: string | undefined): string | undefined {
	return link
		?.split(',')
		.map((part) => part.match(/<([^>]+)>;\s*rel="next"/))
		.find((match) => match)?.[1];
}

/**
 * REST client for `api.github.com`. Requests go through `app.http.request`, so they
 * aren't subject to webview CORS or the HTTP cache (which would hide `304` responses).
 */
export class GitHubClient {
	private rateLimitRemaining: number | undefined;
	private rateLimitResetAt = 0;

	constructor(
		private readonly app: PluginAppApi,
		private readonly getToken: () => string | undefined,
		private readonly onUnauthorized: () => void
	) {}

	/** True while the remaining rate limit is reserved for user-triggered requests. */
	get isRateLimited(): boolean {
		return (
			this.rateLimitRemaining !== undefined &&
			this.rateLimitRemaining < RATE_LIMIT_RESERVE &&
			Date.now() < this.rateLimitResetAt
		);
	}

	async request<T>(path: string, options: GitHubRequestOptions = {}): Promise<GitHubResponse<T>> {
		const token = this.getToken();
		const headers: Record<string, string> = {
			Accept: options.accept ?? DEFAULT_ACCEPT,
			'X-GitHub-Api-Version': API_VERSION,
			'User-Agent': 'Cuespark'
		};

		if (token) {
			headers.Authorization = `Bearer ${token}`;
		}

		if (options.etag) {
			headers['If-None-Match'] = options.etag;
		}

		if (options.body !== undefined) {
			headers['Content-Type'] = 'application/json';
		}

		const response = await this.app.http.request({
			method: options.method ?? 'GET',
			url: buildUrl(path, options.query),
			headers,
			body: options.body !== undefined ? JSON.stringify(options.body) : undefined
		});

		this.trackRateLimit(response.headers);

		if (response.status === 304) {
			return {
				status: 304,
				data: undefined,
				notModified: true,
				etag: options.etag,
				pollInterval: Number(response.headers['x-poll-interval']) || undefined,
				headers: response.headers
			};
		}

		const data = response.body ? (JSON.parse(response.body) as unknown) : undefined;

		if (response.status < 200 || response.status >= 300) {
			if (response.status === 401) {
				this.onUnauthorized();
			}

			const message =
				data && typeof data === 'object' && 'message' in data
					? String(data.message)
					: `GitHub returned HTTP ${response.status}`;

			throw new GitHubApiError(response.status, message);
		}

		return {
			status: response.status,
			data: data as T | undefined,
			notModified: false,
			etag: response.headers.etag,
			pollInterval: Number(response.headers['x-poll-interval']) || undefined,
			headers: response.headers
		};
	}

	/** Follow `Link: rel="next"` headers and concatenate the pages. */
	async paginate<T>(path: string, query: GitHubQuery = {}, maxPages = 10): Promise<T[]> {
		const items: T[] = [];
		let next: string | undefined = buildUrl(path, { per_page: 100, ...query });

		for (let page = 0; next && page < maxPages; page++) {
			const response: GitHubResponse<T[]> = await this.request<T[]>(next);
			items.push(...(response.data ?? []));
			next = parseNextLink(response.headers.link);
		}

		return items;
	}

	private trackRateLimit(headers: Record<string, string>): void {
		const remaining = Number(headers['x-ratelimit-remaining']);
		const reset = Number(headers['x-ratelimit-reset']);

		if (Number.isFinite(remaining) && headers['x-ratelimit-remaining'] !== undefined) {
			this.rateLimitRemaining = remaining;
		}

		if (Number.isFinite(reset) && reset > 0) {
			this.rateLimitResetAt = reset * 1000;
		}
	}
}
