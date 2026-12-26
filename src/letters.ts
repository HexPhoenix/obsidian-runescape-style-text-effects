import { letterColor } from './colors';
import type { ParsedLine } from './parser';

// A character as the reader sees it: keeps composed emoji and accents together
const LETTER = /\p{RI}{2}|.(?:\p{M}|\p{Emoji_Modifier}|\u20E3|\u200D.)*/gsu;

// Parts that must not be split: math, embedded notes, vector images
const SKIP = '.math, mjx-container, .internal-embed, svg';

/** Splits a text into letters. */
export function lettersOf(text: string): string[] {
	return text.match(LETTER) ?? [];
}

/** True if the color changes from one letter to the next. */
export function hasLetterColors(line: ParsedLine): boolean {
	return line.color === 'rainbow' || !!line.color?.startsWith('pattern');
}

/** True if the color or the effect works on individual letters. */
export function needsLetters(line: ParsedLine): boolean {
	return (
		hasLetterColors(line) ||
		line.effect === 'wave' ||
		line.effect === 'wave2' ||
		line.effect === 'shake'
	);
}

/** Wraps each letter in a <span> with its index and, if needed, its color. */
export function splitLetters(root: HTMLElement, line: ParsedLine): void {
	const doc = root.ownerDocument;
	const pieces: { node: Text; letters: string[] }[] = [];
	collect(root, pieces);

	const total = pieces.reduce((sum, piece) => sum + piece.letters.length, 0);
	let index = 0;

	for (const { node, letters } of pieces) {
		const fragment = doc.createDocumentFragment();
		for (const letter of letters) {
			if (letter.trim() === '') {
				// Spaces stay plain text, so the line wraps as usual
				fragment.appendChild(doc.createTextNode(letter));
			} else {
				const span = doc.createElement('span');
				span.classList.add('osrs-letter');
				span.style.setProperty('--osrs-i', String(index));
				const color = letterColor(line, index, total);
				if (color) span.style.setProperty('--osrs-color', color);
				span.textContent = letter;
				fragment.appendChild(span);
			}
			index++;
		}
		node.replaceWith(fragment);
	}
}

function collect(parent: Node, pieces: { node: Text; letters: string[] }[]): void {
	parent.childNodes.forEach((node) => {
		if (node.nodeType === Node.TEXT_NODE) {
			const letters = lettersOf(node.textContent ?? '');
			if (letters.length > 0) pieces.push({ node: node as Text, letters });
		} else if (node.nodeType === Node.ELEMENT_NODE && !(node as Element).matches(SKIP)) {
			collect(node, pieces);
		}
	});
}
