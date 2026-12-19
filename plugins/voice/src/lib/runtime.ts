import type { PluginAppApi } from '@cuespark/plugin';

import { Captions } from './captions';
import { CommandHub } from './command-hub';
import { VoiceEngine } from './engine';
import { VoiceIntents } from './intent-source';

export type VoiceRuntime = {
	engine: VoiceEngine;
	captions: Captions;
	hub: CommandHub;
	intents: VoiceIntents;
};

let current: VoiceRuntime | null = null;

export function createVoiceRuntime(app: PluginAppApi): VoiceRuntime {
	const engine = new VoiceEngine(app);
	const captions = new Captions(app);
	const hub = new CommandHub(app, engine, captions);
	const intents = new VoiceIntents(app);
	engine.setCommandPhraseSource(() => hub.commandPhrases());
	hub.onPhrasesChange(() => engine.refreshPrompts());
	hub.setIntentChecker(intents.check);
	current = { engine, captions, hub, intents };
	return current;
}

/** The runtime of the loaded plugin, for the setup page. */
export function getVoiceRuntime(): VoiceRuntime | null {
	return current;
}
