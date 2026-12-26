/** Carattere che apre una riga con effetti: |red:wave:Testo */
export const MARKER = '|';

const COLOR = 'yellow|red|green|cyan|purple|white|flash[1-3]|glow[1-3]|rainbow|pattern[0-9a-z]{1,8}';
const EFFECT = 'wave2?|shake|slide|scroll';

// marcatore, colore facoltativo, effetto facoltativo, spazi, poi del testo
const PREFIX = new RegExp(`^\\s*\\${MARKER}(?:(${COLOR}):)?(?:(${EFFECT}):)?[ \\t]*(?=\\S)`);

export interface ParsedLine {
	color: string | null;
	effect: string | null;
	/** Quanti caratteri occupa il prefisso, da nascondere */
	prefixLength: number;
}

/** Restituisce null se la riga non usa la nostra sintassi. */
export function parseLine(text: string): ParsedLine | null {
	const match = PREFIX.exec(text);
	if (!match) return null;

	const color = match[1] ?? null;
	const effect = match[2] ?? null;
	if (!color && !effect) return null;

	return { color, effect, prefixLength: match[0].length };
}

/** Classi CSS corrispondenti a una riga riconosciuta. */
export function classesFor(line: ParsedLine): string[] {
	const classes = ['osrs-text'];
	if (line.color) {
		// "patternq3q3" usa una classe unica: i colori arriveranno dal codice
		classes.push(line.color.startsWith('pattern') ? 'osrs-pattern' : `osrs-${line.color}`);
	}
	if (line.effect) classes.push(`osrs-${line.effect}`);
	return classes;
}
