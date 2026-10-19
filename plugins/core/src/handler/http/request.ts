import type { HandlerDefinitionProps, HandlerFieldInstance } from '@stream-kit/plugin';

import { getFieldValue, resolveFieldText } from '../../get-field-value';
import type { CorePluginContext } from '../../lib/core-context';
import { resolveKeyValueField } from '../../lib/resolve-key-value-field';

const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;
const DEFAULT_TIMEOUT_SECONDS = 30;
const MAX_TIMEOUT_SECONDS = 120;
/** Extra time on top of the request timeout before the action aborts the handler. */
const TIMEOUT_MARGIN_MS = 5_000;

function readTimeoutSeconds(fields: HandlerFieldInstance[]): number {
	const value = Number(getFieldValue(fields, 'timeout-seconds') ?? DEFAULT_TIMEOUT_SECONDS);

	return Number.isFinite(value) && value > 0
		? Math.min(value, MAX_TIMEOUT_SECONDS)
		: DEFAULT_TIMEOUT_SECONDS;
}

export const createHttpRequestHandler = ({ app, variables }: CorePluginContext) =>
	({
		name: 'HTTP request',
		fields: [
			{
				type: 'select',
				name: 'Method',
				items: HTTP_METHODS.map((method) => ({ value: method, label: method })),
				defaultValue: 'GET'
			},
			{
				type: 'text',
				name: 'URL',
				placeholder: 'e.g. http://192.168.1.20:8088/api/?Function=Cut',
				required: true
			},
			{
				type: 'key-value-list',
				name: 'Headers',
				keyPlaceholder: 'Content-Type',
				valuePlaceholder: 'application/json'
			},
			{
				type: 'json',
				name: 'Body',
				placeholder: '{"user":"{user}"}',
				description: 'Ignored for GET requests.'
			},
			{
				type: 'text',
				name: 'Timeout (seconds)',
				placeholder: String(DEFAULT_TIMEOUT_SECONDS)
			}
		],
		outputs: [
			{ key: 'httpStatus', description: 'Response status code, for example 200' },
			{ key: 'httpOk', description: 'true for a 2xx status, otherwise false' },
			{ key: 'httpBody', description: 'Response body as text' },
			{ key: 'httpHeaders', description: 'Response headers as JSON' }
		],
		timeout: (handler) => readTimeoutSeconds(handler.fields) * 1_000 + TIMEOUT_MARGIN_MS,
		execute: async (_action, handler, context, next) => {
			const url = resolveFieldText(variables, handler.fields, 'url', context)?.trim();

			if (!url) {
				return;
			}

			const method = String(getFieldValue(handler.fields, 'method') || 'GET').toUpperCase();
			const body = resolveFieldText(variables, handler.fields, 'body', context);

			try {
				const response = await app.http.request({
					method,
					url,
					headers: resolveKeyValueField(variables, handler.fields, 'headers', context, {
						resolveValues: true
					}),
					body: method !== 'GET' && body?.trim() ? body : undefined,
					timeoutMs: readTimeoutSeconds(handler.fields) * 1_000
				});

				context.actionVariables ??= {};
				context.actionVariables.httpStatus = String(response.status);
				context.actionVariables.httpOk = String(response.status >= 200 && response.status < 300);
				context.actionVariables.httpBody = response.body;
				context.actionVariables.httpHeaders = JSON.stringify(response.headers);

				next();
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);
				console.error('HTTP request failed', error);
				app.toast.create({
					title: 'HTTP request failed',
					description: message,
					variant: 'error'
				});
			}
		}
	}) satisfies HandlerDefinitionProps;
