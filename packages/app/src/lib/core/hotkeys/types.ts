import { formatShortcutLabel, normalizeShortcut, parseShortcut } from './shortcut';

export type HotkeyEventContext = {
	shortcut: string;
	modifiers: string[];
	key: string;
	/** `pressed` for key-down handlers, `released` for `onRelease`. */
	state?: 'pressed' | 'released';
};

export type HotkeyRegisterOptions = {
	/** Called when the shortcut is released (push-to-talk). */
	onRelease?: (context: HotkeyEventContext) => void;
};

export { formatShortcutLabel, normalizeShortcut, parseShortcut };
