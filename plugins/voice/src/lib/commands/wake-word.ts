import { levenshtein, tokens } from './text';

/** Words people say before a wake word ("hey Kit", "oké Kit"). */
const FILLERS = new Set(['hey', 'he', 'hi', 'ok', 'oke', 'okay', 'yo', 'hallo', 'hoi']);

function sameWord(heard: string, expected: string): boolean {
	if (heard === expected) return true;
	// "Kit" is often heard as "kid", "kitt" or "git".
	return expected.length >= 3 && levenshtein(heard, expected) <= 1;
}

/**
 * When `text` starts with the wake word, returns the rest (normalized, possibly empty).
 * Returns `null` when the wake word isn't there.
 */
export function stripWakeWord(text: string, wakeWord: string): string | null {
	const wake = tokens(wakeWord);
	const heard = tokens(text);
	if (wake.length === 0 || heard.length < wake.length) {
		return null;
	}

	const startsAt = (offset: number) =>
		wake.every((word, index) => {
			const candidate = heard[offset + index];
			return candidate !== undefined && sameWord(candidate, word);
		});

	if (startsAt(0)) {
		return heard.slice(wake.length).join(' ');
	}
	if (FILLERS.has(heard[0]) && startsAt(1)) {
		return heard.slice(wake.length + 1).join(' ');
	}
	return null;
}
