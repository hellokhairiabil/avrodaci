import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { build, readSource } from '../scripts/build-tokens.mjs';
import { contrast } from '../scripts/contrast.mjs';
import { cssVars } from './css.mjs';

const read = path => (existsSync(path) ? readFileSync(path, 'utf8') : '');
const css = read('dist/tokens.css');
const data = JSON.parse(read('dist/tokens.json') || '{"themes":{},"rules":{}}');
const themes = Object.keys(data.themes);

/** What the eye sees when a see-through colour lies on a solid one. */
const mix = (base, top, amount) =>
  `#${[1, 3, 5]
    .map(i => [base, top].map(hex => parseInt(hex.slice(i, i + 2), 16)))
    .map(([a, b]) => Math.round(a + (b - a) * amount).toString(16).padStart(2, '0'))
    .join('')}`;

test('there are two themes to compare', () => {
  expect(themes).toEqual(expect.arrayContaining(['matcha', 'tactile']));
});

test('dist is what the source builds today', () => {
  const fresh = build(readSource());
  expect(css, 'jalankan npm run build').toBe(fresh.css);
  expect(read('dist/tokens.json'), 'jalankan npm run build').toBe(fresh.json);
});

// A new theme lands here by itself.
describe.each(themes)('%s', id => {
  const { tokens } = data.themes[id];
  const pairs = Object.entries(data.rules).flatMap(([name, { on = [], min }]) => on.map(background => [name, background, min]));

  test('has colour pairs to check', () => {
    expect(pairs.length).toBeGreaterThan(15);
  });

  test.each(pairs)('%s on %s reaches %d', (name, background, min) => {
    expect(contrast(tokens[name], tokens[background])).toBeGreaterThanOrEqual(min);
  });

  // The sheen lies on top of the button colour and is strongest at the upper edge, so the label is checked there too.
  test.each(['action-bg', 'action-bg-hover', 'action-bg-active'])('action-text also reaches 4.5 at the top of %s', name => {
    const [, light, percent] = tokens['action-sheen']?.match(/(#\w{6}) (\d+)%/) ?? [];
    expect(light, 'action-sheen').toBeDefined();
    expect(contrast(tokens['action-text'], mix(tokens[name], light, percent / 100))).toBeGreaterThanOrEqual(4.5);
  });

  test('tokens.css and tokens.json hold the same values', () => {
    const fromJson = Object.fromEntries(Object.entries(tokens).map(([name, value]) => [`--av-${name}`, value]));
    expect(Object.keys(fromJson).length).toBeGreaterThan(40);
    expect(cssVars(css, `[data-av-theme='${id}']`)).toEqual(fromJson);
  });
});

describe('matcha keeps the picture it came from', () => {
  const PICTURE = ['#ffffff', '#e3f4a0', '#96e0aa', '#4fc098'];
  const PASTELS = PICTURE.slice(1);
  const { tokens = {}, derived = {} } = data.themes.matcha ?? {};
  const colours = Object.entries(tokens).filter(([name]) => ['color', 'gradient'].includes(data.rules[name].type));

  test.each(PICTURE)('%s is still in use', colour => {
    expect(colours.some(([, value]) => value.includes(colour))).toBe(true);
  });

  test('every colour that is not in the picture says why it was added', () => {
    const added = colours.filter(([, value]) => value.match(/#\w{6}/g).some(hex => !PICTURE.includes(hex))).map(([name]) => name);
    expect(added.length).toBeGreaterThan(0);
    expect(Object.keys(derived).filter(name => data.rules[name].type === 'color').sort()).toEqual(added.sort());
  });

  test('no pastel is used for text or lines', () => {
    const thin = colours.filter(([name]) => /^text|-text$|border|^danger$|^focus-ring$/.test(name));
    expect(thin.map(([name]) => name)).toEqual(expect.arrayContaining(['text', 'action-text', 'border', 'action-border', 'focus-ring']));
    expect(thin.filter(([, value]) => PASTELS.includes(value))).toEqual([]);
  });
});

// If a file is missing, the browser quietly falls back to its own font.
describe('fonts', () => {
  const fontsCss = read('fonts/fonts.css');

  test('the fonts the default theme asks for are declared', () => {
    const { tokens = {} } = data.themes.matcha ?? {};
    for (const token of ['font-ui', 'font-body']) {
      const [family] = tokens[token]?.match(/'[^']+'/) ?? ['(kosong)'];
      expect(fontsCss, token).toContain(`font-family: ${family}`);
    }
  });

  test('every font file exists and comes with its licence', () => {
    const files = [...fontsCss.matchAll(/url\('([^']+)'\)/g)].map(([, file]) => file);
    expect(files).toHaveLength(2);
    for (const file of files) {
      expect(readFileSync(`fonts/${file}`).subarray(0, 4).toString(), file).toBe('wOF2');
      expect(read(`fonts/${file.replace('.woff2', '-OFL.txt')}`), file).toContain('SIL Open Font License');
    }
  });
});
