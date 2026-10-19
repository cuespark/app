import { invoke } from '@tauri-apps/api/core';

export type HttpRequestOptions = {
	/** HTTP method, for example `GET` or `POST`. Defaults to `GET`. */
	method?: string;
	/** Absolute `http` or `https` URL. */
	url: string;
	headers?: Record<string, string>;
	body?: string;
	/** Request timeout in milliseconds. Defaults to 30 seconds, capped at 2 minutes. */
	timeoutMs?: number;
};

export type HttpResponse = {
	status: number;
	/** Response headers with lowercase names; repeated headers are joined with `, `. */
	headers: Record<string, string>;
	body: string;
	/** True when the body was cut off at the 5 MB limit. */
	truncated: boolean;
};

/**
 * Sends an HTTP request from the Rust side, so arbitrary URLs aren't blocked by webview CORS.
 * Rejects on network errors and invalid input; HTTP error statuses resolve normally.
 */
export function httpRequest(options: HttpRequestOptions): Promise<HttpResponse> {
	return invoke<HttpResponse>('http_request', { options });
}
