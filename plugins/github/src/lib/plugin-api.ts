import type { GitHubPluginApi } from './github';
import type { PluginAppApi } from '@cuespark/plugin';

export function getGitHub(app: PluginAppApi): GitHubPluginApi {
	return app.plugins.get<GitHubPluginApi>('github');
}

export function tryGetGitHub(app: PluginAppApi): GitHubPluginApi | undefined {
	return app.plugins.tryGet<GitHubPluginApi>('github');
}
