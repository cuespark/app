import type {
	SpeechConfig,
	SpeechDownloadOptions,
	SpeechDownloadProgress,
	SpeechInputDevice,
	SpeechLevel,
	SpeechModelInfo,
	SpeechRuntimeInfo,
	SpeechStatus,
	SpeechTranscript
} from './types';
import type { UnlistenFn } from '@tauri-apps/api/event';

import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

const STOPPED: SpeechStatus = {
	state: 'stopped',
	continuous: false,
	pushToTalk: false,
	modelId: null,
	deviceName: null,
	error: null,
	warning: null
};

function abortError(): Error {
	return Object.assign(new Error('Download cancelled'), { name: 'AbortError' });
}

/**
 * Local speech recognition (whisper.cpp, running in the Tauri backend).
 * Keeps all Tauri usage in the app layer; plugins use `app.speech`.
 */
export class Speech {
	status = $state.raw<SpeechStatus>(STOPPED);

	#statusListeners = new Set<(status: SpeechStatus) => void>();
	#transcriptListeners = new Set<(transcript: SpeechTranscript) => void>();
	#levelListeners = new Set<(level: SpeechLevel) => void>();
	#ready: Promise<void> | null = null;
	#unlisten: UnlistenFn[] = [];

	/** Subscribes to backend events once; also picks up a session that survived a reload. */
	#ensureListeners(): Promise<void> {
		this.#ready ??= (async () => {
			this.#unlisten.push(
				await listen<SpeechStatus>('speech-status', (event) =>
					this.#setStatus(event.payload)
				),
				await listen<SpeechTranscript>('speech-transcript', (event) => {
					for (const listener of this.#transcriptListeners) {
						listener(event.payload);
					}
				}),
				await listen<SpeechLevel>('speech-level', (event) => {
					for (const listener of this.#levelListeners) {
						listener(event.payload);
					}
				})
			);
			this.#setStatus(await invoke<SpeechStatus>('speech_get_status'));
		})();
		return this.#ready;
	}

	#setStatus(status: SpeechStatus): void {
		this.status = status;
		for (const listener of this.#statusListeners) {
			listener(status);
		}
	}

	onStatusChange(handler: (status: SpeechStatus) => void): () => void {
		void this.#ensureListeners();
		this.#statusListeners.add(handler);
		handler(this.status);
		return () => {
			this.#statusListeners.delete(handler);
		};
	}

	onTranscript(handler: (transcript: SpeechTranscript) => void): () => void {
		void this.#ensureListeners();
		this.#transcriptListeners.add(handler);
		return () => {
			this.#transcriptListeners.delete(handler);
		};
	}

	/** Microphone level about ten times a second, only sent while someone listens. */
	onLevel(handler: (level: SpeechLevel) => void): () => void {
		void this.#ensureListeners();
		this.#levelListeners.add(handler);
		if (this.#levelListeners.size === 1) {
			void invoke('speech_set_level_events', { enabled: true });
		}
		return () => {
			if (this.#levelListeners.delete(handler) && this.#levelListeners.size === 0) {
				void invoke('speech_set_level_events', { enabled: false });
			}
		};
	}

	getRuntimeInfo(): Promise<SpeechRuntimeInfo> {
		return invoke<SpeechRuntimeInfo>('speech_get_runtime_info');
	}

	listModels(): Promise<SpeechModelInfo[]> {
		return invoke<SpeechModelInfo[]>('speech_list_models');
	}

	listInputDevices(): Promise<SpeechInputDevice[]> {
		return invoke<SpeechInputDevice[]>('speech_list_input_devices');
	}

	downloadRuntime(options?: SpeechDownloadOptions): Promise<void> {
		return this.#download('runtime', 'speech_download_runtime', {}, options);
	}

	downloadModel(modelId: string, options?: SpeechDownloadOptions): Promise<void> {
		return this.#download(`model:${modelId}`, 'speech_download_model', { modelId }, options);
	}

	deleteModel(modelId: string): Promise<void> {
		return invoke('speech_delete_model', { modelId });
	}

	async #download(
		downloadId: string,
		command: string,
		args: Record<string, unknown>,
		options: SpeechDownloadOptions = {}
	): Promise<void> {
		const { onProgress, signal } = options;
		if (signal?.aborted) {
			throw abortError();
		}

		const unlisten = await listen<SpeechDownloadProgress>(
			'speech-download-progress',
			(event) => {
				if (event.payload.downloadId === downloadId) {
					onProgress?.(event.payload);
				}
			}
		);
		const cancel = () => void invoke('speech_cancel_download', { downloadId });
		signal?.addEventListener('abort', cancel, { once: true });

		try {
			await invoke(command, args);
		} catch (error) {
			if (signal?.aborted) {
				throw abortError();
			}
			throw error instanceof Error ? error : new Error(String(error));
		} finally {
			signal?.removeEventListener('abort', cancel);
			unlisten();
		}
	}

	/** Applies settings; a running recognizer reloads only when the model or threads change. */
	async configure(config: SpeechConfig): Promise<SpeechStatus> {
		await this.#ensureListeners();
		return this.#runStatus(invoke<SpeechStatus>('speech_configure', { config }));
	}

	async start(): Promise<SpeechStatus> {
		await this.#ensureListeners();
		return this.#runStatus(invoke<SpeechStatus>('speech_start'));
	}

	async stop(): Promise<SpeechStatus> {
		await this.#ensureListeners();
		return this.#runStatus(invoke<SpeechStatus>('speech_stop'));
	}

	async setContinuous(enabled: boolean): Promise<void> {
		await this.#ensureListeners();
		await this.#runStatus(invoke<SpeechStatus>('speech_set_continuous', { enabled }));
	}

	beginPushToTalk(): Promise<void> {
		return this.#run(invoke('speech_ptt_begin'));
	}

	endPushToTalk(): Promise<void> {
		return this.#run(invoke('speech_ptt_end'));
	}

	/** Tauri rejects with plain strings; plugins get `Error`s. */
	async #run<T>(request: Promise<T>): Promise<T> {
		try {
			return await request;
		} catch (error) {
			throw error instanceof Error ? error : new Error(String(error));
		}
	}

	async #runStatus(request: Promise<SpeechStatus>): Promise<SpeechStatus> {
		const status = await this.#run(request);
		this.#setStatus(status);
		return status;
	}
}
