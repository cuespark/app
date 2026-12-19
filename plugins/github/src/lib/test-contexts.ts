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

export function createTestCommitContext(): GitHubCommitContext {
	return {
		repository: 'octocat/hello-world',
		repositoryUrl: 'https://github.com/octocat/hello-world',
		user: 'octocat',
		userAvatarUrl: 'https://avatars.githubusercontent.com/u/583231',
		branch: 'main',
		sha: '6dcb09b5b57875f334f61aebed695e2e4193db5e',
		shortSha: '6dcb09b',
		message: 'Fix the overlay timer',
		url: 'https://github.com/octocat/hello-world/commit/6dcb09b5b57875f334f61aebed695e2e4193db5e'
	};
}

export function createTestPullRequestContext(): GitHubPullRequestContext {
	return {
		repository: 'octocat/hello-world',
		repositoryUrl: 'https://github.com/octocat/hello-world',
		user: 'octocat',
		userAvatarUrl: 'https://avatars.githubusercontent.com/u/583231',
		number: 42,
		title: 'Add a dark theme',
		body: 'This adds a dark theme to the overlay.',
		url: 'https://github.com/octocat/hello-world/pull/42',
		state: 'open',
		merged: false,
		draft: false,
		baseBranch: 'main',
		headBranch: 'feature/dark-theme',
		labels: 'enhancement'
	};
}

export function createTestMergedPullRequestContext(): GitHubPullRequestContext {
	return {
		repository: 'octocat/hello-world',
		repositoryUrl: 'https://github.com/octocat/hello-world',
		user: 'octocat',
		userAvatarUrl: 'https://avatars.githubusercontent.com/u/583231',
		number: 42,
		title: 'Add a dark theme',
		body: 'This adds a dark theme to the overlay.',
		url: 'https://github.com/octocat/hello-world/pull/42',
		state: 'closed',
		merged: true,
		draft: false,
		baseBranch: 'main',
		headBranch: 'feature/dark-theme',
		labels: 'enhancement'
	};
}

export function createTestIssueContext(): GitHubIssueContext {
	return {
		repository: 'octocat/hello-world',
		repositoryUrl: 'https://github.com/octocat/hello-world',
		user: 'octocat',
		userAvatarUrl: 'https://avatars.githubusercontent.com/u/583231',
		number: 7,
		title: 'Timer does not reset',
		body: 'The timer keeps running after the stream ends.',
		url: 'https://github.com/octocat/hello-world/issues/7',
		state: 'open',
		labels: 'bug'
	};
}

export function createTestCommentContext(): GitHubCommentContext {
	return {
		repository: 'octocat/hello-world',
		repositoryUrl: 'https://github.com/octocat/hello-world',
		user: 'octocat',
		userAvatarUrl: 'https://avatars.githubusercontent.com/u/583231',
		number: 7,
		commentId: 1146825,
		body: 'I can reproduce this on Windows too.',
		url: 'https://github.com/octocat/hello-world/issues/7#issuecomment-1146825',
		isPullRequest: false
	};
}

export function createTestReleaseContext(): GitHubReleaseContext {
	return {
		repository: 'octocat/hello-world',
		repositoryUrl: 'https://github.com/octocat/hello-world',
		user: 'octocat',
		userAvatarUrl: 'https://avatars.githubusercontent.com/u/583231',
		tagName: 'v1.2.0',
		name: 'v1.2.0',
		body: 'Dark theme and timer fixes.',
		url: 'https://github.com/octocat/hello-world/releases/tag/v1.2.0',
		prerelease: false
	};
}

export function createTestWorkflowRunContext(): GitHubWorkflowRunContext {
	return {
		repository: 'octocat/hello-world',
		repositoryUrl: 'https://github.com/octocat/hello-world',
		user: 'octocat',
		userAvatarUrl: 'https://avatars.githubusercontent.com/u/583231',
		workflowName: 'CI',
		runId: 30433642,
		runNumber: 128,
		status: 'completed',
		conclusion: 'success',
		branch: 'main',
		sha: '6dcb09b5b57875f334f61aebed695e2e4193db5e',
		event: 'push',
		url: 'https://github.com/octocat/hello-world/actions/runs/30433642'
	};
}

export function createTestStarContext(): GitHubStarContext {
	return {
		repository: 'octocat/hello-world',
		repositoryUrl: 'https://github.com/octocat/hello-world',
		user: 'monalisa',
		userAvatarUrl: 'https://avatars.githubusercontent.com/u/2',
		stars: 1280
	};
}

export function createTestForkContext(): GitHubForkContext {
	return {
		repository: 'octocat/hello-world',
		repositoryUrl: 'https://github.com/octocat/hello-world',
		user: 'monalisa',
		userAvatarUrl: 'https://avatars.githubusercontent.com/u/2',
		fork: 'monalisa/hello-world',
		forkUrl: 'https://github.com/monalisa/hello-world'
	};
}
