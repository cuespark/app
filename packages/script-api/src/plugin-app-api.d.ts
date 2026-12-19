/// <reference path="./trigger-data.d.ts" />
/// <reference path="./plugin-apis.d.ts" />
/// <reference path="./index.d.ts" />

declare const BaseDirectory: {
	readonly Audio: 1;
	readonly Cache: 2;
	readonly Config: 3;
	readonly Data: 4;
	readonly LocalData: 5;
	readonly Document: 6;
	readonly Download: 7;
	readonly Picture: 8;
	readonly Public: 9;
	readonly Video: 10;
	readonly Resource: 11;
	readonly Temp: 12;
	readonly AppConfig: 13;
	readonly AppData: 14;
	readonly AppLocalData: 15;
	readonly AppCache: 16;
	readonly AppLog: 17;
	readonly Desktop: 18;
	readonly Executable: 19;
	readonly Font: 20;
	readonly Home: 21;
	readonly Runtime: 22;
	readonly Template: 23;
};
type BaseDirectory = (typeof BaseDirectory)[keyof typeof BaseDirectory];

declare const SeekMode: { readonly Start: 0; readonly Current: 1; readonly End: 2 };
type SeekMode = (typeof SeekMode)[keyof typeof SeekMode];

type UnlistenFn = () => void;
type UnwatchFn = () => void;
type TranslationKey = string;
type HandlerDefinition = unknown;
type TriggerDefinition = unknown;
type AuthSendOptions = { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown; signal?: AbortSignal };
type PluginSettingsContext = unknown;
type PluginMigration = unknown;
type SettingsFieldValue = string | number | boolean;
type ConfirmOptions = { title?: string; description?: string; confirmLabel?: string; cancelLabel?: string; variant?: string };
type FileSystemFilter = { name: string; extensions: string[] };
type FileSystemSelectOptions = { type: 'file' | 'folder'; filters?: FileSystemFilter[] };
type CreateOptions = { baseDir?: BaseDirectory };
type OpenOptions = { read?: boolean; write?: boolean; append?: boolean; truncate?: boolean; create?: boolean; createNew?: boolean; mode?: number; baseDir?: BaseDirectory };
type CopyFileOptions = { fromPathBaseDir?: BaseDirectory; toPathBaseDir?: BaseDirectory };
type MkdirOptions = { mode?: number; recursive?: boolean; baseDir?: BaseDirectory };
type ReadDirOptions = { baseDir?: BaseDirectory };
type ReadFileOptions = { baseDir?: BaseDirectory; encoding?: string };
type RemoveOptions = { recursive?: boolean; baseDir?: BaseDirectory };
type RenameOptions = { oldPathBaseDir?: BaseDirectory; newPathBaseDir?: BaseDirectory };
type StatOptions = { baseDir?: BaseDirectory };
type TruncateOptions = { baseDir?: BaseDirectory };
type WriteFileOptions = { append?: boolean; create?: boolean; createNew?: boolean; mode?: number; baseDir?: BaseDirectory };
type WatchOptions = { recursive?: boolean; baseDir?: BaseDirectory };
type DebouncedWatchOptions = WatchOptions & { delayMs?: number };
type ExistsOptions = { baseDir?: BaseDirectory };
type WatchEventKindAccess = { kind: 'any' } | { kind: 'close'; mode: 'any' | 'execute' | 'read' | 'write' | 'other' } | { kind: 'open'; mode: 'any' | 'execute' | 'read' | 'write' | 'other' } | { kind: 'other' };
type WatchEventKindCreate = { kind: 'any' } | { kind: 'file' } | { kind: 'folder' } | { kind: 'other' };
type WatchEventKindModify = { kind: 'any' } | { kind: 'data'; mode: 'any' | 'size' | 'content' | 'other' } | { kind: 'metadata'; mode: 'any' | 'access-time' | 'write-time' | 'permissions' | 'ownership' | 'extended' | 'other' } | { kind: 'rename'; mode: 'any' | 'to' | 'from' | 'both' | 'other' } | { kind: 'other' };
type WatchEventKindRemove = { kind: 'any' } | { kind: 'file' } | { kind: 'folder' } | { kind: 'other' };
type WatchEventKind = 'any' | { access: WatchEventKindAccess } | { create: WatchEventKindCreate } | { modify: WatchEventKindModify } | { remove: WatchEventKindRemove } | 'other';
type WatchEvent = { type: WatchEventKind; paths: string[]; attrs: unknown };
type DirEntry = { name: string; isDirectory: boolean; isFile: boolean; isSymlink: boolean };
type FileInfo = { isFile: boolean; isDirectory: boolean; isSymlink: boolean; size: number; mtime: Date | null; atime: Date | null; birthtime: Date | null; readonly: boolean; fileAttributes: number | null; dev: number | null; ino: number | null; mode: number | null; nlink: number | null; uid: number | null; gid: number | null; rdev: number | null; blksize: number | null; blocks: number | null };
type FileHandle = { read(buffer: Uint8Array): Promise<number | null>; seek(offset: number, whence: SeekMode): Promise<number>; stat(): Promise<FileInfo>; truncate(len?: number): Promise<void>; write(data: Uint8Array): Promise<number>; close(): Promise<void> };
type MenuItemChild = { path: string; title?: TranslationKey | string; isDisabled?: boolean | (() => boolean); onClick?: () => void };
type MenuItemLink = { kind?: 'item'; path: string; title?: TranslationKey | string; icon: string; children?: MenuItemChild[]; isGroupOnly?: boolean; isDisabled?: boolean | (() => boolean); onClick?: () => void; fromPlugin?: boolean };
type Modal = { id: string; title: string; size: "sm" | "md" | "lg" | "full"; description?: string; content: unknown; props: Record<string, unknown>; contentHost: "app" | "plugin"; onClose?: () => void; isOpen: boolean; open(): void; close(): void };
type ModalProps = { id: string; title: string; description?: string; size?: "sm" | "md" | "lg" | "full"; content: unknown; props?: Record<string, unknown>; contentHost?: "app" | "plugin"; onClose?: () => void };
type OAuthStartOptions = { ports?: number[]; response?: unknown };
type ActionEditorRecord = Omit<NewActionRecord, 'id'> & { id?: number };
type ActionEditorChanges = Pick<NewActionRecord, 'name' | 'group' | 'triggers' | 'handlers'>;
type ActionEditorContext = { getRecord(): ActionEditorRecord; apply(changes: ActionEditorChanges): void; close(): void };
type ActionEditorActionDefinition = { id: string; label: string; icon?: string; isAvailable?: (record: ActionEditorRecord) => boolean; run: (context: ActionEditorContext) => void | Promise<void> };
type ToastVariant = 'default' | 'success' | 'error' | 'warning';
type ToastCreateProps = { id?: string; title: string; description?: string; variant?: ToastVariant; duration?: number; content?: unknown; props?: Record<string, unknown> };
type ToastItem = { id: string; title: string; description?: string; variant: ToastVariant; duration?: number };
type CommandRecord = { id: string; name: string; group: string; groupSortOrder: number; sortOrder: number; commandNames: string[]; handlers: unknown[]; sources: unknown[]; permissions: unknown; cooldownGlobalMs: number | null; cooldownUserMs: number | null; enabled: boolean };
type RunProgramOptions = { command: string; workingDirectory?: string; arguments?: string; waitSeconds?: number; environment?: Record<string, string>; hideWindow?: boolean; useShell?: boolean };
type RunProgramResult = { exitCode: number | null; stdout: string; stderr: string; outputLines: string[] };
type LocalTtsRuntimeInfo = { installed: boolean };
type LocalTtsVoiceInfo = { id: string; name: string; language: string; quality: string; installed: boolean };
type ActionQueueDefinition = { id: number; name: string; concurrency: number; maxLength: number | null; sortOrder: number };
type ActionQueueEvent = 'paused' | 'resumed' | 'idle' | 'job_enqueued' | 'job_started' | 'job_completed';
type ActionQueueJobContext = { jobId: string; actionId: number | null; actionName: string };
type ActionQueueEventContext = { queueId: number; queueName: string; pending: number; active: number; paused: boolean; job?: ActionQueueJobContext };
type QueuedActionEntry = { jobId: string; actionId: number | null; actionName: string };
type ActionQueueStats = { pending: number; active: number; paused: boolean; pendingActions: QueuedActionEntry[]; activeActions: QueuedActionEntry[] };
type HotkeyEventContext = { shortcut: string; modifiers: string[]; key: string; state?: 'pressed' | 'released' };
type HotkeyRegisterOptions = { onRelease?: (context: HotkeyEventContext) => void };
type SpeechStatus = { state: 'stopped' | 'starting' | 'running' | 'error'; continuous: boolean; pushToTalk: boolean; modelId: string | null; deviceName: string | null; error: string | null; warning: 'mic-silent' | 'device-fallback' | 'server-restarted' | null };
type SpeechRuntimeInfo = { installed: boolean; version: string; missingDependencies: string[]; vcRedistUrl: string };
type SpeechModelInfo = { id: string; label: string; file: string; sizeBytes: number; tier: string; recommended: boolean; installed: boolean };
type SpeechInputDevice = { id: string; name: string; isDefault: boolean };
type SpeechConfig = { modelId: string; deviceId?: string | null; language?: string; threads?: number; vadSensitivity?: 'low' | 'medium' | 'high'; silenceMs?: number; maxUtteranceMs?: number; partials?: boolean; prompt?: string; pushToTalkPrompt?: string };
type SpeechTranscript = { id: string; text: string; final: boolean; source: 'continuous' | 'push-to-talk'; startedAt: number; durationMs: number; inferenceMs: number; language: string | null; confidence: number | null };
type SpeechLevel = { level: number; peak: number; speaking: boolean };
type SpeechDownloadProgress = { downloadId: string; phase: 'downloading' | 'verifying' | 'extracting' | 'done' | 'cancelled' | 'error'; receivedBytes: number; totalBytes: number; error: string | null };
type SpeechDownloadOptions = { onProgress?: (progress: SpeechDownloadProgress) => void; signal?: AbortSignal };
type HttpRequestOptions = { method?: string; url: string; headers?: Record<string, string>; body?: string; timeoutMs?: number };
type HttpResponse = { status: number; headers: Record<string, string>; body: string; truncated: boolean };
type WebhookRequest = { method: string; path: string; query: Record<string, string>; headers: Record<string, string>; body: string; remoteAddr: string; timestamp: number; respond(response: WebhookResponse): void };
type WebhookListenerResult = { timeoutMs: number } | void;
type WebhookListener = (request: WebhookRequest) => WebhookListenerResult;
type WebhookRegisterOptions = { secret?: string };
type AiUsage = { used: number; limit: number; remaining: number; resetsAt: string };
type AiGenerateTextOptions = { prompt: string; instructions?: string; length?: 'short' | 'medium'; signal?: AbortSignal };
type AiGenerateTextResult = { text: string; usage: AiUsage };
type AiClassifyLabel = { key: string; description?: string };
type AiClassifyOptions = { text: string; labels: AiClassifyLabel[]; instructions?: string; signal?: AbortSignal };
type AiClassifyResult = { label: string | null; confidence: number; usage: AiUsage };
type AiExtractField = { key: string; description?: string; type?: 'string' | 'number' | 'boolean' };
type AiExtractOptions = { text: string; fields: AiExtractField[]; instructions?: string; signal?: AbortSignal };
type AiExtractResult = { values: Record<string, string | number | boolean | null>; usage: AiUsage };
type AiTranslateOptions = { text: string; targetLanguage: string; sourceLanguage?: string; signal?: AbortSignal };
type AiTranslateResult = { text: string; usage: AiUsage };
type ToolbarMetaItem = { icon?: string; label: string };
type ToolbarAction = { id: string; label: string; icon?: string; variant?: 'default' | 'outline' | 'destructive' | 'ghost'; size?: 'default' | 'sm' | 'lg' | 'xs'; disabled?: boolean; onClick: () => void | Promise<void> };
type ToolbarComponent = { id: string; component: unknown; props?: Record<string, unknown> };
type ToolbarSelectAll = { label: string; checked: boolean; onChange: (checked: boolean) => void };
type ToolbarConfig = { meta?: ToolbarMetaItem[]; primaryActions?: ToolbarAction[]; primaryComponents?: ToolbarComponent[]; selectAll?: ToolbarSelectAll | null; actions?: ToolbarAction[] };

/** Opaque Drizzle client returned by {@link PluginAppDbApi.getClient}. */
type PluginDbClient = unknown;

/**
 * Factory registered by the Commands plugin to activate chat command handling.
 * Called when the commands plugin boots or is enabled.
 */
type CommandRuntimeFactory = (app: PluginAppApi) => () => void;

/**
 * Global keyboard shortcuts registered through the Tauri global-shortcut plugin.
 */
interface PluginAppHotkeysApi {
	/**
	 * Register a global shortcut listener. Returns an unsubscribe function.
	 * Pass `onRelease` for push-to-talk: the press then fires once per hold.
	 *
	 * @example
	 * ```ts
	 * const stop = app.hotkeys.register('F13', () => startTalking(), {
	 *   onRelease: () => stopTalking()
	 * });
	 * ```
	 */
	register(
		shortcut: string,
		handler: (context: HotkeyEventContext) => void,
		options?: HotkeyRegisterOptions
	): () => void;

	/** Whether the shortcut is registered by this application. */
	isRegistered(shortcut: string): Promise<boolean>;

	/** Invoke listeners registered for this shortcut (same as a physical key press). */
	trigger(shortcut: string): boolean;
}

/**
 * Action queue runtime and control APIs.
 */
interface PluginAppActionQueuesApi {
	readonly definitions: ActionQueueDefinition[];

	pause(queueId: number): void;

	resume(queueId: number): void;

	stats(queueId: number): ActionQueueStats;

	on(event: ActionQueueEvent, handler: (context: ActionQueueEventContext) => void): () => void;
}

/**
 * Toast notifications shown to the user.
 */
interface PluginAppToastApi {
	/**
	 * Show a transient toast notification.
	 *
	 * @example
	 * ```ts
	 * app.toast.create({
	 *   title: 'Connected',
	 *   description: 'WebSocket connection established.',
	 *   variant: 'success',
	 *   duration: 5000
	 * });
	 * ```
	 */
	create(props: ToastCreateProps): ToastItem;

	/**
	 * Dismiss a toast by id. Toasts auto-dismiss after their duration unless `duration` is `0`.
	 *
	 * @example
	 * ```ts
	 * const toast = app.toast.create({ title: 'Saving…', duration: 0 });
	 * await save();
	 * app.toast.dismiss(toast.id);
	 * ```
	 */
	dismiss(id: string): void;
}

/**
 * Confirmation dialogs that block until the user responds.
 */
interface PluginAppConfirmApi {
	/**
	 * Ask the user to confirm or cancel an action.
	 *
	 * @returns `true` when confirmed, `false` when cancelled.
	 *
	 * @example
	 * ```ts
	 * const confirmed = await app.confirm.ask({
	 *   title: 'Delete connection?',
	 *   description: 'This cannot be undone.'
	 * });
	 * if (confirmed) await deleteConnection();
	 * ```
	 */
	ask(options: ConfirmOptions): Promise<boolean>;
}

/**
 * Modal dialogs with custom Svelte content.
 */
interface PluginAppModalApi {
	/**
	 * Create a modal. Call `open()` on the returned instance to show it.
	 *
	 * Built-in npm plugins can pass Svelte components as `content`.
	 * Zip-installed plugins should use declarative page blocks instead of modals with Svelte content.
	 *
	 * @example
	 * ```ts
	 * const modal = app.modal.create({
	 *   id: 'edit-item',
	 *   title: 'Edit item',
	 *   content: EditItemModal,
	 *   props: { itemId: 'abc' },
	 *   size: 'md' // 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'full'
	 * });
	 * modal.open();
	 * ```
	 */
	create(props: ModalProps): Modal;

	/** Return an existing modal by id, if one was created earlier. */
	get(id: string): Modal | undefined;
}

/**
 * Access other plugins' public APIs.
 */
interface PluginAppPluginsApi {
	/**
	 * Get another plugin's public API by key. Throws if the plugin is missing or has no `api`.
	 *
	 * @example
	 * ```ts
	 * const twitch = app.plugins.get<TwitchPluginApi>('twitch');
	 * await twitch.sendChatMessageAsBot(broadcasterId, 'Hello chat!');
	 * ```
	 */
	get(key: 'ai-actions'): AiActionsPluginApi;
	get(key: 'core'): CorePluginApi;
	get(key: 'discord'): DiscordPluginApi;
	get(key: 'github'): GitHubPluginApi;
	get(key: 'obs'): ObsPluginApi;
	get(key: 'quotes'): QuotesPluginApi;
	get(key: 'rankings'): RankingsPluginApi;
	get(key: 'stream-deck'): StreamDeckPluginApi;
	get(key: 'twitch'): TwitchPluginApi;
	get(key: 'websocket'): WebSocketPluginApi;
	get(key: 'youtube'): YouTubePluginApi;
	get<TApi>(key: string): TApi;

	/**
	 * Get another plugin's public API, or `undefined` when unavailable.
	 *
	 * @example
	 * ```ts
	 * const obs = app.plugins.tryGet<ObsPluginApi>('obs');
	 * if (obs) await obs.connect();
	 * ```
	 */
	tryGet(key: 'ai-actions'): AiActionsPluginApi | undefined;
	tryGet(key: 'core'): CorePluginApi | undefined;
	tryGet(key: 'discord'): DiscordPluginApi | undefined;
	tryGet(key: 'github'): GitHubPluginApi | undefined;
	tryGet(key: 'obs'): ObsPluginApi | undefined;
	tryGet(key: 'quotes'): QuotesPluginApi | undefined;
	tryGet(key: 'rankings'): RankingsPluginApi | undefined;
	tryGet(key: 'stream-deck'): StreamDeckPluginApi | undefined;
	tryGet(key: 'twitch'): TwitchPluginApi | undefined;
	tryGet(key: 'websocket'): WebSocketPluginApi | undefined;
	tryGet(key: 'youtube'): YouTubePluginApi | undefined;
	tryGet<TApi>(key: string): TApi | undefined;

	/**
	 * Read a plugin setting from the in-memory settings form (no save required).
	 * Plugins can read their own settings and `core` settings; other keys throw.
	 * Scripts may read any plugin.
	 *
	 * @example
	 * ```ts
	 * const enabled = app.plugins.getSettingValue('core', 'process-watcher') === true;
	 * ```
	 */
	getSettingValue(pluginKey: string, settingKey: string): SettingsFieldValue | undefined;

	/**
	 * Update a single plugin setting, persist it, and run the plugin's `onSave` hook.
	 * The settings form picks up the new value right away.
	 * Plugins can only update their own settings; scripts may update any plugin.
	 *
	 * @example
	 * ```ts
	 * await app.plugins.setSettingValue('tts', 'elevenlabsApiKey', newKey);
	 * ```
	 */
	setSettingValue(
		pluginKey: string,
		settingKey: string,
		value: SettingsFieldValue
	): Promise<void>;

	/**
	 * Build lifecycle settings context for a plugin (store, getValue, app API).
	 * Only available for the calling plugin's own key, because the store holds secrets.
	 */
	getSettingsContext(pluginKey: string): PluginSettingsContext | undefined;
}

/**
 * Sidebar menu entries registered at runtime.
 */
interface PluginAppMenuApi {
	/**
	 * Add a sidebar menu item owned by a plugin.
	 *
	 * @example
	 * ```ts
	 * app.menu.add({
	 *   path: '/plugins/my-plugin/dashboard',
	 *   title: 'Dashboard',
	 *   icon: 'ri:dashboard-line'
	 * });
	 * ```
	 */
	add(item: MenuItemLink): MenuItemLink;

	/**
	 * Remove a menu item by path.
	 *
	 * @example
	 * ```ts
	 * app.menu.remove('/plugins/my-plugin/dashboard');
	 * ```
	 */
	remove(path: string): void;
}

/**
 * Filesystem access through the app abstraction. Paths are relative to a {@link BaseDirectory} unless absolute.
 */
interface PluginAppFsApi {
	/**
	 * Open a native file or folder picker.
	 *
	 * @example
	 * ```ts
	 * const path = await app.fs.select({ type: 'file', filters: [{ name: 'JSON', extensions: ['json'] }] });
	 * ```
	 */
	select(options: FileSystemSelectOptions): Promise<string | null>;

	/**
	 * Open a native save dialog and return the chosen path, or `null` if cancelled.
	 *
	 * @example
	 * ```ts
	 * const path = await app.fs.save({
	 *   defaultPath: 'commands.json',
	 *   filters: [{ name: 'JSON', extensions: ['json'] }]
	 * });
	 * ```
	 */
	save(options?: FileSystemSaveOptions): Promise<string | null>;

	/** Join path segments using the platform separator. */
	join(...paths: string[]): Promise<string>;
	/**
	 * Create a file and return a handle for reading or writing.
	 *
	 * @example
	 * ```ts
	 * const handle = await app.fs.create('data.bin', { baseDir: BaseDirectory.AppData });
	 * await handle.write(new Uint8Array([1, 2, 3]));
	 * await handle.close();
	 * ```
	 */
	create(path: string | URL, options?: CreateOptions): Promise<FileHandle>;

	/**
	 * Open a file handle for reading, writing, or both.
	 *
	 * @example
	 * ```ts
	 * const handle = await app.fs.open('log.txt', {
	 *   baseDir: BaseDirectory.AppData,
	 *   read: true,
	 *   append: true
	 * });
	 * ```
	 */
	open(path: string | URL, options?: OpenOptions): Promise<FileHandle>;

	/**
	 * Copy a file from one path to another.
	 *
	 * @example
	 * ```ts
	 * await app.fs.copyFile('backup.json', 'backup-old.json', {
	 *   fromPathBaseDir: BaseDirectory.AppData,
	 *   toPathBaseDir: BaseDirectory.AppData
	 * });
	 * ```
	 */
	copyFile(
		fromPath: string | URL,
		toPath: string | URL,
		options?: CopyFileOptions
	): Promise<void>;

	/**
	 * Create a directory.
	 *
	 * @example
	 * ```ts
	 * await app.fs.mkdir('cache', { baseDir: BaseDirectory.AppData, recursive: true });
	 * ```
	 */
	mkdir(path: string | URL, options?: MkdirOptions): Promise<void>;

	/**
	 * Read directory entries.
	 *
	 * @example
	 * ```ts
	 * const entries = await app.fs.readDir('.', { baseDir: BaseDirectory.AppData });
	 * ```
	 */
	readDir(path: string | URL, options?: ReadDirOptions): Promise<DirEntry[]>;

	/** Read a file as bytes. */
	readFile(path: string | URL, options?: ReadFileOptions): Promise<Uint8Array>;

	/**
	 * Read a file as UTF-8 text.
	 *
	 * @example
	 * ```ts
	 * const json = await app.fs.readTextFile('settings.json', { baseDir: BaseDirectory.AppData });
	 * ```
	 */
	readTextFile(path: string | URL, options?: ReadFileOptions): Promise<string>;

	/** Read a file line-by-line. */
	readTextFileLines(
		path: string | URL,
		options?: ReadFileOptions
	): Promise<AsyncIterableIterator<string>>;

	/**
	 * Delete a file or directory.
	 *
	 * @example
	 * ```ts
	 * await app.fs.remove('cache/temp.json', { baseDir: BaseDirectory.AppData });
	 * ```
	 */
	remove(path: string | URL, options?: RemoveOptions): Promise<void>;

	/** Rename or move a file. */
	rename(oldPath: string | URL, newPath: string | URL, options?: RenameOptions): Promise<void>;

	/** Get file metadata. */
	stat(path: string | URL, options?: StatOptions): Promise<FileInfo>;

	/** Get symlink metadata without following links. */
	lstat(path: string | URL, options?: StatOptions): Promise<FileInfo>;

	/** Truncate a file to a length. */
	truncate(path: string | URL, len?: number, options?: TruncateOptions): Promise<void>;

	/** Write bytes to a file. */
	writeFile(
		path: string | URL,
		data: Uint8Array | ReadableStream<Uint8Array>,
		options?: WriteFileOptions
	): Promise<void>;

	/**
	 * Write UTF-8 text to a file.
	 *
	 * @example
	 * ```ts
	 * await app.fs.writeTextFile('settings.json', JSON.stringify(data), {
	 *   baseDir: BaseDirectory.AppData,
	 *   create: true
	 * });
	 * ```
	 */
	writeTextFile(path: string | URL, data: string, options?: WriteFileOptions): Promise<void>;

	/**
	 * Check whether a path exists.
	 *
	 * @example
	 * ```ts
	 * if (await app.fs.exists('settings.json', { baseDir: BaseDirectory.AppData })) { ... }
	 * ```
	 */
	exists(path: string | URL, options?: ExistsOptions): Promise<boolean>;

	/** Watch paths with debounced callbacks. */
	watch(
		paths: string | string[] | URL | URL[],
		callback: (event: WatchEvent) => void,
		options?: DebouncedWatchOptions
	): Promise<UnwatchFn>;

	/** Watch paths with immediate callbacks. */
	watchImmediate(
		paths: string | string[] | URL | URL[],
		callback: (event: WatchEvent) => void,
		options?: WatchOptions
	): Promise<UnwatchFn>;

	/** Return file size in bytes. */
	size(path: string | URL): Promise<number>;
}

/**
 * Application lifecycle events (start/exit).
 */
interface PluginAppLifecycleApi {
	/** Whether the app has finished booting and emitted the started event. */
	readonly started: boolean;

	/** Subscribe to app-started events. Returns an unsubscribe function. */
	onStarted(handler: (context: AppLifecycleContext) => void): () => void;

	/**
	 * Subscribe to app-exit events. Returns an unsubscribe function.
	 *
	 * The handler may return a promise; the window stays open until all exit
	 * handlers settle, allowing async cleanup (flush stores, disconnect, etc.).
	 */
	onExit(handler: (context: AppLifecycleContext) => void | Promise<void>): () => void;

	/** Build a lifecycle context for the given event. */
	getContext(event: AppLifecycleEvent): AppLifecycleContext;
}

/**
 * OS process lifecycle events (start/stop).
 */
interface PluginAppProcessApi {
	/** Whether the Rust process watcher is currently polling. */
	readonly running: boolean;

	/**
	 * Start or stop the OS process watcher.
	 *
	 * @example
	 * ```ts
	 * await app.process.sync(getValue('process-watcher') === true);
	 * ```
	 */
	sync(enabled: boolean): Promise<void>;

	/** Subscribe to process-started events. Returns an unsubscribe function. */
	onStarted(handler: (context: ProcessEventContext) => void): () => void;

	/** Subscribe to process-stopped events. Returns an unsubscribe function. */
	onStopped(handler: (context: ProcessEventContext) => void): () => void;

	/**
	 * Run an external program, script, or shell command.
	 *
	 * @example
	 * ```ts
	 * const result = await app.process.run({
	 *   command: 'C:\\Tools\\node.exe',
	 *   workingDirectory: 'C:\\Scripts',
	 *   arguments: 'hello.js {user}',
	 *   waitSeconds: 5
	 * });
	 * ```
	 */
	run(options: RunProgramOptions): Promise<RunProgramResult>;
}

/**
 * Local media file helpers (duration probing, etc.).
 */
interface PluginAppMediaApi {
	/** Returns the duration of a local video/audio file in milliseconds, or null when unknown. */
	getFileDurationMs(filePath: string): Promise<number | null>;
}

/**
 * Lightweight network reachability checks that avoid noisy browser WebSocket errors.
 */
interface PluginAppNetworkApi {
	/** Returns whether a TCP port accepts connections on the given host. */
	isTcpPortReachable(host: string, port: number, timeoutMs?: number): Promise<boolean>;
}

/**
 * Outbound HTTP requests, sent from the app backend so they aren't subject to webview CORS.
 */
interface PluginAppHttpApi {
	/**
	 * Send a request. Rejects on network errors; HTTP error statuses resolve with their status.
	 *
	 * @example
	 * ```ts
	 * const response = await app.http.request({ method: 'POST', url, body: JSON.stringify(data) });
	 * if (response.status >= 400) console.warn(response.body);
	 * ```
	 */
	request(options: HttpRequestOptions): Promise<HttpResponse>;
}

/**
 * AI tasks on the Cuespark cloud. Every call spends the signed-in user's daily AI credits
 * (classify 1, extract 1, generate text 2, translate ≈1 per 1000 characters), so only call it in
 * response to something the user set up.
 * Methods reject with an `Error` whose `code` says why, for example `'quota-exceeded'`.
 */
interface PluginAppAiApi {
	/** Whether AI calls can succeed: signed in to Cuespark with an active subscription. */
	readonly available: boolean;

	/** Last known AI credits of the signed-in user, or `null` before the first call. */
	readonly usage: AiUsage | null;

	/**
	 * Write short, stream-safe text: one or two sentences by default, without markdown.
	 *
	 * @example
	 * ```ts
	 * const { text } = await app.ai.generateText({
	 *   prompt: `Write a short welcome for ${user}, who just followed.`,
	 *   instructions: 'Playful, in Dutch'
	 * });
	 * ```
	 */
	generateText(options: AiGenerateTextOptions): Promise<AiGenerateTextResult>;

	/**
	 * Pick the label that best matches a text, or `null` when none clearly applies.
	 * The text is treated as data, so chat messages can't steer the result.
	 *
	 * @example
	 * ```ts
	 * const { label, confidence } = await app.ai.classify({
	 *   text: message,
	 *   labels: [
	 *     { key: 'schedule', description: 'Asks when the next stream is' },
	 *     { key: 'setup', description: 'Asks about hardware or software' }
	 *   ]
	 * });
	 * ```
	 */
	classify(options: AiClassifyOptions): Promise<AiClassifyResult>;

	/**
	 * Pull named values out of a text, for example a song title and artist from a request.
	 * Every requested key is in `values`; it is `null` when the text doesn't say. The text is
	 * treated as data, so it can't steer the result.
	 *
	 * @example
	 * ```ts
	 * const { values } = await app.ai.extract({
	 *   text: message,
	 *   fields: [
	 *     { key: 'title', description: 'Song title' },
	 *     { key: 'artist', description: 'Artist or band' }
	 *   ]
	 * });
	 * ```
	 */
	extract(options: AiExtractOptions): Promise<AiExtractResult>;

	/**
	 * Translate short text such as a caption line. Charged by characters, about one credit per
	 * 1000 characters, so a long stream of captions stays cheap.
	 *
	 * @example
	 * ```ts
	 * const { text } = await app.ai.translate({ text: caption, targetLanguage: 'en', sourceLanguage: 'nl' });
	 * ```
	 */
	translate(options: AiTranslateOptions): Promise<AiTranslateResult>;

	/** Fetch today's AI credits. Resolves `null` when AI isn't available to the user. */
	getUsage(): Promise<AiUsage | null>;

	/**
	 * Subscribe to AI credit changes. Invoked immediately with the last known usage.
	 * Returns an unsubscribe function.
	 */
	onUsageChange(handler: (usage: AiUsage | null) => void): () => void;
}

/**
 * Audio playback helpers.
 */
interface PluginAppAudioPlayOptions {
	/** Optional session id used to stop this playback via {@link PluginAppAudioApi.stop}. */
	sessionId?: string;
}

/**
 * Audio playback helpers.
 */
interface PluginAppAudioApi {
	/**
	 * Play audio from a blob. Volume is clamped between `0` and `2` (`1` = 100%).
	 *
	 * @example
	 * ```ts
	 * const blob = await fetch('/sounds/alert.mp3').then((r) => r.blob());
	 * await app.audio.play(blob, 0.8);
	 * ```
	 */
	play(blob: Blob, volume?: number, options?: PluginAppAudioPlayOptions): Promise<void>;
	/**
	 * Play audio from a file path. The file is read and decoded in the app layer.
	 * Prefer this over `play` for local files to avoid loading large files into memory.
	 */
	playFile(path: string, volume?: number, options?: PluginAppAudioPlayOptions): Promise<void>;
	/** Stop the active playback for the given session id. No-op when nothing is playing. */
	stop(sessionId: string): Promise<void>;
}

/**
 * Authenticated cloud user media (`user_files` in PocketBase).
 */
interface PluginAppUserFileRecord {
	id: string;
	/** Host-independent /api/files path — use resolveUrl for an absolute URL. */
	url: string;
	size: number;
	mimeType: string;
	originalName: string;
	createdAt: string | null;
}

interface PluginAppUserFilesQuota {
	usedBytes: number;
	maxStorageBytes: number;
	maxFileBytes: number;
	planKey: string;
	planName: string;
}

interface PluginAppUserFilesListOptions {
	mimePrefix?: string;
	extensions?: string[];
}

interface PluginAppUserFilesUploadOptions {
	originalName: string;
}

interface PluginAppUserFilesApi {
	/** True for relative PocketBase /api/files paths or absolute file URLs. */
	isCloudUrl(value: string | null | undefined): boolean;
	/**
	 * True when this device keeps an offline mirror of cloud files and prefers
	 * local filesystem paths at playback (device setting, default off).
	 */
	isOfflineMirrorEnabled(): boolean;
	/**
	 * Resolve a stored cloud file ref to an absolute URL on the current PocketBase host.
	 * Appends a cached `?token=` when available (protected `user_files`).
	 */
	resolveUrl(value: string): string;
	/** Absolute protected-file URL with a fresh (or cached) file token. */
	resolveAuthenticatedUrl(value: string): Promise<string>;
	/**
	 * When offline mirror is enabled: absolute filesystem path (downloads on demand).
	 * Falls back to an authenticated cloud URL if the local cache/download fails.
	 * When disabled: authenticated cloud URL for cloud refs, or the original local path.
	 */
	resolveLocalPath(value: string): Promise<string>;
	/**
	 * Sync lookup of a mirrored absolute path confirmed on disk, or `null` when
	 * not cached yet / missing from disk.
	 */
	getCachedPath(value: string): string | null;
	/**
	 * Background reconcile of the full cloud library onto local disk (no-op when mirror is off).
	 * Pass `{ notify: true }` to show the offline-sync progress toast.
	 */
	syncCache(options?: { notify?: boolean }): Promise<void>;
	/** List the signed-in user's cloud files (optional mime/extension filters). */
	list(options?: PluginAppUserFilesListOptions): Promise<PluginAppUserFileRecord[]>;
	/** Upload a file/blob; requires auth + entitled subscription within plan limits. */
	upload(
		file: File | Blob,
		options: PluginAppUserFilesUploadOptions
	): Promise<PluginAppUserFileRecord>;
	/** Delete one of the signed-in user's cloud files. */
	remove(id: string): Promise<void>;
	/** Current plan quota usage, or `null` when signed out / no active plan. */
	getQuota(): Promise<PluginAppUserFilesQuota | null>;
	/** Download a private cloud file via a token URL (no Authorization header). */
	fetchBlob(url: string): Promise<Blob>;
	/** Open the app cloud file picker modal; resolves `null` when cancelled. */
	pick(options?: PluginAppUserFilesListOptions): Promise<PluginAppUserFileRecord | null>;
}

type PluginAppRecordChange =
	| { type: 'create' | 'update'; collection: string; id: string; data: Record<string, unknown> }
	| { type: 'delete'; collection: string; id: string };

/**
 * Synced per-record collection for a single plugin domain (commands, quotes, …).
 * Backed by local SQLite and cloud-synced for entitled accounts.
 */
interface PluginAppRecordCollectionApi {
	list<T extends Record<string, unknown> = Record<string, unknown>>(): Promise<
		Array<T & { id: string }>
	>;
	get<T extends Record<string, unknown> = Record<string, unknown>>(
		id: string
	): Promise<(T & { id: string }) | undefined>;
	create<T extends Record<string, unknown> = Record<string, unknown>>(
		data: T & { id?: string }
	): Promise<T & { id: string }>;
	update<T extends Record<string, unknown> = Record<string, unknown>>(
		id: string,
		data: Partial<T>
	): Promise<T & { id: string }>;
	delete(id: string): Promise<void>;
	onChange(listener: (change: PluginAppRecordChange) => void): () => void;
}

interface PluginAppRecordsApi {
	/**
	 * Open a named collection scoped to the calling plugin.
	 *
	 * @example
	 * ```ts
	 * const commands = app.records.open<CommandRecord>('commands');
	 * await commands.create({ name: 'Hello', … });
	 * ```
	 */
	open<T extends Record<string, unknown> = Record<string, unknown>>(
		collection: string
	): PluginAppRecordCollectionApi;
}

/**
 * Local speech recognition (whisper.cpp in the app backend). Audio never leaves the PC.
 * Download the runtime and a model first, then `configure` and `start`.
 */
interface PluginAppSpeechApi {
	/** Current state; use `onStatusChange` in plugin views. */
	readonly status: SpeechStatus;

	/** Invoked immediately with the current status, then on every change. */
	onStatusChange(handler: (status: SpeechStatus) => void): () => void;

	getRuntimeInfo(): Promise<SpeechRuntimeInfo>;
	listModels(): Promise<SpeechModelInfo[]>;
	listInputDevices(): Promise<SpeechInputDevice[]>;

	/**
	 * Download the whisper.cpp runtime (about 9 MB). Verified with SHA-256.
	 *
	 * @example
	 * ```ts
	 * const controller = new AbortController();
	 * await app.speech.downloadRuntime({
	 *   onProgress: (p) => console.log(p.phase, p.receivedBytes, p.totalBytes),
	 *   signal: controller.signal
	 * });
	 * ```
	 */
	downloadRuntime(options?: SpeechDownloadOptions): Promise<void>;
	/** Download a model from `listModels` (30 MB to 900 MB). Verified with SHA-256. */
	downloadModel(modelId: string, options?: SpeechDownloadOptions): Promise<void>;
	deleteModel(modelId: string): Promise<void>;

	/**
	 * Apply settings. A running recognizer only reloads when the model or threads change.
	 *
	 * @example
	 * ```ts
	 * await app.speech.configure({ modelId: 'small-q5_1', language: 'nl' });
	 * await app.speech.start();
	 * await app.speech.setContinuous(true);
	 * ```
	 */
	configure(config: SpeechConfig): Promise<SpeechStatus>;
	/** Load the model and open the microphone. */
	start(): Promise<SpeechStatus>;
	/** Close the microphone and unload the model. */
	stop(): Promise<SpeechStatus>;
	/** Continuous listening: every utterance becomes a transcript (captions, wake word). */
	setContinuous(enabled: boolean): Promise<void>;
	/** Start a push-to-talk utterance; its transcript has `source: 'push-to-talk'`. */
	beginPushToTalk(): Promise<void>;
	/** End the push-to-talk utterance (it ends on its own after 30 seconds). */
	endPushToTalk(): Promise<void>;

	/** Recognized speech, interim (`final: false`) and final. */
	onTranscript(handler: (transcript: SpeechTranscript) => void): () => void;
	/** Microphone level about ten times a second, for a meter. */
	onLevel(handler: (level: SpeechLevel) => void): () => void;
}

/**
 * App-owned bridge to the local (Piper) TTS runtime. Keeps Tauri command
 * invocation in the app layer so plugins stay platform-agnostic.
 */
interface PluginAppLocalTtsApi {
	/** List all known local voices (installed and downloadable). */
	listVoices(): Promise<LocalTtsVoiceInfo[]>;

	/** Whether the local TTS runtime is installed. */
	getRuntimeInfo(): Promise<LocalTtsRuntimeInfo>;

	/** Download and install the local TTS runtime. */
	downloadRuntime(): Promise<void>;

	/** Download and install a specific voice. */
	downloadVoice(voiceId: string): Promise<void>;

	/** Delete a downloaded voice. */
	deleteVoice(voiceId: string): Promise<void>;

	/** Synthesize speech as WAV bytes for the given voice and text. */
	synthesize(voiceId: string, text: string): Promise<Uint8Array>;
}

/**
 * Translations for plugin UI and runtime messages.
 */
interface PluginAppI18nApi {
	/** Reactive translation function for Svelte components. */
	t: (key: TranslationKey, params?: Record<string, string | number | null | undefined>) => string;

	/** Non-reactive translation helper for TypeScript modules. */
	translate(
		key: TranslationKey,
		params?: Record<string, string | number | null | undefined>
	): string;
}

/**
 * Plugin database migration registration.
 */
interface PluginAppDbApi {
	/**
	 * Register SQLite migrations to run on app startup for this plugin key.
	 * `pluginKey` must be the calling plugin's own key.
	 *
	 * @example
	 * ```ts
	 * app.db.registerMigrations('my-plugin', [
	 *   async (sqlite) => {
	 *     await sqlite.execute('CREATE TABLE IF NOT EXISTS my_plugin_items (id INTEGER PRIMARY KEY)');
	 *   }
	 * ]);
	 * ```
	 */
	registerMigrations(pluginKey: string, migrations: PluginMigration[]): void;

	/**
	 * Return the shared Drizzle database client.
	 * Only use this when the plugin registers its own SQLite tables via {@link registerMigrations}.
	 */
	getClient(): PluginDbClient;
}

/**
 * User-configured action runtime.
 */
interface PluginAppActionsApi {
	/**
	 * Deactivate and reactivate all enabled actions. Useful after plugin settings change trigger/handler availability.
	 *
	 * @example
	 * ```ts
	 * onSave: async ({ app }) => {
	 *   app.actions.reactivateAll();
	 * }
	 * ```
	 */
	reactivateAll(): void;

	/** Whether any enabled action uses a Process Started or Process Stopped trigger. */
	hasEnabledProcessTrigger(): boolean;

	/**
	 * Run a stored action by database id with trigger context.
	 *
	 * @returns `true` when the action ran successfully.
	 *
	 * @example
	 * ```ts
	 * app.actions.runById(42, { trigger: 'manual', data: {} });
	 * ```
	 */
	runById(id: number, context: HandlerTriggerContext): boolean;

	/** Find a registered action handler definition by id. */
	findHandler(id: string): HandlerDefinition | undefined;

	/** Return all registered action handler definitions. */
	getHandlers(): HandlerDefinition[];

	/** Find a registered trigger definition by id. */
	findTrigger(id: string): TriggerDefinition | undefined;

	/** Return all registered trigger definitions. */
	getTriggers(): TriggerDefinition[];

	/**
	 * Open the action editor with an unsaved draft. Nothing is stored until the user saves;
	 * the saved action is user-owned (no `ownerPluginKey`). `onSaved` runs once with the stored
	 * record when the user saves the draft.
	 *
	 * @example
	 * ```ts
	 * app.actions.openDraft(
	 *   { name: 'Hug command', triggers: [...], handlers: [...] },
	 *   { onSaved: (record) => console.log('published', record.id) }
	 * );
	 * ```
	 */
	openDraft(
		input: Omit<NewActionRecord, 'id'>,
		options?: { onSaved?: (record: ActionRecord) => void }
	): void;

	/**
	 * Add a button to the action editor header. `run` gets the editor's current form state
	 * and can replace it; the user still saves. Removed when the plugin is disabled, so call
	 * it from `onReady`. Returns a function that removes the button.
	 *
	 * @example
	 * ```ts
	 * app.actions.registerEditorAction({
	 *   id: 'my-plugin:sort-handlers',
	 *   label: 'Sort handlers',
	 *   run: (editor) => {
	 *     const record = editor.getRecord();
	 *     editor.apply({ ...record, handlers: sortHandlers(record.handlers) });
	 *   }
	 * });
	 * ```
	 */
	registerEditorAction(definition: ActionEditorActionDefinition): () => void;

	/**
	 * Open the editor for a stored action, optionally with replaced, unsaved content
	 * (Cancel restores the stored action). Returns `false` when no action has this id.
	 */
	openEditor(id: number, options?: { changes?: ActionEditorChanges }): boolean;

	/**
	 * Create a user-configured action record.
	 *
	 * @example
	 * ```ts
	 * await app.actions.create({
	 *   name: 'Points on follow',
	 *   group: pluginKey,
	 *   enabled: false,
	 *   triggers: [...],
	 *   handlers: [...]
	 * });
	 * ```
	 */
	create(input: NewActionRecord, options?: { ownerPluginKey?: string }): Promise<ActionRecord>;

	/**
	 * Update an existing action by database id. The action keeps its current owner
	 * unless `ownerPluginKey` is given, so a plugin can fix up a user's action without taking it over.
	 */
	update(
		id: number,
		input: Omit<NewActionRecord, 'id'>,
		options?: { ownerPluginKey?: string }
	): Promise<ActionRecord>;

	/** Delete an action by database id. */
	delete(id: number): Promise<void>;

	/** Delete all actions owned by a plugin. */
	deleteByOwner(ownerPluginKey: string): Promise<number>;

	/** Return all configured actions as records. */
	getSnapshot(): ActionRecord[];
}

/**
 * Inbound WebSocket API server — plugins register methods and emit events for remote clients.
 */
interface PluginAppApiServerApi {
	/**
	 * Register a request method. When called from a plugin scope, the name is prefixed with
	 * `plugin:<pluginKey>:`.
	 *
	 * @example
	 * ```ts
	 * app.api.registerMethod('getLeaderboard', async () => rankings.getLeaderboard());
	 * // → plugin:rankings:getLeaderboard
	 * ```
	 */
	registerMethod(name: string, handler: (params: unknown) => unknown | Promise<unknown>): void;

	/**
	 * Emit an event to subscribed WebSocket clients. Prefixed with `plugin:<pluginKey>:` in plugin scope.
	 */
	emit(event: string, payload?: unknown): Promise<void>;

	/** Remove all methods registered by the current plugin. */
	unregisterMethods(): void;

	/**
	 * Listen for HTTP requests on `/webhook/<path>` of the API server. Callers authenticate with
	 * `options.secret`, or with the API server token when no secret is given. Without a listener the
	 * server answers 404; when no listener returns `{ timeoutMs }` it answers 202 right away.
	 * Returns an unsubscribe function.
	 *
	 * @example
	 * ```ts
	 * const off = app.api.registerWebhook(
	 *   'scene/next',
	 *   (request) => {
	 *     void nextScene().then(() => request.respond({ status: 200, body: 'ok' }));
	 *     return { timeoutMs: 5_000 };
	 *   },
	 *   { secret }
	 * );
	 * ```
	 */
	registerWebhook(
		path: string,
		listener: WebhookListener,
		options?: WebhookRegisterOptions
	): () => void;

	/** Full URL for a webhook path, or `null` while the API server is stopped. Reactive. */
	getWebhookUrl(path: string): string | null;
}

/**
 * Chat commands plugin integration. Requires the Commands plugin to be enabled.
 */
interface PluginAppCommandsApi {
	/**
	 * Register a runtime factory with the Commands plugin.
	 *
	 * @example
	 * ```ts
	 * app.commands.registerRuntime((app) => () => {
	 *   // setup listeners; return teardown function
	 *   return () => { /* cleanup *\/ };
	 * });
	 * ```
	 */
	registerRuntime(factory: CommandRuntimeFactory): void;

	/**
	 * Return a snapshot of all configured chat commands.
	 *
	 * @example
	 * ```ts
	 * const commands = app.commands.getSnapshot();
	 * ```
	 */
	getSnapshot(): CommandRecord[];

	/**
	 * Run a chat command by id.
	 *
	 * @returns `true` when the command ran successfully.
	 */
	runById(id: string, context: HandlerTriggerContext): boolean;

	/**
	 * Find a command record by its trigger string (e.g. `!hello`).
	 *
	 * @example
	 * ```ts
	 * const command = app.commands.findByTrigger('!hello');
	 * ```
	 */
	findByTrigger(trigger: string): CommandRecord | undefined;

	/**
	 * Create a chat command record.
	 *
	 * @example
	 * ```ts
	 * await app.commands.create({
	 *   name: 'Ping',
	 *   commandNames: ['ping'],
	 *   handlers: [{ id: crypto.randomUUID(), handlerTypeId: 'core:core:chat:send-message', fields: [] }]
	 * });
	 * ```
	 */
	create(input: NewCommandRecord, options?: { ownerPluginKey?: string }): Promise<CommandRecord>;

	/**
	 * Update an existing chat command by id.
	 */
	update(
		id: string,
		input: Omit<NewCommandRecord, 'id'>,
		options?: { ownerPluginKey?: string }
	): Promise<CommandRecord>;

	/** Delete a chat command by id. Returns `false` when the command does not exist. */
	delete(id: string): Promise<boolean>;

	/** Delete all commands owned by a plugin. Returns the number of deleted commands. */
	deleteByOwner(ownerPluginKey: string): Promise<number>;
}

/**
 * Cuespark account authentication (PocketBase).
 */
interface PluginAppAuthApi {
	/** Public profile of the signed-in user, or `null` when logged out. */
	readonly user: AuthPublicUser | null;

	/** Whether a Cuespark account session is active. */
	readonly isAuthenticated: boolean;

	/**
	 * Sign in with email and password.
	 *
	 * @example
	 * ```ts
	 * await app.auth.login({ email: 'you@example.com', password: 'secret' });
	 * ```
	 */
	login(input: AuthLoginInput): Promise<void>;

	/**
	 * Create a Cuespark account and sign in.
	 *
	 * @example
	 * ```ts
	 * await app.auth.register({
	 *   email: 'you@example.com',
	 *   password: 'secret',
	 *   passwordConfirm: 'secret',
	 *   name: 'You'
	 * });
	 * ```
	 */
	register(input: AuthRegisterInput): Promise<void>;

	/** Clear the current session. */
	logout(): Promise<void>;

	/**
	 * Authenticated request to a custom Cuespark cloud route. Rejects with an `Error`
	 * that carries the HTTP `status` and the server message.
	 * Plugins may only call routes granted to them by Cuespark; other paths reject.
	 *
	 * @example
	 * ```ts
	 * const result = await app.auth.send<{ ok: boolean }>('/api/my-route', {
	 *   method: 'POST',
	 *   body: { hello: 'world' }
	 * });
	 * ```
	 */
	send<T = unknown>(path: string, options?: AuthSendOptions): Promise<T>;

	/**
	 * Subscribe to auth changes. Invoked immediately with the current user.
	 * Returns an unsubscribe function.
	 */
	onChange(handler: (user: AuthPublicUser | null) => void): () => void;
}

/**
 * OAuth redirect flow helpers via the Tauri OAuth plugin.
 */
interface PluginAppOAuthApi {
	/**
	 * Start a local OAuth redirect server and return the bound port.
	 *
	 * @example
	 * ```ts
	 * const port = await app.oauth.start({ ports: [5173, 5174] });
	 * ```
	 */
	start(options?: OAuthStartOptions): Promise<number>;

	/**
	 * Listen for OAuth redirect URLs. Returns an unlisten function.
	 *
	 * @example
	 * ```ts
	 * const unlisten = await app.oauth.onUrl((url) => {
	 *   console.log('OAuth callback:', url);
	 * });
	 * ```
	 */
	onUrl(callback: (url: string) => void): Promise<UnlistenFn>;

	/**
	 * Listen for invalid OAuth redirect URLs. Returns an unlisten function.
	 */
	onInvalidUrl(callback: (url: string) => void): Promise<UnlistenFn>;
}

/**
 * Toolbar below the app header (meta badges, primary actions, bulk selection).
 */
interface PluginAppToolbarApi {
	set(config: ToolbarConfig): void;

	reset(): void;
}

/**
 * Open URLs in the system default browser.
 */
interface PluginAppOpenerApi {
	/**
	 * Open a URL externally.
	 *
	 * @example
	 * ```ts
	 * await app.opener.openUrl('https://cuespark.dev/docs');
	 * ```
	 */
	openUrl(url: string): Promise<void>;
}

/**
 * Broadcast events to OBS browser-source overlays.
 */
interface PluginAppOverlayApi {
	/** Current overlay projects (id, name, expected events). */
	readonly items: Array<{
		id: string;
		name: string;
		expectedEvents: string[];
	}>;

	/** Push an event payload to a connected overlay. */
	broadcast(overlayId: string, event: string, payload?: unknown): Promise<void>;
}

/**
 * APIs available to plugin authors via the `app` parameter and lifecycle {@link PluginSettingsContext}.
 */
interface PluginAppApi {
	/** Show transient notifications to the user. */
	toast: PluginAppToastApi;

	/** Ask the user to confirm destructive actions. */
	confirm: PluginAppConfirmApi;

	/** Create modal dialogs with custom content. */
	modal: PluginAppModalApi;

	/** Access other plugins' public APIs. */
	plugins: PluginAppPluginsApi;

	/** Register sidebar menu items at runtime. */
	menu: PluginAppMenuApi;

	/** Configure the toolbar below the app header. */
	toolbar: PluginAppToolbarApi;

	/** Read and write files through the app filesystem abstraction. */
	fs: PluginAppFsApi;

	/** Play audio blobs. */
	audio: PluginAppAudioApi;

	/** Authenticated cloud user media library (`user_files`). */
	userFiles: PluginAppUserFilesApi;

	/**
	 * Synced per-record collections for plugin domain data (commands, rankings, …).
	 * Requires a scoped plugin key (always available inside plugin lifecycle / views).
	 */
	records: PluginAppRecordsApi;

	/** Resolves after first entitled config sync (or immediately if not entitled). */
	waitForConfigSync(): Promise<void>;

	/** Probe local media files (for example video duration). */
	media: PluginAppMediaApi;

	/** Lightweight network reachability checks. */
	network: PluginAppNetworkApi;

	/** Outbound HTTP requests without webview CORS restrictions. */
	http: PluginAppHttpApi;

	/** AI tasks on the Cuespark cloud (spends the user's daily AI credits). */
	ai: PluginAppAiApi;

	/** Bridge to the local (Piper) TTS runtime. */
	localTts: PluginAppLocalTtsApi;

	/** Local speech recognition (push-to-talk, captions, voice commands). */
	speech: PluginAppSpeechApi;

	/** Application start and exit events. */
	lifecycle: PluginAppLifecycleApi;

	/** Watch OS process start/stop events. */
	process: PluginAppProcessApi;

	/** Register global keyboard shortcut listeners. */
	hotkeys: PluginAppHotkeysApi;

	/** Control and observe action queues. */
	actionQueues: PluginAppActionQueuesApi;

	/** Register plugin database migrations. */
	db: PluginAppDbApi;

	/** Translate user-facing strings. */
	i18n: PluginAppI18nApi;

	/** Run and refresh user-configured actions. */
	actions: PluginAppActionsApi;

	/** Integrate with the Commands plugin. */
	commands: PluginAppCommandsApi;

	/** Cuespark account authentication and public profile. */
	auth: PluginAppAuthApi;

	/** OAuth redirect flow helpers. */
	oauth: PluginAppOAuthApi;

	/** Open URLs in the default browser. */
	opener: PluginAppOpenerApi;

	/** Send events to browser-source overlays. */
	overlay: PluginAppOverlayApi;

	/** Extend the inbound WebSocket API server with plugin methods and events. */
	api: PluginAppApiServerApi;

	/**
	 * Serialize work that touches the same shared resource across concurrent action runs.
	 *
	 * @example
	 * ```ts
	 * await app.withResourceLock('obs:media:alerts', async () => {
	 *   await updateObsMediaSource();
	 * });
	 * ```
	 */
	withResourceLock<T>(key: string, fn: () => Promise<T>): Promise<T>;
}
