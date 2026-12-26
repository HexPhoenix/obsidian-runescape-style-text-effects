import { needsLetters, splitLetters } from './letters';
import { classesFor, parseLine } from './parser';
import type { ParsedLine } from './parser';
import type { Scope } from './settings';

/**
 * Modalità Lettura: cerca le righe con prefisso nei paragrafi.
 * Codice, proprietà YAML e tabelle non sono <p>, quindi restano esclusi.
 */
export function processReadingView(el: HTMLElement, scope: Scope): void {
	el.querySelectorAll('p').forEach((p) => {
		let current: { parsed: ParsedLine; nodes: Node[] } | null = null;
		const blocks: { parsed: ParsedLine; nodes: Node[] }[] = [];

		for (const { nodes, br } of splitLines(p)) {
			const parsed = parsePrefix(nodes);
			if (parsed) {
				current = { parsed, nodes };
				blocks.push(current);
			} else if (current && scope === 'paragraph') {
				// La riga continua il blocco aperto da un prefisso precedente
				if (br) current.nodes.push(br);
				current.nodes.push(...nodes);
			}
		}
		blocks.forEach(({ parsed, nodes }) => styleBlock(nodes, parsed));
	});
}

/** Un <p> può contenere più righe: `br` è l'interruzione che precede la riga. */
function splitLines(p: HTMLElement): { nodes: Node[]; br: Node | null }[] {
	const lines: { nodes: Node[]; br: Node | null }[] = [];
	let line: { nodes: Node[]; br: Node | null } = { nodes: [], br: null };
	lines.push(line);
	p.childNodes.forEach((node) => {
		if (node.nodeName === 'BR') {
			line = { nodes: [], br: node };
			lines.push(line);
		} else {
			line.nodes.push(node);
		}
	});
	return lines;
}

function parsePrefix(nodes: Node[]): ParsedLine | null {
	const first = nodes[0];
	if (!first || first.nodeType !== Node.TEXT_NODE) return null;

	const parsed = parseLine(nodes.map((n) => n.textContent ?? '').join(''));
	const available = first.textContent?.length ?? 0;
	return parsed && available >= parsed.prefixLength ? parsed : null;
}

function styleBlock(nodes: Node[], parsed: ParsedLine): void {
	const first = nodes[0];
	if (!first?.parentNode || !first.ownerDocument) return;

	// Toglie il prefisso e sposta i nodi in uno <span>:
	// così grassetti e link interni restano intatti
	const span = first.ownerDocument.createElement('span');
	span.classList.add(...classesFor(parsed));
	first.parentNode.insertBefore(span, first);
	first.textContent = (first.textContent ?? '').slice(parsed.prefixLength);

	let target = span;
	if (parsed.effect === 'scroll') {
		// La riga ritaglia, il contenuto scorre al suo interno
		target = first.ownerDocument.createElement('span');
		target.classList.add('osrs-track');
		span.appendChild(target);
	}
	nodes.forEach((n) => target.appendChild(n));

	if (needsLetters(parsed)) splitLetters(span, parsed);
}
