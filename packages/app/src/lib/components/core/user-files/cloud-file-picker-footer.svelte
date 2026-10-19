<script lang="ts">
	import { Button } from '@cuespark/ui/button';

	import { useI18n } from '#lib/i18n.js';

	type Props = {
		onCancel: () => void;
	};

	let { onCancel }: Props = $props();
	const { t } = useI18n();
</script>

<div class="flex justify-end">
	<Button type="button" variant="outline" onclick={onCancel}>{t('Cancel')}</Button>
</div>
