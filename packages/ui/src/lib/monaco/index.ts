export { configureMonacoTypescript } from './configure-types';
export { getTypescriptDiagnostics } from './diagnostics';
export type { GetTypescriptDiagnosticsOptions, TypescriptDiagnostic } from './diagnostics';
export type { ConfigureMonacoTypescriptOptions } from './configure-types';
export {
	defineCuesparkMonacoThemes,
	CUESPARK_MONACO_THEMES,
	cuesparkMonacoLightTheme,
	cuesparkMonacoTheme
} from './theme';
export { ensureMonacoEnvironment } from './setup';
export { warmupMonacoTypescript } from './warmup-typescript';
export {
	buildMonacoProjectReferenceDirective,
	MONACO_SCRIPT_API_INDEX,
	MONACO_SCRIPT_PROJECT_ROOT,
	withMonacoProjectReference
} from './script-reference';
export type { MonacoExtraLib } from './types';
export { registerModelVariables } from './variable-completion';
