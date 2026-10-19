<script lang="ts">
	import type { RankRecord } from '../../lib/types';

	import Icon from '@iconify/svelte';

	import { cn } from '@cuespark/plugin/utils';
	import { tooltip } from '@cuespark/ui/attachments';
	import { Badge } from '@cuespark/ui/badge';
	import { Button } from '@cuespark/ui/button';
	import { InputCheckbox } from '@cuespark/ui/input';

	import RankIcon from './rank-icon.svelte';

	type Props = {
		rank: RankRecord;
		pointsLabel: string;
		usersLabel: string;
		selectLabel: string;
		deleteLabel: string;
		selected?: boolean;
		onSelectedChange?: (selected: boolean, shiftKey: boolean) => void;
		onDelete: () => void;
		onOpen?: () => void;
	};

	let {
		rank,
		pointsLabel,
		usersLabel,
		selectLabel,
		deleteLabel,
		selected = false,
		onSelectedChange,
		onDelete,
		onOpen
	}: Props = $props();

	let shiftKey = false;
</script>

<div class="relative min-w-0 p-2">
	<div
		class="group/card flex min-w-0 items-center gap-3 rounded-md px-3 py-1.5 transition-colors hover:bg-dark-700/40"
	>
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<!-- svelte-ignore a11y_click_events_have_key_events -->
		<div
			class={cn(
				'shrink-0 transition-opacity',
				!selected && 'opacity-0 group-hover/card:opacity-100 focus-within:opacity-100'
			)}
			onclick={(event) => event.stopPropagation()}
			onmousedown={(event) => {
				shiftKey = event.shiftKey;
			}}
		>
			<InputCheckbox
				inline
				aria-label={selectLabel}
				bind:checked={() => selected, (value) => onSelectedChange?.(value, shiftKey)}
			/>
		</div>

		<button
			type="button"
			class="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
			onclick={() => onOpen?.()}
		>
			<RankIcon icon={rank.icon} />

			<div class="flex min-w-0 flex-1 flex-col gap-1">
				<span class="truncate text-base font-semibold text-dark-50">{rank.name}</span>
				<span class="flex flex-wrap items-center gap-1.5">
					<Badge size="sm" variant="secondary">
						{rank.pointsRequired}
						{pointsLabel}
					</Badge>
					<Badge size="sm" variant="outline">
						<Icon icon="ri:user-line" />
						{usersLabel}
					</Badge>
				</span>
			</div>
		</button>

		<div class="flex shrink-0 items-center gap-1">
			<Button
				variant="ghost"
				size="icon"
				icon="ri:delete-bin-line"
				class="opacity-0 transition-opacity group-hover/card:opacity-100 focus-visible:opacity-100"
				aria-label={deleteLabel}
				onclick={(event) => {
					event.stopPropagation();
					onDelete();
				}}
				{@attach tooltip(() => deleteLabel)}
			/>
		</div>
	</div>
</div>
