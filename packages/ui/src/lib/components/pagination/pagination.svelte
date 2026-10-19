<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';

	import { cn } from '../../utils';
	import { Button } from '../button';

	type Props = Omit<HTMLAttributes<HTMLElement>, 'children'> & {
		/** 1-based current page. */
		page: number;
		pageCount: number;
		onPageChange?: (page: number) => void;
		/** Pages shown on each side of the current page before collapsing into an ellipsis. */
		siblings?: number;
		/** Text before the controls, e.g. "51–100 of 2200 voices". */
		summary?: string;
		/** Accessible name of the navigation landmark. */
		label?: string;
		previousLabel?: string;
		nextLabel?: string;
		/** Accessible name of a page button. */
		pageLabel?: (page: number) => string;
	};

	let {
		page = $bindable(),
		pageCount,
		onPageChange,
		siblings = 1,
		summary,
		label = 'Pagination',
		previousLabel = 'Previous page',
		nextLabel = 'Next page',
		pageLabel = (value) => `Page ${value}`,
		class: className,
		...restProps
	}: Props = $props();

	const current = $derived(Math.min(Math.max(page, 1), Math.max(pageCount, 1)));

	/** Page numbers to show; `null` marks a collapsed range. */
	const items = $derived.by(() => {
		const pages = new Set([1, pageCount]);

		for (let value = current - siblings; value <= current + siblings; value++) {
			if (value >= 1 && value <= pageCount) {
				pages.add(value);
			}
		}

		const result: (number | null)[] = [];
		let previous = 0;

		for (const value of [...pages].sort((a, b) => a - b)) {
			// An ellipsis that would hide a single page shows that page instead.
			if (value - previous === 2) {
				result.push(previous + 1);
			} else if (value - previous > 2) {
				result.push(null);
			}

			result.push(value);
			previous = value;
		}

		return result;
	});

	function goTo(value: number): void {
		const next = Math.min(Math.max(value, 1), pageCount);

		if (next === current) {
			return;
		}

		page = next;
		onPageChange?.(next);
	}
</script>

{#if pageCount > 1}
	<nav
		{...restProps}
		aria-label={label}
		class={cn('flex flex-wrap items-center justify-between gap-3', className)}
	>
		{#if summary}
			<p class="text-xs text-dark-300 tabular-nums">{summary}</p>
		{/if}
		<div class="ml-auto flex items-center gap-1">
			<Button
				variant="ghost"
				size="icon-sm"
				icon="ri:arrow-left-s-line"
				aria-label={previousLabel}
				disabled={current <= 1}
				onclick={() => goTo(current - 1)}
			/>
			{#each items as item, index (item ?? `gap-${index}`)}
				{#if item === null}
					<span class="px-1 text-xs text-dark-300" aria-hidden="true">…</span>
				{:else}
					<Button
						variant={item === current ? 'default' : 'ghost'}
						size="sm"
						class="min-w-8 px-2 tabular-nums"
						aria-label={pageLabel(item)}
						aria-current={item === current ? 'page' : undefined}
						onclick={() => goTo(item)}
					>
						{item}
					</Button>
				{/if}
			{/each}
			<Button
				variant="ghost"
				size="icon-sm"
				icon="ri:arrow-right-s-line"
				aria-label={nextLabel}
				disabled={current >= pageCount}
				onclick={() => goTo(current + 1)}
			/>
		</div>
	</nav>
{/if}
