import { similarity, tokens } from './text';

export type PhraseMatchMode = 'contains' | 'equals' | 'starts-with';

/** Speech recognition rarely gets every letter right, so fuzzy matching allows small errors. */
const FUZZY_THRESHOLD = 0.8;

/** Phrases are entered one per line or separated with `|`. */
export function splitPhrases(value: unknown): string[] {
	if (typeof value !== 'string') {
		return [];
	}
	return value
		.split(/[\n|]/)
		.map((phrase) => phrase.trim())
		.filter(Boolean);
}

function windowMatches(
	textTokens: string[],
	phraseTokens: string[],
	mode: PhraseMatchMode,
	fuzzy: boolean
): boolean {
	const phrase = phraseTokens.join(' ');
	const text = textTokens.join(' ');
	// Compared without spaces, so "in game" / "in-game" still match "ingame".
	const compactPhrase = phraseTokens.join('');
	const matches = (candidate: string[]) => {
		const compact = candidate.join('');
		return (
			compact === compactPhrase ||
			(fuzzy && similarity(compact, compactPhrase) >= FUZZY_THRESHOLD)
		);
	};

	if (mode === 'equals') {
		return text === phrase || matches(textTokens);
	}

	if (` ${text} `.includes(` ${phrase} `) && mode === 'contains') {
		return true;
	}

	// Recognition may split or join words, or add one ("change the scene"), so also try
	// windows one word shorter and longer than the phrase.
	const size = phraseTokens.length;
	const sizes = fuzzy ? [size, size + 1, size - 1] : [size, size + 1];
	for (const windowSize of sizes) {
		if (windowSize < 1 || windowSize > textTokens.length) continue;
		const starts = mode === 'starts-with' ? 1 : textTokens.length - windowSize + 1;
		for (let start = 0; start < starts; start++) {
			if (matches(textTokens.slice(start, start + windowSize))) {
				return true;
			}
		}
	}
	return false;
}

/** Returns the first phrase that matches `text`, or `null`. */
export function matchPhrase(
	text: string,
	phrases: string[],
	mode: PhraseMatchMode,
	fuzzy: boolean
): string | null {
	const textTokens = tokens(text);
	if (textTokens.length === 0) {
		return null;
	}
	for (const phrase of phrases) {
		const phraseTokens = tokens(phrase);
		if (phraseTokens.length && windowMatches(textTokens, phraseTokens, mode, fuzzy)) {
			return phrase;
		}
	}
	return null;
}
