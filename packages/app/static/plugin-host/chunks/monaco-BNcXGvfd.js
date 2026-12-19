import { n as e, r as t } from "./variable-token-DOteROHV.js";
//#region ../ui/src/lib/monaco/configure-types.ts
var n = {
	target: 99,
	module: 99,
	moduleResolution: 2,
	strict: !0,
	skipLibCheck: !0,
	allowJs: !0,
	isolatedModules: !0,
	noEmit: !0,
	allowNonTsExtensions: !0,
	esModuleInterop: !0
}, r = "";
async function i(e = [], t = {}) {
	if (e.length === 0) return;
	let i = e.map((e) => `${e.filePath ?? ""}\0${e.content}`).join("\0");
	if (!t.force && i === r) return;
	r = i;
	let a = (await import("./vs-DCE46X4y.js").then((e) => e.t)).languages.typescript, o = e.map((e) => ({
		content: e.content,
		filePath: e.filePath ?? "file:///project/node_modules/@cuespark/script-api/index.d.ts"
	}));
	for (let e of [a.typescriptDefaults, a.javascriptDefaults]) e.setCompilerOptions({ ...n }), e.setDiagnosticsOptions({
		noSemanticValidation: !1,
		noSyntaxValidation: !1,
		noSuggestionDiagnostics: !1
	}), e.setExtraLibs(o);
}
//#endregion
//#region ../ui/src/lib/monaco/script-reference.ts
var a = "file:///project", o = `${a}/node_modules/@cuespark/script-api/index.d.ts`;
function s(e) {
	let t = `${a}/`;
	if (!e.startsWith(t)) return "";
	let n = e.slice(t.length).split("/").length - 1;
	return `/// <reference path="${"../".repeat(n)}node_modules/@cuespark/script-api/index.d.ts" />\n`;
}
function c(e, t) {
	let n = s(t);
	return !n || e.includes("/// <reference path=") ? e : `${n}${e}`;
}
//#endregion
//#region ../../node_modules/.pnpm/monaco-editor@0.57.0/node_modules/monaco-editor/esm/vs/editor/editor.worker.js?worker
function l(e) {
	return new Worker("/plugin-host/assets/editor.worker-DQxuqn-e.js", {
		type: "module",
		name: e?.name
	});
}
//#endregion
//#region ../../node_modules/.pnpm/monaco-editor@0.57.0/node_modules/monaco-editor/esm/vs/language/css/css.worker.js?worker
function u(e) {
	return new Worker("/plugin-host/assets/css.worker-D14qdcKo.js", {
		type: "module",
		name: e?.name
	});
}
//#endregion
//#region ../../node_modules/.pnpm/monaco-editor@0.57.0/node_modules/monaco-editor/esm/vs/language/html/html.worker.js?worker
function d(e) {
	return new Worker("/plugin-host/assets/html.worker-GqAhY79H.js", {
		type: "module",
		name: e?.name
	});
}
//#endregion
//#region ../../node_modules/.pnpm/monaco-editor@0.57.0/node_modules/monaco-editor/esm/vs/language/json/json.worker.js?worker
function f(e) {
	return new Worker("/plugin-host/assets/json.worker-CVYG3KTM.js", {
		type: "module",
		name: e?.name
	});
}
//#endregion
//#region ../../node_modules/.pnpm/monaco-editor@0.57.0/node_modules/monaco-editor/esm/vs/language/typescript/ts.worker.js?worker
function p(e) {
	return new Worker("/plugin-host/assets/ts.worker-DzoWDvv5.js", {
		type: "module",
		name: e?.name
	});
}
//#endregion
//#region ../ui/src/lib/monaco/setup.ts
var m = !1;
function h() {
	m || typeof globalThis > "u" || (m = !0, globalThis.MonacoEnvironment = { getWorker(e, t) {
		switch (t) {
			case "json": return new f();
			case "css":
			case "scss":
			case "less": return new u();
			case "html":
			case "handlebars":
			case "razor": return new d();
			case "typescript":
			case "javascript": return new p();
			default: return new l();
		}
	} });
}
//#endregion
//#region ../ui/src/lib/monaco/warmup-typescript.ts
function g(e) {
	return e.languages.typescript.getTypeScriptWorker;
}
async function _(e, t = 40) {
	let n = g(e);
	for (let e = 0; e < t; e++) try {
		await n();
		return;
	} catch {
		await new Promise((e) => requestAnimationFrame(() => e()));
	}
	throw Error("TypeScript not registered after wait");
}
async function v(e, t) {
	return await _(e), (await g(e)())(t);
}
async function y(e, t) {
	try {
		await _(e), await (await (await g(e)())(t.uri)).getSemanticDiagnostics(t.uri.toString());
	} catch (e) {
		console.warn("[monaco] TypeScript warmup failed:", e);
	}
}
//#endregion
//#region ../ui/src/lib/monaco/diagnostics.ts
var b = 1;
function x(e) {
	return typeof e.messageText == "string" ? e.messageText : e.messageText.messageText;
}
async function S(e, { extraLibs: t, modelUri: n }) {
	h();
	let r = await import("./vs-DCE46X4y.js").then((e) => e.t);
	await i(t);
	let a = c(e, n), o = +(a.length - e.length > 0), s = r.Uri.parse(n);
	r.editor.getModel(s)?.dispose();
	let l = r.editor.createModel(a, "typescript", s);
	try {
		let e = await v(r, s), [t, n] = await Promise.all([e.getSyntacticDiagnostics(s.toString()), e.getSemanticDiagnostics(s.toString())]);
		return [...t, ...n].filter((e) => e.category === b).map((e) => {
			let t = l.getPositionAt(e.start ?? 0);
			return {
				line: Math.max(1, t.lineNumber - o),
				column: t.column,
				message: x(e)
			};
		});
	} finally {
		l.dispose();
	}
}
//#endregion
//#region ../ui/src/lib/monaco/theme.ts
var C = {
	base: "vs-dark",
	inherit: !0,
	rules: [
		{
			token: "comment",
			foreground: "6b7280",
			fontStyle: "italic"
		},
		{
			token: "keyword",
			foreground: "ffb400"
		},
		{
			token: "string",
			foreground: "86efac"
		},
		{
			token: "number",
			foreground: "f78c6c"
		},
		{
			token: "type",
			foreground: "67e8f9"
		},
		{
			token: "identifier",
			foreground: "e5e7eb"
		}
	],
	colors: {
		"editor.background": "#111827",
		"editor.foreground": "#e5e7eb",
		"editorLineNumber.foreground": "#4b5563",
		"editorLineNumber.activeForeground": "#9ca3af",
		"editor.selectionBackground": "#374151",
		"editor.inactiveSelectionBackground": "#1f2937",
		"editorCursor.foreground": "#ffb400",
		"editor.lineHighlightBackground": "#1f293780",
		"editorIndentGuide.background": "#374151",
		"editorIndentGuide.activeBackground": "#4b5563",
		"editorWidget.background": "#111827",
		"editorWidget.foreground": "#e5e7eb",
		"editorWidget.border": "#374151",
		"editorHoverWidget.background": "#111827",
		"editorHoverWidget.foreground": "#e5e7eb",
		"editorHoverWidget.border": "#374151",
		"editorSuggestWidget.background": "#111827",
		"editorSuggestWidget.foreground": "#e5e7eb",
		"editorSuggestWidget.border": "#374151",
		"editorSuggestWidget.selectedBackground": "#1f2937",
		"editorSuggestWidget.selectedForeground": "#f9fafb",
		"editorSuggestWidget.highlightForeground": "#ffb400",
		"editorSuggestWidget.focusHighlightForeground": "#ffb400",
		"menu.background": "#111827",
		"menu.foreground": "#e5e7eb",
		"menu.border": "#374151",
		"menu.selectionBackground": "#1f2937",
		"menu.selectionForeground": "#f9fafb",
		"menu.separatorBackground": "#374151",
		"editorActionList.background": "#111827",
		"editorActionList.foreground": "#e5e7eb",
		"editorActionList.focusBackground": "#1f2937",
		"editorActionList.focusForeground": "#f9fafb",
		"input.background": "#1f2937",
		"input.foreground": "#e5e7eb",
		"input.border": "#374151",
		"quickInput.background": "#111827",
		"quickInput.foreground": "#e5e7eb"
	}
}, w = {
	base: "vs",
	inherit: !0,
	rules: [
		{
			token: "comment",
			foreground: "6b7280",
			fontStyle: "italic"
		},
		{
			token: "keyword",
			foreground: "b45309"
		},
		{
			token: "string",
			foreground: "15803d"
		},
		{
			token: "number",
			foreground: "c2410c"
		},
		{
			token: "type",
			foreground: "0e7490"
		},
		{
			token: "identifier",
			foreground: "1f2937"
		}
	],
	colors: {
		"editor.background": "#ffffff",
		"editor.foreground": "#1f2937",
		"editorLineNumber.foreground": "#9ca3af",
		"editorLineNumber.activeForeground": "#4b5563",
		"editor.selectionBackground": "#fde68a",
		"editor.inactiveSelectionBackground": "#fef3c7",
		"editorCursor.foreground": "#b45309",
		"editor.lineHighlightBackground": "#f3f4f680",
		"editorIndentGuide.background": "#e5e7eb",
		"editorIndentGuide.activeBackground": "#d1d5db",
		"editorWidget.background": "#ffffff",
		"editorWidget.foreground": "#1f2937",
		"editorWidget.border": "#d1d5db",
		"editorHoverWidget.background": "#ffffff",
		"editorHoverWidget.foreground": "#1f2937",
		"editorHoverWidget.border": "#d1d5db",
		"editorSuggestWidget.background": "#ffffff",
		"editorSuggestWidget.foreground": "#1f2937",
		"editorSuggestWidget.border": "#d1d5db",
		"editorSuggestWidget.selectedBackground": "#fef3c7",
		"editorSuggestWidget.selectedForeground": "#111827",
		"editorSuggestWidget.highlightForeground": "#b45309",
		"editorSuggestWidget.focusHighlightForeground": "#b45309",
		"menu.background": "#ffffff",
		"menu.foreground": "#1f2937",
		"menu.border": "#d1d5db",
		"menu.selectionBackground": "#fef3c7",
		"menu.selectionForeground": "#111827",
		"menu.separatorBackground": "#e5e7eb",
		"editorActionList.background": "#ffffff",
		"editorActionList.foreground": "#1f2937",
		"editorActionList.focusBackground": "#fef3c7",
		"editorActionList.focusForeground": "#111827",
		"input.background": "#f3f4f6",
		"input.foreground": "#1f2937",
		"input.border": "#d1d5db",
		"quickInput.background": "#ffffff",
		"quickInput.foreground": "#1f2937"
	}
}, T = {
	dark: "cuespark-dark",
	light: "cuespark-light"
};
function E(e) {
	e.editor.defineTheme(T.dark, C), e.editor.defineTheme(T.light, w);
}
//#endregion
//#region ../ui/src/lib/monaco/variable-completion.ts
var D = ["json"], O = /* @__PURE__ */ new WeakMap(), k = !1;
function A(e, t, n) {
	return j(e), O.set(t, n), () => {
		O.get(t) === n && O.delete(t);
	};
}
function j(n) {
	if (!k) {
		k = !0;
		for (let r of D) n.languages.registerCompletionItemProvider(r, {
			triggerCharacters: ["{"],
			provideCompletionItems(r, i) {
				let a = O.get(r);
				if (!a) return { suggestions: [] };
				let o = r.getLineContent(i.lineNumber), s = e(o, i.column - 1);
				if (!s) return { suggestions: [] };
				let c = /^[a-zA-Z0-9_]*\}?/.exec(o.slice(s.end))?.[0] ?? "", l = new n.Range(i.lineNumber, s.start + 2, i.lineNumber, i.column + c.length);
				return { suggestions: t(a(), s.query).map((e, t) => ({
					label: {
						label: `{${e.key}}`,
						description: e.label
					},
					kind: n.languages.CompletionItemKind.Variable,
					detail: e.maybe ? `${e.group ?? ""} (maybe)`.trim() : e.group,
					documentation: e.description,
					insertText: `${e.key}}`,
					filterText: e.key,
					sortText: String(t).padStart(4, "0"),
					range: l
				})) };
			}
		});
	}
}
//#endregion
export { E as a, h as c, s as d, c as f, C as i, o as l, T as n, S as o, i as p, w as r, y as s, A as t, a as u };
