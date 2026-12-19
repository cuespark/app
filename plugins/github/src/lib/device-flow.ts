import type { PluginAppApi } from '@cuespark/plugin';

const DEVICE_CODE_URL = 'https://github.com/login/device/code';
const ACCESS_TOKEN_URL = 'https://github.com/login/oauth/access_token';
const DEVICE_GRANT_TYPE = 'urn:ietf:params:oauth:grant-type:device_code';
/** GitHub asks clients to add 5 seconds to the interval on `slow_down`. */
const SLOW_DOWN_STEP_SECONDS = 5;

export type DeviceCode = {
	deviceCode: string;
	userCode: string;
	verificationUri: string;
	expiresAt: number;
	intervalSeconds: number;
};

export type DeviceFlowErrorCode =
	'expired_token' | 'access_denied' | 'cancelled' | 'device_flow_disabled' | 'unknown';

export class DeviceFlowError extends Error {
	readonly code: DeviceFlowErrorCode;

	constructor(code: DeviceFlowErrorCode, message: string) {
		super(message);
		this.name = 'DeviceFlowError';
		this.code = code;
	}
}

type OAuthErrorBody = {
	error?: string;
	error_description?: string;
};

/** The login endpoints on github.com don't allow CORS, so they go through `app.http`. */
async function postForm<T>(
	app: PluginAppApi,
	url: string,
	params: Record<string, string>
): Promise<T & OAuthErrorBody> {
	const response = await app.http.request({
		method: 'POST',
		url,
		headers: {
			Accept: 'application/json',
			'Content-Type': 'application/x-www-form-urlencoded',
			'User-Agent': 'Cuespark'
		},
		body: new URLSearchParams(params).toString()
	});

	try {
		return JSON.parse(response.body) as T & OAuthErrorBody;
	} catch {
		throw new DeviceFlowError('unknown', `GitHub returned HTTP ${response.status}`);
	}
}

export async function requestDeviceCode(
	app: PluginAppApi,
	clientId: string,
	scopes: string[]
): Promise<DeviceCode> {
	const body = await postForm<{
		device_code?: string;
		user_code?: string;
		verification_uri?: string;
		expires_in?: number;
		interval?: number;
	}>(app, DEVICE_CODE_URL, { client_id: clientId, scope: scopes.join(' ') });

	if (!body.device_code || !body.user_code || !body.verification_uri) {
		throw new DeviceFlowError(
			body.error === 'device_flow_disabled' ? 'device_flow_disabled' : 'unknown',
			body.error_description ?? body.error ?? 'GitHub did not return a device code.'
		);
	}

	return {
		deviceCode: body.device_code,
		userCode: body.user_code,
		verificationUri: body.verification_uri,
		expiresAt: Date.now() + (body.expires_in ?? 900) * 1000,
		intervalSeconds: body.interval ?? 5
	};
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
	return new Promise((resolve, reject) => {
		if (signal.aborted) {
			reject(new DeviceFlowError('cancelled', 'Sign-in cancelled.'));
			return;
		}

		const timer = setTimeout(() => {
			signal.removeEventListener('abort', onAbort);
			resolve();
		}, ms);
		const onAbort = () => {
			clearTimeout(timer);
			reject(new DeviceFlowError('cancelled', 'Sign-in cancelled.'));
		};

		signal.addEventListener('abort', onAbort, { once: true });
	});
}

/** Poll until the user approves the code on github.com, then return the access token. */
export async function pollDeviceToken(
	app: PluginAppApi,
	clientId: string,
	code: DeviceCode,
	signal: AbortSignal
): Promise<{ accessToken: string; scopes: string[] }> {
	let intervalSeconds = code.intervalSeconds;

	while (Date.now() < code.expiresAt) {
		await wait(intervalSeconds * 1000, signal);

		const body = await postForm<{ access_token?: string; scope?: string }>(
			app,
			ACCESS_TOKEN_URL,
			{ client_id: clientId, device_code: code.deviceCode, grant_type: DEVICE_GRANT_TYPE }
		);

		if (body.access_token) {
			return {
				accessToken: body.access_token,
				scopes: (body.scope ?? '').split(/[ ,]+/).filter(Boolean)
			};
		}

		switch (body.error) {
			case 'authorization_pending':
				continue;
			case 'slow_down':
				intervalSeconds += SLOW_DOWN_STEP_SECONDS;
				continue;
			case 'expired_token':
			case 'access_denied':
				throw new DeviceFlowError(body.error, body.error_description ?? body.error);
			default:
				throw new DeviceFlowError(
					'unknown',
					body.error_description ?? body.error ?? 'GitHub sign-in failed.'
				);
		}
	}

	throw new DeviceFlowError('expired_token', 'The GitHub sign-in code expired.');
}
