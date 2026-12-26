import { letterColor } from './colors';
import type { ParsedLine } from './parser';

// Un carattere come lo vede chi legge: tiene unite emoji composte e accenti
const LETTER = /\p{RI}{2}|.(?:\p{M}|\p{Emoji_Modifier}|\u20E3|\u200D.)*/gsu;

// Parti da non spezzare: formule, note incorporate, immagini vettoriali
const SKIP = '.math, mjx-container, .internal-embed, svg';

/** Divide un testo in lettere. */
export function lettersOf(text: string): string[] {
	return text.match(LETTER) ?? [];
}

/** Vero se il colore cambia da una lettera all'altra. */
export function hasLetterColors(line: ParsedLine): boolean {
	return line.color === 'rainbow' || !!line.color?.startsWith('pattern');
}

/** Vero se colore o effetto lavorano su ogni singola lettera. */
export function needsLetters(line: ParsedLine): boolean {
	return (
		hasLetterColors(line) ||
		line.effect === 'wave' ||
		line.effect === 'wave2' ||
		line.effect === 'shake'
	);
}

/** Racchiude ogni lettera in uno <span> con il suo indice e, se serve, il colore. */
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
				// Gli spazi restano testo normale: la riga va a capo come sempre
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
