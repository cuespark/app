import type { ChatIntentContext } from '../contexts';

/** Sample for the trigger Test button; no AI call, so it costs no credits. */
export function createTestChatIntentContext(): ChatIntentContext {
	return {
		source: 'twitch',
		user: 'TestUser',
		userId: '123456',
		message: 'When are you streaming again this week?',
		role: 'user',
		channel: '#testchannel',
		broadcasterId: '654321',
		messageId: 'test-message-id',
		intent: 'Viewer asks when the next stream is',
		confidence: 0.92
	};
}
