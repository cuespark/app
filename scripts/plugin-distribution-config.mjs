import { existsSync } from 'node:fs';

export const GITHUB_ORG = 'cuespark';

export const PLUGIN_KEYS = [
	'bot',
	'core',
	'discord',
	'obs',
	'rankings',
	'tts',
	'twitch',
	'websocket',
	'youtube',
	'ai-actions',
	'voice',
	'github'
];

export const PLUGIN_DESCRIPTIONS = {
	bot: 'Cuespark Bot plugin distribution',
	core: 'Cuespark Core Handlers plugin distribution',
	discord: 'Cuespark Discord plugin distribution',
	obs: 'Cuespark OBS plugin distribution',
	rankings: 'Cuespark Rankings plugin distribution',
	tts: 'Cuespark TTS plugin distribution',
	twitch: 'Cuespark Twitch plugin distribution',
	websocket: 'Cuespark WebSocket plugin distribution',
	youtube: 'Cuespark YouTube plugin distribution',
	'ai-actions': 'Cuespark AI Actions plugin distribution',
	voice: 'Cuespark Voice plugin distribution',
	github: 'Cuespark GitHub plugin distribution'
};

export function getRepoName(key) {
	return `plugin-${key}`;
}

export function getRepoSlug(key) {
	return `${GITHUB_ORG}/${getRepoName(key)}`;
}

export function getUpdateManifestUrl(key) {
	return `https://raw.githubusercontent.com/${getRepoSlug(key)}/main/manifest.json`;
}

export function getDownloadUrl(key, version) {
	return `https://github.com/${getRepoSlug(key)}/releases/download/v${version}/plugin-${key}.zip`;
}

export function getPluginDir(root, key) {
	return `${root}/plugins/${key}`;
}

/**
 * The plugin keys that exist in this checkout. The publish workflow runs this tooling from
 * main against an older release tag, which may not contain plugins added since.
 */
export function getPublishablePluginKeys(root) {
	return PLUGIN_KEYS.filter((key) => {
		const exists = existsSync(`${getPluginDir(root, key)}/manifest.json`);

		if (!exists) {
			console.warn(`Skipping ${key}: plugins/${key} does not exist in this checkout.`);
		}

		return exists;
	});
}

export function getZipFileName(key) {
	return `plugin-${key}.zip`;
}
