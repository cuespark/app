export type PaginatorOptions = {
	/** Items per page. Defaults to 50. */
	pageSize?: number;
};

/**
 * Client-side paging over a reactive list. Pass a getter so the pages follow
 * filtering and deletes; `page` stays clamped to the available pages.
 */
export class Paginator<T> {
	readonly pageSize: number;
	readonly #items: () => readonly T[];
	#page = $state(1);

	constructor(items: () => readonly T[], options: PaginatorOptions = {}) {
		this.#items = items;
		this.pageSize = Math.max(1, Math.floor(options.pageSize ?? 50));
	}

	readonly total = $derived.by(() => this.#items().length);
	readonly pageCount = $derived.by(() => Math.max(1, Math.ceil(this.total / this.pageSize)));

	/** 1-based current page. */
	get page(): number {
		return Math.min(this.#page, this.pageCount);
	}

	set page(value: number) {
		this.#page = Math.min(Math.max(Math.floor(value) || 1, 1), this.pageCount);
	}

	/** Index of the first item on the current page. */
	readonly start = $derived.by(() => (this.page - 1) * this.pageSize);
	/** Index after the last item on the current page. */
	readonly end = $derived.by(() => Math.min(this.start + this.pageSize, this.total));
	/** Items on the current page. */
	readonly items = $derived.by(() => this.#items().slice(this.start, this.end));

	/** Back to the first page, e.g. after the search or filter changed. */
	reset(): void {
		this.#page = 1;
	}
}
