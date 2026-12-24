import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { cssVars } from './css.mjs';

const tokens = Object.keys(cssVars(readFileSync('dist/tokens.css', 'utf8'), ':root'));
const files = readdirSync('src/components').filter(file => file.endsWith('.css'));

test('there are components to check', () => {
  expect(files).toContain('button.css');
});

describe.each(files)('%s', file => {
  const css = readFileSync(`src/components/${file}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

  // A misspelled token gives no error in the browser, the style just goes missing.
  test('only uses tokens that exist', () => {
    const used = [...css.matchAll(/var\((--av-[\w-]+)/g)].map(([, name]) => name);
    expect(used.length).toBeGreaterThan(0);
    expect(used.filter(name => !tokens.includes(name))).toEqual([]);
  });

  test('leaves colours and durations to the theme', () => {
    expect(css.match(/#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch|color-mix)a?\(|\b(?:white|black)\b|\b[\d.]+m?s\b/gi)).toBeNull();
  });

  test('keeps every layer, class and animation behind the prefix', () => {
    const names = [...css.matchAll(/@(?:layer|keyframes)\s+([\w.-]+)|\.([a-z][\w-]*)/gi)].map(([, at, name]) => at ?? name);
    expect(names.filter(name => !/^av[-.]/.test(name))).toEqual([]);
  });
});
