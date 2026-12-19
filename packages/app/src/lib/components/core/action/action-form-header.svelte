<script lang="ts">
	import type { ActionEditorActionDefinition } from '#lib/core/action/action-editor-actions.svelte.js';
	import type { Action as ActionType } from '#lib/core/action/action.svelte.js';

	import { Button } from '@cuespark/ui/button';

	import { getApp } from '#lib/core/registry.js';
	import { useI18n } from '#lib/i18n.js';

	import ActionIdCopy from './action-id-copy.svelte';

	type Props = {
		action: ActionType;
	};

	let { action }: Props = $props();
	const { t } = useI18n();

	const title = $derived(
		action.id != null ? t('Edit {name}', { name: action.name }) : t('New Action')
	);

	const canTest = $derived(
		action.hasTestableTriggers &&
			!action.execution.state.isRunning &&
			action.handlers.length > 0
	);

	let runningEditorAction = $state<string | null>(null);

	// Plugin buttons; `isAvailable` sees the form state, so it re-runs as the form changes.
	const editorActions = $derived(
		getApp().actions.editorActions.items.filter(
			(item) => item.isAvailable?.(action.toEditorRecord()) !== false
		)
	);

	async function runEditorAction(item: ActionEditorActionDefinition): Promise<void> {
		runningEditorAction = item.id;
		try {
			await item.run({
				getRecord: () => action.toEditorRecord(),
				apply: (changes) => action.applyChanges(changes),
				close: () => action.close()
			});
		} catch (error) {
			console.error(`Editor action ${item.id} failed`, error);
			getApp().toast.create({
				title: t('{label} failed', { label: item.label }),
				description: error instanceof Error ? error.message : String(error),
				variant: 'error'
			});
		} finally {
			runningEditorAction = null;
		}
	}

	function handleClone(): void {
		const clone = action.clone();
		action.close();
		clone.open();
	}

	async function handleTest(): Promise<void> {
		await action.test();
	}
</script>

<div class="flex w-full items-start justify-between gap-4">
	<div class="flex min-w-0 flex-col gap-1">
		<h2 class="min-w-0 truncate text-2xl font-bold">{title}</h2>
		{#if action.id != null}
			<ActionIdCopy id={action.id} />
		{/if}
	</div>
	<div class="flex shrink-0 items-center gap-2">
		{#each editorActions as item (item.id)}
			<Button
				type="button"
				size="sm"
				variant="outline"
				disabled={runningEditorAction != null}
				isLoading={runningEditorAction === item.id}
				onclick={() => void runEditorAction(item)}
				icon={item.icon}
			>
				{item.label}
			</Button>
		{/each}
		{#if action.id != null}
			<Button
				type="button"
				size="sm"
				variant="outline"
				onclick={handleClone}
				icon="ri:stack-line"
			>
				{t('Clone')}
			</Button>
		{/if}
		<Button
			type="button"
			size="sm"
			variant="outline"
			disabled={!canTest}
			onclick={() => void handleTest()}
			icon="ri:play-line"
		>
			{t('Test')}
		</Button>
	</div>
</div>
