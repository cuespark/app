/** TEMPORARY diagnostics, written by the app to AppData/logs/debug-trace.log. */
export function trace(message: string, data?: unknown): void {
	(globalThis as { __cuesparkTrace?: (scope: string, message: string, data?: unknown) => void })
		.__cuesparkTrace?.('tts', message, data);
}
