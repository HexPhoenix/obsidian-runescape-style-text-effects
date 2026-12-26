import { syntaxTree } from '@codemirror/language';
import type { EditorState, Extension, Line, Range } from '@codemirror/state';
import { Decoration, ViewPlugin } from '@codemirror/view';
import type { DecorationSet, EditorView, ViewUpdate } from '@codemirror/view';
import { editorLivePreviewField } from 'obsidian';
import { letterColor } from './colors';
import { hasLetterColors, lettersOf, needsLetters } from './letters';
import { classesFor, parseLine } from './parser';
import type { ParsedLine } from './parser';
import type { Scope } from './settings';

// Nomi che Obsidian dà alle zone in cui la sintassi non deve valere
const EXCLUDED = /codeblock|frontmatter|header|math|comment/i;

// Simboli Markdown che Obsidian nasconde: non contano come lettere
const HIDDEN = /formatting|string_url|link-has-alias|link-alias-pipe/;

// Riga che separa intestazione e corpo di una tabella: | --- | --- |
const TABLE_DIVIDER = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;

const hidePrefix = Decoration.replace({});
// Righe che aprono un altro blocco e quindi chiudono il paragrafo
const BLOCK_START = /^\s*(#{1,6}\s|[-*+]\s|\d+[.)]\s|>|```|~~~|\$\$|([-*_]\s*){3,}$)/;

const showPrefix = Decoration.mark({ class: 'osrs-prefix' });
const track = Decoration.mark({ class: 'osrs-track' });

/** Righe a cui si applica un prefisso: una sola, o tutto il paragrafo. */
interface Block {
	parsed: ParsedLine;
	lines: Line[];
}

/** Live Preview: disegna gli effetti sopra il testo, senza modificare la nota. */
export function createLiveExtension(scope: Scope): Extension {
	return ViewPlugin.fromClass(
		class {
			decorations: DecorationSet;

			constructor(view: EditorView) {
				this.decorations = build(view, scope);
			}

			update(update: ViewUpdate) {
				if (
					update.docChanged ||
					update.selectionSet ||
					update.viewportChanged ||
					update.focusChanged ||
					syntaxTree(update.startState) !== syntaxTree(update.state) ||
					isLivePreview(update.startState) !== isLivePreview(update.state)
				) {
					this.decorations = build(update.view, scope);
				}
			}
		},
		{ decorations: (plugin) => plugin.decorations },
	);
}

function isLivePreview(state: EditorState): boolean {
	return state.field(editorLivePreviewField, false) ?? false;
}

function build(view: EditorView, scope: Scope): DecorationSet {
	const { state } = view;
	if (!isLivePreview(state)) return Decoration.none;

	const ranges: Range<Decoration>[] = [];
	let done = -1; // fine dell'ultima riga già esaminata

	// Parte solo dalle righe visibili: la lunghezza della nota non conta
	for (const { from, to } of view.visibleRanges) {
		for (let pos = Math.max(from, done + 1); pos <= to; ) {
			const line = state.doc.lineAt(pos);
			const block = findBlock(state, line, scope);
			if (block) decorate(state, block, hasCursor(view, block), ranges);
			done = block?.lines[block.lines.length - 1]?.to ?? line.to;
			pos = done + 1;
		}
	}
	return Decoration.set(ranges, true);
}

/** Il prefisso della riga, se è valido e fuori dalle zone escluse. */
function prefixOf(state: EditorState, line: Line): ParsedLine | null {
	const parsed = parseLine(line.text);
	return parsed && !isExcluded(state, line, parsed) ? parsed : null;
}

function findBlock(state: EditorState, line: Line, scope: Scope): Block | null {
	const { doc } = state;
	let parsed = prefixOf(state, line);
	if (scope === 'line') return parsed && { parsed, lines: [line] };

	// Risale fino al prefisso che governa il paragrafo
	let first = line;
	while (!parsed) {
		if (!continues(first) || first.number === 1) return null;
		first = doc.line(first.number - 1);
		parsed = prefixOf(state, first);
	}

	// Scende fino alla fine del paragrafo o al prefisso successivo
	const lines = [first];
	for (let n = first.number + 1; n <= doc.lines; n++) {
		const next = doc.line(n);
		if (!continues(next) || prefixOf(state, next)) break;
		lines.push(next);
	}
	return { parsed, lines };
}

/** Vero se la riga può proseguire il paragrafo precedente. */
function continues(line: Line): boolean {
	return line.text.trim() !== '' && !BLOCK_START.test(line.text);
}

function decorate(
	state: EditorState,
	{ parsed, lines }: Block,
	editing: boolean,
	ranges: Range<Decoration>[],
): void {
	const classes = classesFor(parsed);
	if (editing) classes.push('osrs-still');
	const lineStyle = Decoration.line({ class: classes.join(' ') });

	// Mentre si scrive il testo è fermo: servono solo i colori per lettera
	const split = editing ? hasLetterColors(parsed) : needsLetters(parsed);
	const letters: { text: string; from: number }[] = [];

	lines.forEach((line, i) => {
		ranges.push(lineStyle.range(line.from));

		const prefix = i === 0 ? parsed.prefixLength : 0;
		const start = line.from + prefix;
		if (prefix > 0) ranges.push((editing ? showPrefix : hidePrefix).range(line.from, start));
		if (parsed.effect === 'scroll' && !editing) ranges.push(track.range(start, line.to));
		if (!split) return;

		const hidden = hiddenRanges(state, start, line.to);
		let from = start;
		for (const text of lettersOf(line.text.slice(prefix))) {
			const at = from;
			if (!hidden.some((range) => at >= range.from && at < range.to)) letters.push({ text, from });
			from += text.length;
		}
	});

	// I colori si distribuiscono su tutto il blocco
	letters.forEach(({ text, from }, index) => {
		if (text.trim() === '') return;
		const color = letterColor(parsed, index, letters.length);
		const style = `--osrs-i: ${index};` + (color ? ` --osrs-color: ${color};` : '');
		ranges.push(
			Decoration.mark({ class: 'osrs-letter', attributes: { style } }).range(from, from + text.length),
		);
	});
}

/** Vero se il cursore, o una selezione, tocca il blocco nell'editor attivo. */
function hasCursor(view: EditorView, { lines }: Block): boolean {
	const from = lines[0]?.from ?? 0;
	const to = lines[lines.length - 1]?.to ?? from;
	return (
		view.hasFocus &&
		view.state.selection.ranges.some((range) => range.from <= to && range.to >= from)
	);
}

function hiddenRanges(state: EditorState, from: number, to: number): { from: number; to: number }[] {
	const found: { from: number; to: number }[] = [];
	syntaxTree(state).iterate({
		from,
		to,
		enter: (node) => {
			if (HIDDEN.test(node.name)) found.push({ from: node.from, to: node.to });
		},
	});
	return found;
}

function isExcluded(state: EditorState, line: Line, parsed: ParsedLine): boolean {
	// Quattro spazi o un tab iniziale: per Markdown è un blocco di codice
	if (/^(\t| {4})/.test(line.text)) return true;

	let excluded = false;
	syntaxTree(state).iterate({
		from: line.from,
		to: line.from + parsed.prefixLength,
		enter: (node) => {
			if (EXCLUDED.test(node.name)) excluded = true;
		},
	});
	return excluded || isInTable(state, line);
}

function isInTable(state: EditorState, line: Line): boolean {
	const { doc } = state;
	// Intestazione: la riga di separazione è subito sotto
	if (line.number < doc.lines && TABLE_DIVIDER.test(doc.line(line.number + 1).text)) return true;
	// Corpo: la riga di separazione è più in alto, senza righe vuote in mezzo
	for (let n = line.number - 1; n >= 1; n--) {
		const { text } = doc.line(n);
		if (text.trim() === '') return false;
		if (text.includes('|') && TABLE_DIVIDER.test(text)) return true;
	}
	return false;
}
