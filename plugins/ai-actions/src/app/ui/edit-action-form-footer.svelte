<script lang="ts">
	import type { EditActionModel } from '../../lib/edit-with-ai.svelte';

	import { Button } from '@cuespark/ui/button';

	type Props = {
		model: EditActionModel;
	};

	let { model }: Props = $props();

	const t = $derived(model.app.i18n.t);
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
		{model.generating ? t('Generating…') : t('Apply')}
	</Button>
</div>
