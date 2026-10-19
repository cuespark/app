import type { WebhookResponse } from '@stream-kit/plugin';

export type { ProcessEventContext, AppLifecycleContext, AppLifecycleEvent } from '@stream-kit/plugin';

export type ScheduleRepeat = 'once' | 'daily' | 'weekly';

export type ScheduleEventContext = {
	kind: 'cron' | 'scheduled';
	firedAt: string;
	scheduledAt: string;
	cronExpression?: string;
	date?: string;
	time?: string;
	repeat?: ScheduleRepeat;
	weekday?: string;
};

export type WebhookEventContext = {
	webhookId: string;
	webhookName: string;
	webhookMethod: string;
	webhookPath: string;
	webhookQuery: Record<string, string>;
	webhookHeaders: Record<string, string>;
	webhookBody: string;
	webhookRemoteAddress: string;
	/** Answers the waiting caller; used by the Respond to webhook handler. Not a variable. */
	respond: (response: WebhookResponse) => void;
};
