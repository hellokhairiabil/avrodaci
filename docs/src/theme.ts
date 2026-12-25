import data from '../../dist/tokens.json';
import primitives from '../../tokens/primitive.json';
import { contrast } from '../../scripts/contrast.mjs';
import { grow } from '../../src/motion.js';

export type ThemeId = keyof typeof data.themes;
type Rule = { type: string; use: string; why: string };
type Colour = { value: string; derived?: string };

export const themes = data.themes;
export const themeIds = Object.keys(themes) as ThemeId[];
export const rules: Record<string, Rule> = data.rules;
export { contrast };

let current = data.defaultTheme as ThemeId;
const drawings: (() => void)[] = [];

export const theme = () => themes[current];
export const themeId = () => current;
export const token = (name: string) => (theme().tokens as Record<string, string>)[name];

/** "'Mona Sans', system-ui" is Mona Sans to a reader. */
export const fontName = (name: string) => token(name).split(',')[0].replace(/'/g, '');

/** The raw colours of the theme on screen, straight from tokens/primitive.json. */
export const palette = () => Object.entries(primitives[current] as Record<string, Colour>).map(([name, colour]) => ({ name, ...colour }));

/** For what does not follow the theme through CSS alone. Draws now, and again after every change. */
export function onTheme(draw: () => void) {
  draw();
  drawings.push(draw);
}

export function changeTheme(id: ThemeId, event: Event) {
  if (id === current) return;
  grow(() => {
    current = id;
    document.documentElement.dataset.avTheme = id;
    drawings.forEach(draw => draw());
  }, event as UIEvent);
}

/** Dark or light text, whichever is easier to read on this colour. Halfway between them, only plain black will do. */
export function readable(background: string) {
  const [best] = [token('text'), token('surface')].sort((a, b) => contrast(background, b) - contrast(background, a));
  return contrast(background, best) >= 4.5 ? best : '#000000';
}
