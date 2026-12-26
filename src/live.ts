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

// Names Obsidian gives to the areas where the syntax must not apply
const EXCLUDED = /codeblock|frontmatter|header|math|comment/i;

// Markdown symbols that Obsidian hides: they do not count as letters
const HIDDEN = /formatting|string_url|link-has-alias|link-alias-pipe/;

// Line between the header and the body of a table: | --- | --- |
const TABLE_DIVIDER = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;

const hidePrefix = Decoration.replace({});
// Lines that open another block and therefore end the paragraph
const BLOCK_START = /^\s*(#{1,6}\s|[-*+]\s|\d+[.)]\s|>|```|~~~|\$\$|([-*_]\s*){3,}$)/;

const showPrefix = Decoration.mark({ class: 'osrs-prefix' });
const track = Decoration.mark({ class: 'osrs-track' });

/** Lines a prefix applies to: just one, or the whole paragraph. */
interface Block {
	parsed: ParsedLine;
	lines: Line[];
}

/** Live Preview: draws the effects over the text, without changing the note. */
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
	let done = -1; // end of the last line already checked

	// Starts from visible lines only, so the length of the note does not matter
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

/** The line's prefix, if it is valid and outside the excluded areas. */
function prefixOf(state: EditorState, line: Line): ParsedLine | null {
	const parsed = parseLine(line.text);
	return parsed && !isExcluded(state, line, parsed) ? parsed : null;
}

function findBlock(state: EditorState, line: Line, scope: Scope): Block | null {
	const { doc } = state;
	let parsed = prefixOf(state, line);
	if (scope === 'line') return parsed && { parsed, lines: [line] };

	// Goes up to the prefix that governs the paragraph
	let first = line;
	while (!parsed) {
		if (!continues(first) || first.number === 1) return null;
		first = doc.line(first.number - 1);
		parsed = prefixOf(state, first);
	}

	// Goes down to the end of the paragraph or to the next prefix
	const lines = [first];
	for (let n = first.number + 1; n <= doc.lines; n++) {
		const next = doc.line(n);
		if (!continues(next) || prefixOf(state, next)) break;
		lines.push(next);
	}
	return { parsed, lines };
}

/** True if the line can continue the previous paragraph. */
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

	// The text stays still while editing: only per-letter colors are needed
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

	// Colors are spread across the whole block
	letters.forEach(({ text, from }, index) => {
		if (text.trim() === '') return;
		const color = letterColor(parsed, index, letters.length);
		const style = `--osrs-i: ${index};` + (color ? ` --osrs-color: ${color};` : '');
		ranges.push(
			Decoration.mark({ class: 'osrs-letter', attributes: { style } }).range(from, from + text.length),
		);
	});
}

/** True if the cursor, or a selection, touches the block in the active editor. */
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
	// Four leading spaces or a tab: Markdown treats it as a code block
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
	// Header: the divider is right below
	if (line.number < doc.lines && TABLE_DIVIDER.test(doc.line(line.number + 1).text)) return true;
	// Body: the divider is further up, with no blank lines in between
	for (let n = line.number - 1; n >= 1; n--) {
		const { text } = doc.line(n);
		if (text.trim() === '') return false;
		if (text.includes('|') && TABLE_DIVIDER.test(text)) return true;
	}
	return false;
}
