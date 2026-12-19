import type { NewActionRecord } from './stored-action';

/** Form state of the open action editor, including unsaved changes. */
export type ActionEditorRecord = Omit<NewActionRecord, 'id'> & {
	/** Missing while the action has never been saved. */
	id?: number;
};

/** The parts of an action an editor action may replace. */
export type ActionEditorChanges = Pick<NewActionRecord, 'name' | 'group' | 'triggers' | 'handlers'>;

export type ActionEditorContext = {
	/** Current form state of the editor, including unsaved changes. */
	getRecord(): ActionEditorRecord;
	/**
	 * Replace the form content. Nothing is saved: the user still saves, and Cancel restores
	 * the action as it was when the editor opened.
	 */
	apply(changes: ActionEditorChanges): void;
	/** Close the editor; unsaved changes are discarded. */
	close(): void;
};

/** A button in the action editor header, added by a plugin. */
export type ActionEditorActionDefinition = {
	/** Unique id, for example `my-plugin:explain`. */
	id: string;
	/** Already translated. */
	label: string;
	icon?: string;
	/** Hide the button when this returns `false`; re-evaluated while the editor is open. */
	isAvailable?: (record: ActionEditorRecord) => boolean;
	run: (context: ActionEditorContext) => void | Promise<void>;
};

type Registration = { definition: ActionEditorActionDefinition; owner?: string };

/** Buttons that plugins add to the action editor header. */
export class ActionEditorActions {
	#registrations: Registration[] = $state.raw([]);

	get items(): ActionEditorActionDefinition[] {
		return this.#registrations.map((registration) => registration.definition);
	}

	/** Adds (or replaces, by id) a button. Returns a function that removes it. */
	register(definition: ActionEditorActionDefinition, owner?: string): () => void {
		const registration = { definition, owner };
		this.#registrations = [
			...this.#registrations.filter((item) => item.definition.id !== definition.id),
			registration
		];

		return () => {
			this.#registrations = this.#registrations.filter((item) => item !== registration);
		};
	}

	unregisterByOwner(owner: string): void {
		this.#registrations = this.#registrations.filter((item) => item.owner !== owner);
	}
}
