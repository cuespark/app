/** Fields every GitHub trigger context has. `user` is the account behind the event. */
export type GitHubBaseContext = {
	/** `owner/name` */
	repository: string;
	repositoryUrl: string;
	user: string;
	userAvatarUrl: string;
};

export type GitHubCommitContext = GitHubBaseContext & {
	branch: string;
	sha: string;
	shortSha: string;
	message: string;
	url: string;
};

export type GitHubPullRequestContext = GitHubBaseContext & {
	number: number;
	title: string;
	body: string;
	url: string;
	state: string;
	merged: boolean;
	draft: boolean;
	baseBranch: string;
	headBranch: string;
	/** Comma-separated label names. */
	labels: string;
};

export type GitHubIssueContext = GitHubBaseContext & {
	number: number;
	title: string;
	body: string;
	url: string;
	state: string;
	/** Comma-separated label names. */
	labels: string;
};

export type GitHubCommentContext = GitHubBaseContext & {
	/** Issue or pull request number. */
	number: number;
	commentId: number;
	body: string;
	url: string;
	isPullRequest: boolean;
};

export type GitHubReleaseContext = GitHubBaseContext & {
	tagName: string;
	name: string;
	body: string;
	url: string;
	prerelease: boolean;
};

export type GitHubWorkflowRunContext = GitHubBaseContext & {
	workflowName: string;
	runId: number;
	runNumber: number;
	status: string;
	conclusion: string;
	branch: string;
	sha: string;
	/** Event that started the run, for example `push` or `workflow_dispatch`. */
	event: string;
	url: string;
};

export type GitHubStarContext = GitHubBaseContext & {
	stars: number;
};

export type GitHubForkContext = GitHubBaseContext & {
	/** `owner/name` of the new fork. */
	fork: string;
	forkUrl: string;
};
