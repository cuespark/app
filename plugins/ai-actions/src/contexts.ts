/** Trigger data for "Chat message intent": the chat message plus the matched intent. */
export type ChatIntentContext = {
	source: 'twitch' | 'youtube';
	user: string;
	userId: string;
	message: string;
	role: string;
	channel?: string;
	broadcasterId?: string;
	messageId?: string;
	liveChatId?: string;
	channelId?: string;
	/** The intent text configured on the trigger that matched. */
	intent: string;
	/** How sure the AI is that the message matches the intent, from 0 to 1. */
	confidence: number;
};
