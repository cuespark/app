<script lang="ts">
	import type { ScriptAiModel } from './script-ai-model.svelte';

	import { Button } from '@cuespark/ui/button';

	import { useI18n } from '#lib/i18n.js';

	type Props = {
		model: ScriptAiModel;
	};

	let { model }: Props = $props();

	const { t } = useI18n();
</script>

<div class="flex flex-wrap items-center justify-end gap-2">
	<Button variant="ghost" onclick={() => model.close()}>
		{t('Cancel')}
	</Button>
	<Button
		type="submit"
		form={model.formId}
		icon="ri:sparkling-2-line"
		disabled={!model.canSubmit}
		isLoading={model.generating}
	>
		{model.generating ? t('Generating…') : t('Generate')}
	</Button>
</div>
