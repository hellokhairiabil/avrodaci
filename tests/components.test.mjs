import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { cssVars } from './css.mjs';

const tokens = Object.keys(cssVars(readFileSync('dist/tokens.css', 'utf8'), ':root'));
const files = readdirSync('src', { recursive: true }).filter(file => file.endsWith('.css'));

test('there are styles to check', () => {
  expect(files).toEqual(expect.arrayContaining(['motion.css', 'components/button.css']));
});

describe.each(files)('%s', file => {
  const source = readFileSync(`src/${file}`, 'utf8');
  const css = source.replace(/\/\*[\s\S]*?\*\//g, '');
  const names = pattern => [...css.matchAll(pattern)].map(([, name]) => name);

  // A misspelled token gives no error in the browser, the style just goes missing.
  test('only uses tokens that exist', () => {
    const used = names(/var\((--av-[\w-]+)\)/g);
    expect(used.length).toBeGreaterThan(0);
    expect(used.filter(name => !tokens.includes(name))).toEqual([]);
  });

  // Something with a fallback is not a token. It is set from outside, by a page or by motion.js.
  test('says where it gets everything else', () => {
    const script = file === 'motion.css' ? readFileSync('src/motion.js', 'utf8') : '';
    for (const name of names(/var\((--av-[\w-]+),/g)) {
      expect(tokens).not.toContain(name);
      expect(source.match(/^\/\*[\s\S]*?\*\//)[0] + script).toContain(name);
    }
  });

  test('leaves colours and durations to the theme', () => {
    expect(css.match(/#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch|color-mix)a?\(|\b(?:white|black)\b|\b[\d.]+m?s\b/gi)).toBeNull();
  });

  test('keeps every layer, class and animation behind the prefix', () => {
    const found = [...css.matchAll(/@(?:layer|keyframes)\s+([\w.-]+)|\.([a-z][\w-]*)|\[data-([\w-]+)/gi)].map(([, ...groups]) => groups.find(Boolean));
    expect(found.filter(name => !/^av[-.]/.test(name))).toEqual([]);
  });
});
