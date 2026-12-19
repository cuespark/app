export type { HandlerTriggerContext } from '../../app/src/lib/core/action/handler-context';
export type {
	ActionEditorActionDefinition,
	ActionEditorChanges,
	ActionEditorContext,
	ActionEditorRecord
} from '../../app/src/lib/core/action/action-editor-actions.svelte';
export type {
	ActionLogAppendInput,
	ActionLogEntry,
	ActionLogLevel,
	CorePluginApi,
	CorePluginCollectionsApi,
	CollectionChangedContext,
	CollectionCreateResult,
	CollectionCreatedContext,
	CollectionDeletedContext,
	CollectionEntry,
	CollectionLifetime,
	CollectionMutationResult,
	CollectionStoreEvent,
	CollectionSummary,
	VariableScope
} from '../../app/src/lib/types/core-plugin-api';
export type {
	CommandLayoutUpdate,
	CommandPermissions,
	CommandRecord,
	CommandSource,
	NewCommandRecord
} from '../../app/src/lib/types/command-types';
export { DEFAULT_COMMAND_GROUP } from '../../app/src/lib/types/command-types';
export type { Action } from '../../app/src/lib/core/action/action.svelte';
export type { ActionTrigger } from '../../app/src/lib/core/action/action-trigger.svelte';
export type { ActionHandler } from '../../app/src/lib/core/action/action-handler.svelte';
export type {
	TriggerDefinitionProps,
	TriggerTestFn,
	TriggerValidateFormFn,
	TriggerVariablesSource
} from '../../app/src/lib/core/action/trigger/types';
export type {
	HandlerDefinitionProps,
	HandlerExecuteFn,
	HandlerNext,
	HandlerOutputsSource
} from '../../app/src/lib/core/action/handler/types';
export type {
	MenuItem,
	MenuItemChild,
	MenuItemLink,
	MenuSectionLabel
} from '../../app/src/lib/core/menu/types';
export { isMenuItemLink, isMenuSectionLabel } from '../../app/src/lib/core/menu/types';
export type {
	SettingsButtonVariant,
	SettingsContext,
	SettingsVisibilityContext,
	SettingsFieldInstance,
	SettingsFieldValue,
	SettingsSelectItemsSource,
	SettingsSectionProps
} from '../../app/src/lib/core/settings';
export type { ModalProps } from '../../app/src/lib/core/modal/modal.svelte';
export type {
	ToolbarConfig,
	ToolbarAction,
	ToolbarMetaItem,
	ToolbarSelectAll
} from '../../app/src/lib/core/toolbar';
export type {
	Plugin,
	PluginAppApi,
	PluginCustomViewProps,
	PluginMenuItemChildDefinition,
	PluginMenuItemDefinition,
	PluginWidgetColumns,
	PluginWidgetDefinition,
	PluginWidgetProps,
	PluginPageBlock,
	PluginPageButtonClickHandler,
	PluginPageDefinition,
	PluginPageFormBlock,
	PluginPageFormField,
	PluginPageFormItem,
	PluginPageFormSection,
	PluginPublicApi,
	PluginRegistration,
	PluginSettingsFieldDefinition,
	PluginSettingsFieldItem,
	PluginSettingsFieldSectionDefinition,
	PluginSettingsContext,
	PluginStore
} from '../../app/src/lib/core/plugins';
export type { OAuthStartOptions } from '../../app/src/lib/core/oauth';
export type {
	AuthAccount,
	AuthLoginInput,
	AuthPublicSubscription,
	AuthPublicUser,
	AuthRegisterInput,
	AuthUpdatePasswordInput,
	AuthUpdateProfileInput
} from '../../app/src/lib/core/auth/types';
export type {
	PluginAppAiApi,
	PluginAppAuthApi,
	PluginAppHttpApi,
	PluginAppSpeechApi
} from '../../app/src/lib/core/plugins/plugin-app-api.types';
export type {
	PluginAppRecordChange,
	PluginAppRecordCollectionApi,
	PluginAppRecordsApi
} from '../../app/src/lib/core/plugins/plugin-app-api.types';
export type {
	CopyFileOptions,
	CreateOptions,
	DebouncedWatchOptions,
	DirEntry,
	ExistsOptions,
	FileInfo,
	FileSystemFilter,
	FileSystemSaveOptions,
	FileSystemSelectOptions,
	MkdirOptions,
	OpenOptions,
	ReadDirOptions,
	ReadFileOptions,
	RemoveOptions,
	RenameOptions,
	StatOptions,
	TruncateOptions,
	UnwatchFn,
	WatchEvent,
	WatchEventKind,
	WatchEventKindAccess,
	WatchEventKindCreate,
	WatchEventKindModify,
	WatchEventKindRemove,
	WatchOptions,
	WriteFileOptions
} from '../../app/src/lib/core/filesystem';
export type { LocalTtsRuntimeInfo, LocalTtsVoiceInfo } from '../../app/src/lib/core/tts';
export type { AppLifecycleContext, AppLifecycleEvent } from '../../app/src/lib/core/lifecycle';
export type {
	ProcessEventContext,
	RunProgramOptions,
	RunProgramResult
} from '../../app/src/lib/core/process';
export type {
	ActionQueueDefinition,
	ActionQueueEvent,
	ActionQueueEventContext,
	ActionQueueJobContext,
	ActionQueueStats
} from '../../app/src/lib/core/action-queue/types';
export type {
	HotkeyEventContext,
	HotkeyRegisterOptions
} from '../../app/src/lib/core/hotkeys';
export type {
	SpeechConfig,
	SpeechDownloadOptions,
	SpeechDownloadProgress,
	SpeechInputDevice,
	SpeechLevel,
	SpeechModelInfo,
	SpeechRuntimeInfo,
	SpeechState,
	SpeechStatus,
	SpeechTranscript
} from '../../app/src/lib/core/speech/types';
export type { HttpRequestOptions, HttpResponse } from '../../app/src/lib/core/http';
export type {
	AiClassifyLabel,
	AiClassifyOptions,
	AiClassifyResult,
	AiError,
	AiErrorCode,
	AiExtractField,
	AiExtractOptions,
	AiExtractResult,
	AiGenerateTextOptions,
	AiGenerateTextResult,
	AiTranslateOptions,
	AiTranslateResult,
	AiUsage
} from '../../app/src/lib/core/ai/types';
export type {
	WebhookListener,
	WebhookListenerResult,
	WebhookRegisterOptions,
	WebhookRequest,
	WebhookResponse
} from '../../app/src/lib/core/api-server/types';
export type {
	ConditionDefinition,
	ConditionGroupNode,
	ConditionLeafNode,
	ConditionNode,
	FieldValue,
	Operator,
	SelectItem,
	SelectItemsSource
} from '../../app/src/lib/core/action/trigger/condition';
export * from './runtime-exports';
export type { CommandMatch, ParsedCommandMessage } from '@cuespark/core';
export type {
	HandlerFieldDefinition,
	HandlerFieldInstance,
	HandlerFieldScalarValue,
	HandlerFieldValue,
	HandlerFieldVariable,
	HandlerFileFilter,
	HandlerOneOfInnerFieldDefinition,
	HandlerOneOfMigrateFrom,
	HandlerOneOfVariantDefinition,
	KeyValueEntry,
	OneOfFieldValue,
	TextSelectTextFieldValue,
	VariableDefinition
} from '../../app/src/lib/core/action/handler/field';
export type { CronFieldKey, CronPreset } from '@cuespark/core';
export type { PluginDbClient } from '../../app/src/lib/core/plugins/plugin-app-api.types';
export type { FileHandle } from '../../app/src/lib/core/filesystem/file-handle';
export {
	isRecordsSyncId,
	migrateStoreArrayToRecords,
	migrateStoreSingletonToRecord
} from './records-migration';
