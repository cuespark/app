/** Subset of the GitHub REST API shapes the plugin reads. */

export type GitHubUser = {
	login: string;
	id: number;
	avatar_url: string;
	html_url: string;
	name?: string | null;
};

export type GitHubLabel = {
	name: string;
};

export type GitHubRepository = {
	id: number;
	name: string;
	full_name: string;
	private: boolean;
	html_url: string;
	description: string | null;
	default_branch: string;
	stargazers_count: number;
	forks_count: number;
	open_issues_count: number;
	owner: GitHubUser;
};

export type GitHubOrganization = {
	login: string;
	id: number;
	avatar_url: string;
	description: string | null;
};

export type GitHubCommit = {
	sha: string;
	html_url: string;
	commit: {
		message: string;
		author: { name: string; date: string } | null;
	};
	author: GitHubUser | null;
};

export type GitHubPullRequest = {
	id: number;
	number: number;
	title: string;
	body: string | null;
	html_url: string;
	state: 'open' | 'closed';
	draft?: boolean;
	created_at: string;
	closed_at: string | null;
	merged_at: string | null;
	user: GitHubUser | null;
	labels: GitHubLabel[];
	base: { ref: string };
	head: { ref: string };
};

export type GitHubIssue = {
	id: number;
	number: number;
	title: string;
	body: string | null;
	html_url: string;
	state: 'open' | 'closed';
	created_at: string;
	closed_at: string | null;
	user: GitHubUser | null;
	labels: (GitHubLabel | string)[];
	/** Present when the issue is a pull request. */
	pull_request?: unknown;
};

export type GitHubIssueComment = {
	id: number;
	body: string;
	html_url: string;
	issue_url: string;
	created_at: string;
	user: GitHubUser | null;
};

export type GitHubRelease = {
	id: number;
	tag_name: string;
	name: string | null;
	body: string | null;
	html_url: string;
	draft: boolean;
	prerelease: boolean;
	author: GitHubUser | null;
};

export type GitHubWorkflowRun = {
	id: number;
	name: string | null;
	run_number: number;
	status: string | null;
	conclusion: string | null;
	head_branch: string | null;
	head_sha: string;
	event: string;
	html_url: string;
	updated_at: string;
	actor: GitHubUser | null;
};

export type GitHubWorkflow = {
	id: number;
	name: string;
	path: string;
	state: string;
};

export type GitHubStargazer = {
	starred_at: string;
	user: GitHubUser;
};
