export { createEditorView, syncEditorDocument, type CreateEditorOptions } from './setup';
export { openEditorSearch, formatEditorDocument } from './editor-commands';
export { formatSourceText, applyFormattedDocument } from './format-document';
export { cuesparkEditorExtensions } from './editor-extensions';
export {
	EDITOR_TAB_SIZE,
	EDITOR_USE_TABS,
	VIRTUAL_EDITORCONFIG,
	VIRTUAL_PRETTIERRC,
	editorIndentUnit
} from './editor-indent';
export { getLanguageExtensions } from './languages';
export { cuesparkEditorTheme } from './theme';
export { createLanguageServerConnection, type LanguageServerConnection } from './lsp/connection';
export type { CodeLanguage, LanguageServerConfig, LanguageServerKind } from './types';
export type { EditorView } from '@codemirror/view';
