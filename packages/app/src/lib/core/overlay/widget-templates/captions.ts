import type { OverlayManifest, OverlayProjectFile } from '../types';
import type { OverlayWidgetTemplate } from './types';

import {
	layoutSettingsSection,
	mergeStyleFields,
	styleSettingsSection,
	WIDGET_BASE_CSS,
	WIDGET_STYLE_RUNTIME_JS,
	widgetRuntimeJs
} from './shared';

function captionsHtml(): string {
	return `<!DOCTYPE html>
<html lang="en">
	<head>
		<meta charset="UTF-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1.0" />
		<title>Captions</title>
		<style>
			${WIDGET_BASE_CSS}

			#root {
				width: var(--max-width, 80vw);
			}

			#lines {
				display: flex;
				flex-direction: column;
				gap: 6px;
				align-items: var(--line-align, center);
			}

			.line {
				max-width: 100%;
				padding: var(--padding, 12px);
				border-radius: var(--radius, 12px);
				background: var(--bg, rgba(15, 23, 42, 0.5));
				box-shadow: var(--shadow, none);
				font-size: var(--font-size, 32px);
				font-weight: var(--font-weight, 700);
				line-height: 1.3;
				color: var(--text-color, #f8fafc);
				text-align: var(--text-align, center);
				word-break: break-word;
				transition: opacity 400ms ease;
			}

			.line.outline {
				text-shadow:
					-2px -2px 0 #000,
					2px -2px 0 #000,
					-2px 2px 0 #000,
					2px 2px 0 #000;
			}

			.line.partial {
				opacity: 0.7;
			}

			.line.fading {
				opacity: 0;
			}

			.translation {
				display: block;
				margin-top: 4px;
				font-size: 0.8em;
				color: var(--translation-color, #fde68a);
			}

			.hidden {
				display: none;
			}
		</style>
	</head>
	<body>
		<div id="root">
			<div id="lines"></div>
		</div>
		<script src="./app.js"></script>
	</body>
</html>
`;
}

function captionsJs(overlayId: string): string {
	const handlers = `{
	'overlay:settings': function (payload) {
		applySettings(payload || {});
	},
	caption: function (payload) {
		upsertLine(payload || {});
	},
	'caption-translation': function (payload) {
		setTranslation(payload || {});
	},
	'caption-remove': function (payload) {
		removeLine((payload || {}).id);
	},
	clear: function () {
		lines.clear();
		listEl.innerHTML = '';
	}
}`;

	return `${WIDGET_STYLE_RUNTIME_JS}

let settings = {
	maxLines: 2,
	fadeOutSeconds: 6,
	showPartials: true,
	showOriginal: true,
	showTranslation: true,
	translationMode: 'below',
	translationColor: '#fde68a',
	maxWidth: 80,
	textOutline: true,
	fontFamily: 'system',
	fontSize: 32,
	fontWeight: '700',
	textColor: '#f8fafc',
	accentColor: '#38bdf8',
	backgroundColor: '#0f172a',
	backgroundOpacity: 0.5,
	borderColor: '#94a3b8',
	borderOpacity: 0,
	borderRadius: 12,
	padding: 12,
	textAlign: 'center',
	shadow: false,
	alignX: 'center',
	alignY: 'bottom',
	offsetX: 0,
	offsetY: 48
};

const rootEl = document.getElementById('root');
const listEl = document.getElementById('lines');
/** id -> { el, originalEl, translationEl, timer } */
const lines = new Map();

function applySettings(payload) {
	settings = Object.assign({}, settings, payload);
	applyStyleCssVars(settings);
	applyLayoutToRoot(rootEl, settings);
	var root = document.documentElement;
	root.style.setProperty('--max-width', Number(settings.maxWidth || 80) + 'vw');
	root.style.setProperty('--translation-color', settings.translationColor || '#fde68a');
	root.style.setProperty(
		'--line-align',
		settings.textAlign === 'left' ? 'flex-start' : settings.textAlign === 'right' ? 'flex-end' : 'center'
	);
	lines.forEach(function (line) {
		render(line);
	});
}

function render(line) {
	var hasTranslation = Boolean(line.translationEl.textContent);
	var replace = settings.translationMode === 'replace' && hasTranslation && settings.showTranslation !== false;
	line.el.classList.toggle('outline', settings.textOutline !== false);
	line.el.classList.toggle('partial', !line.final);
	line.originalEl.classList.toggle('hidden', settings.showOriginal === false || replace);
	line.translationEl.classList.toggle(
		'hidden',
		!hasTranslation || settings.showTranslation === false
	);
	line.translationEl.style.marginTop = replace ? '0' : '';
	line.translationEl.style.fontSize = replace ? '1em' : '';
}

function scheduleFade(line) {
	clearTimeout(line.timer);
	var seconds = Number(settings.fadeOutSeconds) || 0;
	if (seconds <= 0) return;
	line.timer = setTimeout(function () {
		line.el.classList.add('fading');
		setTimeout(function () {
			removeLine(line.id);
		}, 420);
	}, seconds * 1000);
}

function upsertLine(payload) {
	var id = String(payload.id || Date.now());
	var isFinal = payload.final !== false;
	if (!isFinal && settings.showPartials === false) return;

	var line = lines.get(id);
	if (!line) {
		var el = document.createElement('div');
		el.className = 'line';
		var originalEl = document.createElement('span');
		var translationEl = document.createElement('span');
		translationEl.className = 'translation hidden';
		el.appendChild(originalEl);
		el.appendChild(translationEl);
		listEl.appendChild(el);
		line = { id: id, el: el, originalEl: originalEl, translationEl: translationEl, timer: null, final: false };
		lines.set(id, line);
	}

	line.originalEl.textContent = payload.text || '';
	line.final = isFinal;
	line.el.classList.remove('fading');
	render(line);
	if (isFinal) scheduleFade(line);

	var max = Math.max(1, Number(settings.maxLines) || 2);
	while (lines.size > max) {
		removeLine(lines.keys().next().value);
	}
}

function setTranslation(payload) {
	var line = lines.get(String(payload.id));
	if (!line) return;
	line.translationEl.textContent = payload.text || '';
	render(line);
	if (line.final) scheduleFade(line);
}

function removeLine(id) {
	var line = lines.get(String(id));
	if (!line) return;
	clearTimeout(line.timer);
	if (line.el.parentNode === listEl) listEl.removeChild(line.el);
	lines.delete(String(id));
}

applySettings({});

${widgetRuntimeJs(overlayId, handlers)}
`;
}

function createCaptionsManifest(overlayId: string, name: string): OverlayManifest {
	return {
		id: overlayId,
		name,
		framework: 'vanilla',
		version: 2,
		expectedEvents: ['caption', 'caption-translation', 'caption-remove', 'clear'],
		requiredPlugins: ['voice'],
		settings: [
			{
				type: 'section',
				title: 'Behavior',
				fields: [
					{
						type: 'slider',
						key: 'maxLines',
						name: 'Max lines',
						min: 1,
						max: 6,
						step: 1,
						defaultValue: 2,
						unit: ''
					},
					{
						type: 'slider',
						key: 'fadeOutSeconds',
						name: 'Fade out (0 = never)',
						min: 0,
						max: 30,
						step: 1,
						defaultValue: 6,
						unit: 's'
					},
					{
						type: 'switch',
						key: 'showPartials',
						name: 'Show text while speaking',
						defaultValue: true
					},
					{
						type: 'switch',
						key: 'showOriginal',
						name: 'Show original',
						defaultValue: true
					},
					{
						type: 'switch',
						key: 'showTranslation',
						name: 'Show translation',
						defaultValue: true
					},
					{
						type: 'select',
						key: 'translationMode',
						name: 'Translation',
						defaultValue: 'below',
						items: [
							{ value: 'below', label: 'Below the original' },
							{ value: 'replace', label: 'Instead of the original' }
						]
					},
					{
						type: 'color',
						key: 'translationColor',
						name: 'Translation color',
						defaultValue: '#fde68a'
					},
					{
						type: 'slider',
						key: 'maxWidth',
						name: 'Max width',
						min: 40,
						max: 100,
						step: 5,
						defaultValue: 80,
						unit: '%'
					},
					{
						type: 'switch',
						key: 'textOutline',
						name: 'Text outline',
						defaultValue: true
					}
				]
			},
			mergeStyleFields(
				styleSettingsSection({
					fontSize: 32,
					fontWeight: '700',
					padding: 12,
					borderRadius: 12,
					backgroundOpacity: 0.5,
					borderOpacity: 0,
					textAlign: 'center',
					shadow: false
				}),
				[]
			),
			layoutSettingsSection({ alignX: 'center', alignY: 'bottom', offsetX: 0, offsetY: 48 })
		],
		testHandlers: [
			{
				label: 'Sample caption',
				event: 'caption',
				payload: { id: 'test-1', text: 'Welkom bij de stream!', final: true }
			},
			{
				label: 'Sample text while speaking',
				event: 'caption',
				payload: { id: 'test-2', text: 'We gaan vandaag verder met', final: false }
			},
			{
				label: 'Sample translation',
				event: 'caption-translation',
				payload: { id: 'test-1', text: 'Welcome to the stream!' }
			},
			{ label: 'Clear', event: 'clear', payload: {} }
		]
	};
}

export const captionsWidget: OverlayWidgetTemplate = {
	id: 'captions',
	name: 'Captions',
	description: 'Live captions of what you say, with optional translation.',
	icon: 'ri:closed-captioning-line',
	defaultName: 'Captions',
	buildFiles: (overlayId): OverlayProjectFile[] => [
		{ path: 'dist/index.html', content: captionsHtml() },
		{ path: 'dist/app.js', content: captionsJs(overlayId) }
	],
	createManifest: createCaptionsManifest
};
