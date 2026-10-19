/** A button joined to the right side of an `InputText`, next to the copy and password toggles. */
export type InputTextAction = {
	icon: string;
	/** Tooltip and accessible label. */
	label: string;
	onClick: () => void;
	disabled?: boolean;
};
