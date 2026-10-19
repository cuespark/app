import type { HotkeyEventContext, HotkeyRegisterOptions } from './types';

import {
	isRegistered as isShortcutRegistered,
	register as registerGlobalShortcut,
	unregister as unregisterGlobalShortcut
} from '@tauri-apps/plugin-global-shortcut';

import { translate } from '#lib/i18n.js';

import { getApp } from '../registry';
import { formatShortcutLabel, normalizeShortcut, parseShortcut } from './shortcut';

export type { HotkeyEventContext, HotkeyRegisterOptions } from './types';

type HotkeyHandler = (context: HotkeyEventContext) => void;

type HotkeyListener = {
	onPress: HotkeyHandler;
	onRelease?: HotkeyHandler;
};

type ShortcutEntry = {
	listeners: Set<HotkeyListener>;
	registered: boolean;
	/** Between the first `Pressed` and `Released`, so held keys don't re-trigger release listeners. */
	pressed: boolean;
};

function buildContext(shortcut: string, state: 'pressed' | 'released'): HotkeyEventContext {
	const { modifiers, key } = parseShortcut(shortcut);

	return {
		shortcut,
		modifiers,
		key,
		state
	};
}

function isAlreadyRegisteredError(error: unknown): boolean {
	const message = error instanceof Error ? error.message : String(error);
	return /already registered/i.test(message);
}

export class HotkeyManager {
	private readonly registry = new Map<string, ShortcutEntry>();
	/** Serializes register/unregister per shortcut so activate↔deactivate races cannot fight Tauri. */
	private readonly chains = new Map<string, Promise<unknown>>();

	/**
	 * Calls `handler` when the shortcut is pressed. With `onRelease`, the press fires once per
	 * hold and `onRelease` fires when the key is let go (push-to-talk).
	 */
	register(
		shortcut: string,
		handler: HotkeyHandler,
		options: HotkeyRegisterOptions = {}
	): () => void {
		const normalized = normalizeShortcut(shortcut);

		if (!normalized) {
			return () => {};
		}

		let entry = this.registry.get(normalized);

		if (!entry) {
			entry = { listeners: new Set(), registered: false, pressed: false };
			this.registry.set(normalized, entry);
		}

		const listener: HotkeyListener = { onPress: handler, onRelease: options.onRelease };
		entry.listeners.add(listener);
		void this.enqueue(normalized, () => this.syncRegistration(normalized, entry));

		return () => {
			const current = this.registry.get(normalized);

			if (!current) {
				return;
			}

			current.listeners.delete(listener);
			void this.enqueue(normalized, () => this.syncRegistration(normalized, current));
		};
	}

	async isRegistered(shortcut: string): Promise<boolean> {
		const normalized = normalizeShortcut(shortcut);

		if (!normalized) {
			return false;
		}

		try {
			return await isShortcutRegistered(normalized);
		} catch {
			return false;
		}
	}

	/** Invoke registered hotkey listeners as if the shortcut was pressed. */
	trigger(shortcut: string): boolean {
		const normalized = normalizeShortcut(shortcut);

		if (!normalized) {
			return false;
		}

		const entry = this.registry.get(normalized);

		if (!entry || entry.listeners.size === 0) {
			return false;
		}

		const context = buildContext(normalized, 'pressed');
		for (const listener of entry.listeners) {
			listener.onPress(context);
		}
		return true;
	}

	private enqueue(shortcut: string, op: () => Promise<void>): Promise<void> {
		const previous = this.chains.get(shortcut) ?? Promise.resolve();
		const next = previous.catch(() => {}).then(op);
		this.chains.set(shortcut, next);

		void next.finally(() => {
			if (this.chains.get(shortcut) === next) {
				this.chains.delete(shortcut);
			}
		});

		return next;
	}

	private emitPressed(shortcut: string, entry: ShortcutEntry): void {
		const repeat = entry.pressed;
		entry.pressed = true;
		const context = buildContext(shortcut, 'pressed');

		for (const listener of entry.listeners) {
			// Key repeat while held: press-only listeners keep their old behaviour.
			if (repeat && listener.onRelease) {
				continue;
			}
			listener.onPress(context);
		}
	}

	private emitReleased(shortcut: string, entry: ShortcutEntry): void {
		if (!entry.pressed) {
			return;
		}
		entry.pressed = false;
		const context = buildContext(shortcut, 'released');

		for (const listener of entry.listeners) {
			listener.onRelease?.(context);
		}
	}

	private async syncRegistration(shortcut: string, entry: ShortcutEntry): Promise<void> {
		if (entry.listeners.size > 0) {
			if (entry.registered) {
				return;
			}

			await this.registerWithTauri(shortcut, entry);
			return;
		}

		if (!entry.registered) {
			if (this.registry.get(shortcut) === entry) {
				this.registry.delete(shortcut);
			}
			return;
		}

		await this.unregisterWithTauri(shortcut, entry);

		if (entry.listeners.size === 0 && this.registry.get(shortcut) === entry) {
			this.registry.delete(shortcut);
		}
	}

	private async registerWithTauri(shortcut: string, entry: ShortcutEntry): Promise<void> {
		try {
			await this.bindShortcut(shortcut, entry);
			entry.registered = true;
		} catch (error) {
			if (isAlreadyRegisteredError(error)) {
				try {
					await unregisterGlobalShortcut(shortcut);
					await this.bindShortcut(shortcut, entry);
					entry.registered = true;
					return;
				} catch (retryError) {
					this.reportRegistrationFailure(shortcut, retryError);
					return;
				}
			}

			this.reportRegistrationFailure(shortcut, error);
		}
	}

	private async bindShortcut(shortcut: string, entry: ShortcutEntry): Promise<void> {
		await registerGlobalShortcut(shortcut, (event) => {
			if (event.state === 'Pressed') {
				this.emitPressed(shortcut, entry);
			} else {
				this.emitReleased(shortcut, entry);
			}
		});
	}

	private reportRegistrationFailure(shortcut: string, error: unknown): void {
		console.warn(`Failed to register global shortcut "${shortcut}":`, error);

		try {
			getApp().toast.create({
				id: `hotkey-register-failed:${shortcut}`,
				title: translate('Hotkey could not be registered'),
				description: translate(
					'"{shortcut}" may already be in use by another application.',
					{ shortcut: formatShortcutLabel(shortcut) }
				),
				variant: 'warning'
			});
		} catch {
			// App may not be booted yet during tests.
		}
	}

	private async unregisterWithTauri(shortcut: string, entry: ShortcutEntry): Promise<void> {
		try {
			await unregisterGlobalShortcut(shortcut);
		} catch (error) {
			console.warn(`Failed to unregister global shortcut "${shortcut}":`, error);
		} finally {
			entry.registered = false;
		}
	}
}
