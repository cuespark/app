---
'@cuespark/plugin-github': minor
'@cuespark/script-api': patch
---

Add the **GitHub** plugin.

- Connect a GitHub account with a sign-in code (device flow; no client secret in the app). Repositories of your organizations are included; the settings list each organization with its access status and a link to request or grant access when an organization restricts OAuth Apps.
- Triggers: new commit (per branch), pull request opened, closed and merged, issue opened and closed, new comment, release published, workflow run completed, new star and new fork. Each trigger watches the repositories in its **Repository** conditions.
- Events are checked by polling (every 60 seconds by default, 30 to 300 seconds). Checks without changes don't count against the GitHub rate limit, and polling pauses when the limit runs low.
- Handlers: create, comment on, close and reopen issues, add and remove labels, merge pull requests and request reviewers, create releases, run and re-run workflows, and read repository info.
- Scripts can call any GitHub REST endpoint with `app.plugins.tryGet('github')?.request(method, path, body)`.
