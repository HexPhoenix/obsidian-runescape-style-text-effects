# Runescape Style Text Effects
A simple Obsidian plugin that adds the iconic chat effects from Old School Runescape.

**WARNING:** this plugin was made exclusively to experiment with some code and study Obsidian's plugin workflow. Do not use this for any commercial purpose, or I'd expect Jagex to come knock at your door.

**WARNING (again):** this is my first plugin. Expect things to not work and be packaged improperly. This repo was made exclusively for personal experimentation, and I am still learning the basics. I'm not currently planning on improving it further than this, as long as it works for my personal vault.

## How to use

Syntax: `|color:effect:Text`. Color and effect can be used together or on their own, but the color always comes first.

### Colors

- `yellow`, `red`, `green`, `cyan`, `purple`, `white`: solid color
- `flash1`: flashes between red and yellow
- `flash2`: flashes between cyan and blue
- `flash3`: flashes between light and dark green
- `glow1`: fades through red, orange, yellow, green and cyan
- `glow2`: fades through red, magenta, blue and dark red
- `glow3`: fades through white, green and cyan
- `rainbow`: rainbow gradient across the text
- `pattern`: 1 to 8 colors of your choice, spread across the text. Each color is a digit or a lowercase letter (`0-9`, `a-z`), e.g. `patternq3q3`

### Motion

- `wave`: vertical wave
- `wave2`: diagonal wave
- `shake`: letters shake
- `slide`: text slides in from above and out below
- `scroll`: text scrolls from right to left

### Examples

```
|red:Red text
|wave:A wave in your theme's text color
|glow1:shake:Color and motion combined
|patternq3q3q3q3:I am a bumblebee!!!
```

## Features

- Works in both Reading view and Live Preview
- In Live Preview, the line you are editing shows its prefix and stops moving
- Preserves inline Markdown formatting, such as bold text and links
- Ignores code blocks, YAML properties and tables
- Animations can be always on (default), always off, or follow your system's reduced motion setting
- A prefix can apply to a single line or to the whole paragraph
- Animations are disabled when printing or exporting to PDF

## Limitations

- Effects do not apply to headings and lists
- With "Strict line breaks" enabled, Reading view only recognizes the first prefix in each paragraph

## Troubleshooting

**Colors work, but nothing moves.** Check the **Animations** option in the plugin settings:

- **Always off** disables all motion.
- **Follow system** disables motion when your operating system is set to reduce animations. On Windows 11, this is under Settings → Accessibility → Visual effects → Animation effects.
- **Always on** (default) ignores the system setting.