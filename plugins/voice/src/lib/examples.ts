import type { HandlerFieldInstance, PluginAppApi } from '@stream-kit/plugin';

type NewActionRecord = Parameters<PluginAppApi['actions']['create']>[0];

const GROUP = 'Voice examples';

const TRIGGERS = {
	command: 'voice:voice:voice-command',
	intent: 'voice:voice:voice-intent',
	recognized: 'voice:voice:speech-recognized'
};

const HANDLERS = {
	log: 'core:core:utility:log',
	switchScene: 'obs:obs:scene:switch-scene',
	sendMessage: 'twitch:twitch:chat:send-message'
};

type FieldValue = HandlerFieldInstance['value'];

function trigger(triggerTypeId: string, conditions: Record<string, FieldValue>) {
	return {
		id: crypto.randomUUID(),
		triggerTypeId,
		conditions: {
			kind: 'group' as const,
			id: crypto.randomUUID(),
			children: Object.entries(conditions).map(([key, value], index) => ({
				kind: 'condition' as const,
				id: crypto.randomUUID(),
				key,
				value: value as string | boolean,
				negate: false,
				...(index > 0 ? { operator: 'and' as const } : {})
			}))
		}
	};
}

function handler(handlerTypeId: string, fields: Record<string, FieldValue>) {
	return {
		id: crypto.randomUUID(),
		handlerTypeId,
		fields: Object.entries(fields).map(([key, value]) => ({
			id: crypto.randomUUID(),
			key,
			value
		}))
	};
}

/**
 * Example actions for trying Voice. Log-only examples are enabled; examples that change OBS or
 * post in chat start disabled because they depend on the user's scenes and channel.
 */
function examples(): NewActionRecord[] {
	return [
		{
			name: 'Log everything I say',
			group: GROUP,
			enabled: true,
			triggers: [trigger(TRIGGERS.recognized, {})],
			handlers: [
				handler(HANDLERS.log, { message: 'Voice ({source}): {text}', level: 'info' })
			]
		},
		{
			name: 'Voice command: hello',
			group: GROUP,
			enabled: true,
			triggers: [
				trigger(TRIGGERS.command, {
					phrases: 'hallo stream kit | hello stream kit | test test',
					match: 'contains',
					fuzzy: true
				})
			],
			handlers: [
				handler(HANDLERS.log, {
					message: 'Voice command "{phrase}" recognized via {source}: {transcript}',
					level: 'info'
				})
			]
		},
		{
			name: 'Voice intent: short break (AI)',
			group: GROUP,
			enabled: true,
			triggers: [
				trigger(TRIGGERS.intent, {
					intent: 'The streamer says they are taking a short break or will be right back',
					'min-confidence': '70',
					cooldown: '30'
				})
			],
			handlers: [
				handler(HANDLERS.log, {
					message: 'AI recognized a break ({confidence}): {text}',
					level: 'info'
				})
			]
		},
		{
			name: 'Voice command: BRB scene (OBS)',
			group: GROUP,
			enabled: false,
			triggers: [
				trigger(TRIGGERS.command, {
					phrases: 'zet brb aan | be right back | brb scene',
					match: 'contains',
					fuzzy: true,
					cooldown: '5'
				})
			],
			handlers: [handler(HANDLERS.switchScene, { scene: 'BRB' })]
		},
		{
			name: 'Voice command: greet chat (Twitch)',
			group: GROUP,
			enabled: false,
			triggers: [
				trigger(TRIGGERS.command, {
					phrases: 'groet de chat | zeg hallo tegen de chat | say hi to chat',
					match: 'contains',
					fuzzy: true,
					cooldown: '30'
				})
			],
			handlers: [
				handler(HANDLERS.sendMessage, {
					message: 'Hallo chat! 👋',
					'as-bot': true
				})
			]
		}
	];
}

/** Adds the examples that don't exist yet (matched by name). Returns how many were added. */
export async function addExampleActions(app: PluginAppApi): Promise<number> {
	const existing = new Set(
		app.actions
			.getSnapshot()
			.filter((action) => action.group === GROUP)
			.map((action) => action.name)
	);

	let added = 0;
	for (const example of examples()) {
		if (existing.has(example.name)) {
			continue;
		}
		await app.actions.create(example);
		added += 1;
	}
	return added;
}
