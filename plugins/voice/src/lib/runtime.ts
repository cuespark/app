import type { PluginAppApi } from '@stream-kit/plugin';

import { Captions } from './captions';
import { CommandHub } from './command-hub';
import { VoiceEngine } from './engine';

export type VoiceRuntime = {
	engine: VoiceEngine;
	captions: Captions;
	hub: CommandHub;
};

let current: VoiceRuntime | null = null;

export function createVoiceRuntime(app: PluginAppApi): VoiceRuntime {
	const engine = new VoiceEngine(app);
	const captions = new Captions(app);
	const hub = new CommandHub(app, engine, captions);
	engine.setCommandPhraseSource(() => hub.commandPhrases());
	hub.onPhrasesChange(() => engine.refreshPrompts());
	current = { engine, captions, hub };
	return current;
}

/** The runtime of the loaded plugin, for the setup page. */
export function getVoiceRuntime(): VoiceRuntime | null {
	return current;
}
