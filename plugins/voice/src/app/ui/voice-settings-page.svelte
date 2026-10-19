<script lang="ts">
	import type { CommandOutcome } from '../../lib/command-hub';
	import type {
		PluginCustomViewProps,
		SettingsFieldValue,
		SpeechDownloadProgress,
		SpeechModelInfo,
		SpeechRuntimeInfo,
		SpeechStatus,
		SpeechTranscript
	} from '@stream-kit/plugin';

	import { untrack } from 'svelte';

	import { Alert } from '@stream-kit/ui/alert';
	import { Badge } from '@stream-kit/ui/badge';
	import { Button } from '@stream-kit/ui/button';
	import { Container } from '@stream-kit/ui/container';
	import { Heading } from '@stream-kit/ui/heading';
	import {
		InputHotkey,
		InputSelect,
		InputSlider,
		InputSwitch,
		InputText
	} from '@stream-kit/ui/input';

	import { addExampleActions } from '../../lib/examples';
	import { getVoiceRuntime } from '../../lib/runtime';
	import {
		currentSettings,
		LANGUAGE_ITEMS,
		PLUGIN_KEY,
		TRANSLATION_ITEMS
	} from '../../lib/settings';

	let { app }: PluginCustomViewProps = $props();

	const t = $derived(app.i18n.t);

	type Download = { progress: SpeechDownloadProgress | null; controller: AbortController };
	type SelectItem = { value: string; label: string };

	// Refreshed on mount; `untrack` because the initial read only seeds the form.
	let settings = $state(untrack(() => currentSettings(app)));
	let runtime = $state<SpeechRuntimeInfo | null>(null);
	let models = $state<SpeechModelInfo[]>([]);
	let microphones = $state<SelectItem[]>([]);
	let overlays = $state<SelectItem[]>([]);
	let status = $state<SpeechStatus | null>(null);
	let level = $state(0);
	let speaking = $state(false);
	let transcripts = $state<SpeechTranscript[]>([]);
	/** Commands by utterance id: which actions a spoken command started. */
	let outcomes = $state<Record<string, CommandOutcome>>({});
	let downloads = $state<Record<string, Download>>({});
	let error = $state<string | null>(null);
	let busy = $state(false);
	let talking = $state(false);
	let addingExamples = $state(false);

	const running = $derived(status?.state === 'running');
	const textTimers = new Map<string, ReturnType<typeof setTimeout>>();

	async function refresh(): Promise<void> {
		try {
			const [nextRuntime, nextModels, devices] = await Promise.all([
				app.speech.getRuntimeInfo(),
				app.speech.listModels(),
				app.speech.listInputDevices().catch(() => [])
			]);
			runtime = nextRuntime;
			models = nextModels;
			microphones = [
				{ value: '', label: t('System default') },
				...devices.map((device) => ({ value: device.id, label: device.name }))
			];
			overlays = [
				{ value: '', label: t('All Captions overlays') },
				...app.overlay.items
					.filter((overlay) => overlay.expectedEvents.includes('caption'))
					.map((overlay) => ({ value: overlay.id, label: overlay.name }))
			];
			settings = currentSettings(app);
		} catch (cause) {
			error = cause instanceof Error ? cause.message : String(cause);
		}
	}

	$effect(() => {
		void refresh();
	});

	// Status, level and transcripts live in the app runtime; mirror them through callbacks.
	$effect(() => app.speech.onStatusChange((next) => (status = next)));
	$effect(() =>
		app.speech.onLevel((next) => {
			level = next.level;
			speaking = next.speaking;
		})
	);
	$effect(() =>
		app.speech.onTranscript((transcript) => {
			const others = transcripts.filter((item) => item.id !== transcript.id);
			transcripts = [transcript, ...others].slice(0, 10);
		})
	);
	$effect(
		() =>
			getVoiceRuntime()?.hub.onCommand((outcome) => {
				outcomes = { ...outcomes, [outcome.utteranceId]: outcome };
			}) ?? undefined
	);
	$effect(() => () => {
		for (const download of Object.values(downloads)) {
			download.controller.abort();
		}
		for (const timer of textTimers.values()) {
			clearTimeout(timer);
		}
	});

	/** Saves one setting; the plugin's `onSave` applies it to speech recognition. */
	async function save(key: string, value: SettingsFieldValue): Promise<void> {
		error = null;
		try {
			await app.plugins.setSettingValue(PLUGIN_KEY, key, value);
			settings = currentSettings(app);
		} catch (cause) {
			error = cause instanceof Error ? cause.message : String(cause);
		}
	}

	/** Text fields save after typing stops. */
	function saveText(key: string, value: string): void {
		clearTimeout(textTimers.get(key));
		textTimers.set(
			key,
			setTimeout(() => {
				textTimers.delete(key);
				void save(key, value);
			}, 600)
		);
	}

	function onText(key: string) {
		return (event: Event) => saveText(key, (event.currentTarget as HTMLInputElement).value);
	}

	async function openLink(url: string): Promise<void> {
		try {
			await app.opener.openUrl(url);
		} catch (cause) {
			error = cause instanceof Error ? cause.message : String(cause);
		}
	}

	function formatSize(bytes: number): string {
		return bytes >= 1_000_000_000
			? `${(bytes / 1_000_000_000).toFixed(1)} GB`
			: `${Math.round(bytes / 1_000_000)} MB`;
	}

	function percent(progress: SpeechDownloadProgress | null): number {
		if (!progress?.totalBytes) return 0;
		return Math.min(100, Math.round((progress.receivedBytes / progress.totalBytes) * 100));
	}

	function phaseLabel(progress: SpeechDownloadProgress | null): string {
		switch (progress?.phase) {
			case 'verifying':
				return t('Verifying…');
			case 'extracting':
				return t('Installing…');
			default:
				return t('Downloading… {percent}%', { percent: percent(progress) });
		}
	}

	async function download(id: string, run: (download: Download) => Promise<void>): Promise<void> {
		const entry: Download = { progress: null, controller: new AbortController() };
		downloads = { ...downloads, [id]: entry };
		error = null;
		try {
			await run(entry);
			await refresh();
		} catch (cause) {
			if ((cause as Error)?.name !== 'AbortError') {
				error = cause instanceof Error ? cause.message : String(cause);
			}
		} finally {
			const { [id]: _done, ...rest } = downloads;
			downloads = rest;
		}
	}

	function trackProgress(id: string) {
		return (progress: SpeechDownloadProgress) => {
			const entry = downloads[id];
			if (entry) {
				downloads = { ...downloads, [id]: { ...entry, progress } };
			}
		};
	}

	function downloadRuntime(): Promise<void> {
		return download('runtime', (entry) =>
			app.speech.downloadRuntime({
				onProgress: trackProgress('runtime'),
				signal: entry.controller.signal
			})
		);
	}

	function downloadModel(model: SpeechModelInfo): Promise<void> {
		return download(model.id, async (entry) => {
			await app.speech.downloadModel(model.id, {
				onProgress: trackProgress(model.id),
				signal: entry.controller.signal
			});
			if (!settings.model) {
				await useModel(model.id);
			}
		});
	}

	async function useModel(modelId: string): Promise<void> {
		busy = true;
		try {
			await save('model', modelId);
		} finally {
			busy = false;
		}
	}

	async function deleteModel(model: SpeechModelInfo): Promise<void> {
		const confirmed = await app.confirm.ask({
			title: t('Delete {name}?', { name: model.label }),
			description: t('You can download it again later.'),
			confirmLabel: t('Delete')
		});
		if (!confirmed) return;
		try {
			await app.speech.deleteModel(model.id);
			await refresh();
		} catch (cause) {
			error = cause instanceof Error ? cause.message : String(cause);
		}
	}

	async function addExamples(): Promise<void> {
		addingExamples = true;
		try {
			const added = await addExampleActions(app);
			app.toast.create({
				title:
					added > 0
						? t('{count} example actions added', { count: added })
						: t('The example actions already exist'),
				description: t('Find them in Actions under Voice examples.'),
				variant: 'success'
			});
		} catch (cause) {
			error = cause instanceof Error ? cause.message : String(cause);
		} finally {
			addingExamples = false;
		}
	}

	async function toggleListening(): Promise<void> {
		const engine = getVoiceRuntime()?.engine;
		if (!engine) return;
		busy = true;
		error = null;
		try {
			await (running ? engine.stopListening() : engine.startListening());
		} catch (cause) {
			error = cause instanceof Error ? cause.message : String(cause);
		} finally {
			busy = false;
		}
	}

	function beginTalk(): void {
		if (talking || !running) return;
		talking = true;
		void getVoiceRuntime()?.engine.beginPushToTalk();
	}

	function endTalk(): void {
		if (!talking) return;
		talking = false;
		void getVoiceRuntime()?.engine.endPushToTalk();
	}

	function tierLabel(tier: string): string {
		switch (tier) {
			case 'fastest':
				return t('Fastest');
			case 'fast':
				return t('Fast');
			case 'balanced':
				return t('Balanced');
			default:
				return t('Accurate, slower');
		}
	}

	const sensitivityItems = $derived([
		{ value: 'low', label: t('Low (noisy room)') },
		{ value: 'medium', label: t('Medium') },
		{ value: 'high', label: t('High (quiet voice)') }
	]);

	const warningText = $derived.by(() => {
		switch (status?.warning) {
			case 'mic-silent':
				return t(
					'The microphone only delivers silence. Check that Windows allows desktop apps to use the microphone.'
				);
			case 'device-fallback':
				return t('The chosen microphone was not found, so the default microphone is used.');
			case 'server-restarted':
				return t('Speech recognition stopped unexpectedly and was restarted.');
			default:
				return null;
		}
	});
</script>

<Container size="sm" class="grid gap-8 py-6">
	<Alert
		icon="ri:mic-line"
		description={t(
			'Speech is recognized on this PC with Whisper. Audio never leaves your computer; only text is sent to the cloud for AI intents and translation.'
		)}
	/>

	{#if error}
		<Alert variant="error" description={error} />
	{/if}

	<section class="grid gap-3">
		<Heading level={2}>{t('Listening')}</Heading>
		<div class="flex flex-wrap items-center gap-3">
			<Badge
				variant={running
					? 'success'
					: status?.state === 'error'
						? 'destructive'
						: 'outline'}
			>
				{running
					? t('Listening')
					: status?.state === 'starting'
						? t('Starting…')
						: status?.state === 'error'
							? t('Error')
							: t('Not listening')}
			</Badge>
			{#if status?.deviceName}
				<span class="text-sm text-muted-foreground">{status.deviceName}</span>
			{/if}
			<Button
				variant={running ? 'outline' : 'default'}
				size="sm"
				isLoading={busy}
				disabled={!settings.model || !runtime?.installed}
				onclick={() => void toggleListening()}
			>
				{running ? t('Stop listening') : t('Start listening')}
			</Button>
		</div>

		{#if !runtime?.installed || !settings.model}
			<p class="text-sm text-muted-foreground">
				{t('Download the speech runtime and a model below to start.')}
			</p>
		{/if}
		{#if status?.error}
			<Alert variant="error" description={status.error} />
		{/if}
		{#if warningText}
			<Alert variant="warning" description={warningText}>
				{#if status?.warning === 'mic-silent'}
					<Button
						variant="outline"
						size="sm"
						icon="ri:settings-3-line"
						onclick={() => void openLink('ms-settings:privacy-microphone')}
					>
						{t('Open microphone privacy settings')}
					</Button>
				{/if}
			</Alert>
		{/if}

		{#if running}
			<div class="grid gap-2">
				<span class="text-xs text-dark-400">{t('Microphone level')}</span>
				<div class="h-2 overflow-hidden rounded-full bg-dark-700">
					<div
						class="h-full rounded-full transition-[width] duration-100 {speaking
							? 'bg-success-500'
							: 'bg-primary'}"
						style="width: {Math.round(level * 100)}%"
					></div>
				</div>
			</div>
			<div>
				<Button
					variant={talking ? 'default' : 'outline'}
					icon="ri:mic-2-line"
					onpointerdown={beginTalk}
					onpointerup={endTalk}
					onpointerleave={endTalk}
				>
					{talking ? t('Listening… release to finish') : t('Hold to talk')}
				</Button>
			</div>
		{/if}
	</section>

	<section class="grid gap-4">
		<Heading level={2}>{t('Speech recognition')}</Heading>

		{#if runtime?.installed}
			<p class="text-sm text-muted-foreground">
				{t('Speech runtime installed (whisper.cpp {version}).', {
					version: runtime.version
				})}
			</p>
			{#if runtime.missingDependencies.length > 0}
				<Alert
					variant="warning"
					title={t('Microsoft Visual C++ Redistributable required')}
					description={t('Install it once, then start listening again.')}
				>
					<Button
						variant="outline"
						size="sm"
						icon="ri:external-link-line"
						onclick={() => void openLink(runtime?.vcRedistUrl ?? '')}
					>
						{t('Download from Microsoft')}
					</Button>
				</Alert>
			{/if}
		{:else}
			<div class="grid gap-2">
				<p class="text-sm text-muted-foreground">
					{t('The speech runtime (about 9 MB) is downloaded once.')}
				</p>
				{#if downloads.runtime}
					{@render progressBar(downloads.runtime)}
				{:else}
					<div>
						<Button icon="ri:download-2-line" onclick={() => void downloadRuntime()}>
							{t('Download speech runtime')}
						</Button>
					</div>
				{/if}
			</div>
		{/if}

		<div class="grid gap-2">
			<span class="text-sm font-medium text-dark-100">{t('Model')}</span>
			<p class="text-sm text-muted-foreground">
				{t('Bigger models recognize Dutch better but use more CPU while you stream.')}
			</p>
			<ul class="divide-y divide-rule rounded-lg border border-rule">
				{#each models as model (model.id)}
					<li class="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
						<div class="min-w-0">
							<div class="flex flex-wrap items-center gap-2">
								<span class="font-medium text-dark-100">{model.label}</span>
								<Badge variant="outline" size="sm">{tierLabel(model.tier)}</Badge>
								{#if model.recommended}
									<Badge size="sm">{t('Recommended for this PC')}</Badge>
								{/if}
								{#if model.id === settings.model && model.installed}
									<Badge variant="success" size="sm">{t('In use')}</Badge>
								{/if}
							</div>
							<span class="text-xs text-dark-400 tabular-nums">
								{formatSize(model.sizeBytes)}
							</span>
						</div>
						<div class="flex items-center gap-2">
							{#if downloads[model.id]}
								{@render progressBar(downloads[model.id])}
							{:else if model.installed}
								{#if model.id !== settings.model}
									<Button
										variant="outline"
										size="sm"
										disabled={busy}
										onclick={() => void useModel(model.id)}
									>
										{t('Use')}
									</Button>
								{/if}
								<Button
									variant="ghost"
									size="icon-sm"
									icon="ri:delete-bin-line"
									aria-label={t('Delete model')}
									onclick={() => void deleteModel(model)}
								/>
							{:else}
								<Button
									variant="outline"
									size="sm"
									icon="ri:download-2-line"
									disabled={!runtime?.installed}
									onclick={() => void downloadModel(model)}
								>
									{t('Download')}
								</Button>
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		</div>

		<InputSelect
			type="single"
			label={t('Microphone')}
			items={microphones}
			bind:value={() => settings.microphone, (value) => void save('microphone', value)}
		/>
		<InputSelect
			type="single"
			label={t('Language')}
			items={LANGUAGE_ITEMS.map((item) => ({ value: item.value, label: t(item.label) }))}
			bind:value={() => settings.language, (value) => void save('language', value)}
		/>
		<InputSwitch
			label={t('Start listening when Stream Kit starts')}
			bind:checked={
				() => settings.listenOnStart, (value) => void save('listen-on-start', value)
			}
		/>
	</section>

	<section class="grid gap-4">
		<Heading level={2}>{t('Captions')}</Heading>
		<InputSwitch
			label={t('Live captions')}
			bind:checked={() => settings.captions, (value) => void save('captions', value)}
		/>
		{#if settings.captions}
			<p class="text-sm text-muted-foreground">
				{t(
					'Add an overlay with the Captions widget under Overlays and use it as a browser source in OBS.'
				)}
			</p>
			<InputSelect
				type="single"
				label={t('Captions overlay')}
				items={overlays}
				bind:value={
					() => settings.captionsOverlay, (value) => void save('captions-overlay', value)
				}
			/>
			<InputSwitch
				label={t('Show text while speaking (uses more CPU)')}
				bind:checked={
					() => settings.partialCaptions, (value) => void save('partial-captions', value)
				}
			/>
			<InputSelect
				type="single"
				label={t('Translate captions to')}
				items={TRANSLATION_ITEMS.map((item) => ({
					value: item.value,
					label: t(item.label)
				}))}
				bind:value={
					() => settings.translationLanguage,
					(value) => void save('translation-language', value)
				}
			/>
			{#if settings.translationLanguage}
				<p class="text-sm text-muted-foreground">
					{t(
						'Translation uses your daily AI credits: about 1 credit per 1000 characters.'
					)}
				</p>
			{/if}
			<InputSwitch
				label={t('Show voice commands in captions')}
				bind:checked={
					() => settings.showCommandsInCaptions,
					(value) => void save('show-commands-in-captions', value)
				}
			/>
		{/if}
	</section>

	<section class="grid gap-4">
		<Heading level={2}>{t('Voice commands')}</Heading>
		<InputHotkey
			label={t('Push-to-talk hotkey')}
			placeholder={t('Click and press keys…')}
			captureLabel={t('Press shortcut…')}
			emptyLabel={t('Not set')}
			bind:value={
				() => settings.pushToTalkHotkey, (value) => void save('push-to-talk-hotkey', value)
			}
		/>
		<p class="text-sm text-muted-foreground">
			{t(
				'For Stream Deck: one action with Key Down → Start push-to-talk, and one with Key Up → Stop push-to-talk.'
			)}
		</p>
		<InputSwitch
			label={t('Wake word')}
			bind:checked={
				() => settings.wakeWordEnabled, (value) => void save('wake-word-enabled', value)
			}
		/>
		{#if settings.wakeWordEnabled}
			<InputText
				label={t('Wake word')}
				placeholder="Kit"
				value={settings.wakeWord}
				oninput={onText('wake-word')}
			/>
		{/if}
		<InputText
			label={t('Max AI intent checks per minute')}
			value={String(settings.maxIntentChecksPerMinute)}
			oninput={onText('max-intent-checks-per-minute')}
		/>
	</section>

	<section class="grid gap-4">
		<Heading level={2}>{t('Advanced')}</Heading>
		<InputSelect
			type="single"
			label={t('Speech detection sensitivity')}
			items={sensitivityItems}
			bind:value={
				() => settings.vadSensitivity, (value) => void save('vad-sensitivity', value)
			}
		/>
		<InputSlider
			label={t('CPU threads (0 = automatic)')}
			min={0}
			max={16}
			step={1}
			unit=""
			bind:value={() => settings.cpuThreads, (value) => void save('cpu-threads', value)}
		/>
		<InputText
			label={t('Words to recognize better')}
			placeholder={t('Names, game titles, channel name')}
			value={settings.vocabulary}
			oninput={onText('vocabulary')}
		/>
	</section>

	<section class="grid gap-3">
		<Heading level={2}>{t('Example actions')}</Heading>
		<p class="text-sm text-muted-foreground">
			{t(
				'Adds actions that log what you say, react to a voice command and an AI intent, switch to a BRB scene in OBS and greet Twitch chat. The OBS and Twitch examples start disabled.'
			)}
		</p>
		<div>
			<Button
				variant="outline"
				icon="ri:magic-line"
				isLoading={addingExamples}
				onclick={() => void addExamples()}
			>
				{t('Add example actions')}
			</Button>
		</div>
	</section>

	<section class="grid gap-3">
		<Heading level={2}>{t('Recognized')}</Heading>
		{#if transcripts.length === 0}
			<p class="text-sm text-muted-foreground">
				{t(
					'What you say appears here. Turn on captions or a wake word, or use push-to-talk.'
				)}
			</p>
		{:else}
			<ul class="grid gap-2">
				{#each transcripts as transcript (transcript.id)}
					<li
						class="flex items-start gap-2 text-sm {transcript.final
							? 'text-dark-100'
							: 'text-dark-400'}"
					>
						<Badge variant="outline" size="sm">
							{transcript.source === 'push-to-talk'
								? t('Push-to-talk')
								: t('Continuous')}
						</Badge>
						<span class="min-w-0 flex-1">
							{transcript.text}
							{#if outcomes[transcript.id]}
								{@const outcome = outcomes[transcript.id]}
								<span class="mt-1 block text-xs">
									{#if outcome.uncertain}
										<span class="text-dark-400">
											{t(
												'Not sure enough, ignored as a command (probably noise)'
											)}
										</span>
									{:else if outcome.actions.length > 0}
										<span class="text-success-300">
											{t('Command "{text}" started: {actions}', {
												text: outcome.text,
												actions: outcome.actions.join(', ')
											})}
										</span>
									{:else}
										<span class="text-warning-300">
											{t(
												'Command "{text}" did not match an active voice command',
												{
													text: outcome.text
												}
											)}
										</span>
									{/if}
								</span>
							{/if}
						</span>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</Container>

{#snippet progressBar(entry: Download)}
	<div class="flex min-w-48 items-center gap-2">
		<div class="h-2 flex-1 overflow-hidden rounded-full bg-dark-700">
			<div
				class="h-full rounded-full bg-primary"
				style="width: {percent(entry.progress)}%"
			></div>
		</div>
		<span class="text-xs text-dark-400 tabular-nums">{phaseLabel(entry.progress)}</span>
		<Button
			variant="ghost"
			size="icon-sm"
			icon="ri:close-line"
			aria-label={t('Cancel download')}
			onclick={() => entry.controller.abort()}
		/>
	</div>
{/snippet}
