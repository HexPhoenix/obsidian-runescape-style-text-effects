import type { ParsedLine } from './parser';

/** Colors of the "pattern" command, from the wiki's color key. */
const PATTERN_COLORS: Record<string, string> = {
	'0': '#ffffff', '1': '#e40303', '2': '#ff8c00', '3': '#ffed00', '4': '#008026',
	'5': '#24408e', '6': '#732982', '7': '#ff218c', '8': '#b55690', '9': '#5049cc',
	a: '#a3a3a3', b: '#d52d00', c: '#ef7627', d: '#fcf434', e: '#078d70',
	f: '#21b1ff', g: '#9b4f96', h: '#ffafc7', i: '#d162a4', j: '#7bade3',
	k: '#ff9a56', l: '#26ceaa', m: '#73d7ee', n: '#9c59d1', o: '#98e8c1',
	p: '#b57edc', q: '#2c2c2c', r: '#940202', s: '#613915', t: '#d0c100',
	u: '#4a8123', v: '#0038a8', w: '#800080', x: '#d60270', y: '#a30262',
	z: '#3d1a78',
};

/**
 * Color of letter number `index` out of `total`.
 * Returns null if the color applies to the whole line (red, glow1...).
 */
export function letterColor(line: ParsedLine, index: number, total: number): string | null {
	const { color } = line;
	if (color === 'rainbow') {
		// From red (0) to purple (300), without wrapping back to red
		const hue = total > 1 ? (index / (total - 1)) * 300 : 0;
		return `hsl(${Math.round(hue)}, 100%, 50%)`;
	}
	if (color?.startsWith('pattern')) {
		// Splits the line into as many bands as there are colors
		const keys = color.slice('pattern'.length);
		const key = keys.charAt(Math.floor((index * keys.length) / total));
		return PATTERN_COLORS[key] ?? null;
	}
	return null;
}
