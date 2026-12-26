/** Character that starts a line with effects: |red:wave:Text */
export const MARKER = '|';

const COLOR = 'yellow|red|green|cyan|purple|white|flash[1-3]|glow[1-3]|rainbow|pattern[0-9a-z]{1,8}';
const EFFECT = 'wave2?|shake|slide|scroll';

// marker, optional color, optional effect, spaces, then some text
const PREFIX = new RegExp(`^\\s*\\${MARKER}(?:(${COLOR}):)?(?:(${EFFECT}):)?[ \\t]*(?=\\S)`);

export interface ParsedLine {
	color: string | null;
	effect: string | null;
	/** Length of the prefix, in characters, so it can be hidden */
	prefixLength: number;
}

/** Returns null if the line does not use our syntax. */
export function parseLine(text: string): ParsedLine | null {
	const match = PREFIX.exec(text);
	if (!match) return null;

	const color = match[1] ?? null;
	const effect = match[2] ?? null;
	if (!color && !effect) return null;

	return { color, effect, prefixLength: match[0].length };
}

/** CSS classes for a parsed line. */
export function classesFor(line: ParsedLine): string[] {
	const classes = ['osrs-text'];
	if (line.color) {
		// "patternq3q3" uses one shared class: its colors are set in code
		classes.push(line.color.startsWith('pattern') ? 'osrs-pattern' : `osrs-${line.color}`);
	}
	if (line.effect) classes.push(`osrs-${line.effect}`);
	return classes;
}
