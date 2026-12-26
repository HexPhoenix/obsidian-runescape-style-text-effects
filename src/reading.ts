import { needsLetters, splitLetters } from './letters';
import { classesFor, parseLine } from './parser';
import type { ParsedLine } from './parser';
import type { Scope } from './settings';

/**
 * Reading view: looks for prefixed lines inside paragraphs.
 * Code, YAML properties and tables are not <p> elements, so they are left out.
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
				// This line continues the block opened by an earlier prefix
				if (br) current.nodes.push(br);
				current.nodes.push(...nodes);
			}
		}
		blocks.forEach(({ parsed, nodes }) => styleBlock(nodes, parsed));
	});
}

/** A <p> can hold several lines: `br` is the line break before the line. */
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

	// Removes the prefix and moves the nodes into a <span>,
	// so that inner bold text and links stay intact
	const span = first.ownerDocument.createElement('span');
	span.classList.add(...classesFor(parsed));
	first.parentNode.insertBefore(span, first);
	first.textContent = (first.textContent ?? '').slice(parsed.prefixLength);

	let target = span;
	if (parsed.effect === 'scroll') {
		// The line clips, and its content scrolls inside it
		target = first.ownerDocument.createElement('span');
		target.classList.add('osrs-track');
		span.appendChild(target);
	}
	nodes.forEach((n) => target.appendChild(n));

	if (needsLetters(parsed)) splitLetters(span, parsed);
}
