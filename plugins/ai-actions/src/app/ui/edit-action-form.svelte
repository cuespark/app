<script lang="ts">
	import type { EditActionModel } from '../../lib/edit-with-ai.svelte';

	import { Alert } from '@cuespark/ui/alert';
	import { Button } from '@cuespark/ui/button';
	import { InputTextarea } from '@cuespark/ui/input';

	type Props = {
		model: EditActionModel;
	};

	let { model }: Props = $props();

	const t = $derived(model.app.i18n.t);

	const examples = $derived([
		t('Also run it with the hotkey Ctrl+Shift+H'),
		t('Wait 3 seconds before the last step'),
		t('Write the result to the log')
	]);

	function handleSubmit(event: Event): void {
		event.preventDefault();
		void model.apply();
	}

	function handleKeydown(event: KeyboardEvent): void {
		if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
			handleSubmit(event);
		}
	}
</script>

<form id={model.formId} class="grid gap-4" onsubmit={handleSubmit}>
	<InputTextarea
		label={t('Describe what to change')}
		placeholder={t('Only run it on weekdays')}
		rows={4}
		maxlength={2000}
		disabled={model.generating}
		bind:value={model.prompt}
		onkeydown={handleKeydown}
	/>
	<div class="flex flex-wrap gap-2">
		{#each examples as example (example)}
			<Button
				type="button"
				variant="outline"
				size="sm"
				disabled={model.generating}
				onclick={() => (model.prompt = example)}
			>
				{example}
			</Button>
		{/each}
	</div>
	<p class="text-xs text-muted-foreground">
		{t('Costs 10 AI credits, plus 10 when the first answer needs a correction.')}
	</p>
	{#if model.error}
		<Alert variant="error" description={model.error} />
	{/if}
</form>
