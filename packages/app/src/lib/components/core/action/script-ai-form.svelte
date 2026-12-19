<script lang="ts">
	import type { ScriptAiModel } from './script-ai-model.svelte';

	import { Alert } from '@cuespark/ui/alert';
	import { InputTextarea } from '@cuespark/ui/input';

	import { useI18n } from '#lib/i18n.js';

	type Props = {
		model: ScriptAiModel;
	};

	let { model }: Props = $props();

	const { t } = useI18n();

	function handleSubmit(event: Event): void {
		event.preventDefault();
		void model.generate();
	}

	function handleKeydown(event: KeyboardEvent): void {
		if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
			handleSubmit(event);
		}
	}
</script>

<form id={model.formId} class="grid gap-4" onsubmit={handleSubmit}>
	<InputTextarea
		label={model.mode === 'edit'
			? t('Describe what to change')
			: t('Describe what the script should do')}
		placeholder={model.mode === 'edit'
			? t('Also send the result to Discord')
			: t('Count how often the trigger fired today and expose the count to later handlers')}
		rows={5}
		maxlength={2000}
		disabled={model.generating}
		bind:value={model.prompt}
		onkeydown={handleKeydown}
	/>
	<p class="text-xs text-muted-foreground">
		{t(
			'Costs 10 AI credits, plus 10 when the first script has type errors. The script replaces the field; Ctrl+Z restores it.'
		)}
	</p>
	{#if model.error}
		<Alert variant="error" description={model.error} />
	{/if}
</form>
