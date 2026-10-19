import streamDeck from '@elgato/streamdeck';

import { DialControl } from './actions/dial-control';
import { RunAction } from './actions/run-action';
import { ToggleAction } from './actions/toggle-action';
import { bindFeedbackHandlers } from './feedback';
import { cuesparkClient } from './cuespark-client';

streamDeck.logger.setLevel('info');

bindFeedbackHandlers();

streamDeck.actions.registerAction(new RunAction());
streamDeck.actions.registerAction(new ToggleAction());
streamDeck.actions.registerAction(new DialControl());

streamDeck.settings.onDidReceiveGlobalSettings(() => {
	void cuesparkClient.refreshSettings().catch((error) => {
		streamDeck.logger.warn(`Failed to refresh Cuespark settings: ${String(error)}`);
	});
});

void streamDeck
	.connect()
	.then(async () => {
		await cuesparkClient.start();
	})
	.catch((error) => {
		streamDeck.logger.error(`Failed to start Cuespark Stream Deck plugin: ${String(error)}`);
	});
