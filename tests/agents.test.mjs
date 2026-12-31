import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { agentsFile, readGuides } from '../scripts/build-agents.mjs';
import { build, readSource } from '../scripts/build-tokens.mjs';

const read = path => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
const components = readdirSync('src/components').map(file => file.replace('.css', ''));
const plain = text => text.replace(/&nbsp;/g, ' ');

test('every component in src/ has its rules in the file an agent reads', () => {
  const source = readGuides();
  const file = agentsFile(source);
  for (const name of components) {
    const part = file.split(/^### /m).find(text => text.toLowerCase().startsWith(`${name}\n`));
    for (const key of ['use', 'avoid', 'why']) expect(part, `${name}.${key}`).toContain(plain(source.guides.components[name][key]));
  }
});

test('the guidelines come along, each with its reason', () => {
  const source = readGuides();
  const file = agentsFile(source);
  const rules = Object.values(source.guides.guidelines).flatMap(Object.values);
  expect(rules.length).toBeGreaterThan(8);
  for (const { rule, why } of rules) expect(file).toContain(`**${rule}.** ${why}`);
});

test('a component without rules stops the build', () => {
  const source = readGuides();
  delete source.guides.components.badge;
  expect(() => agentsFile(source)).toThrow(/badge/);
});

test('what can only be done with a script is given, not only mentioned', () => {
  expect(agentsFile(readGuides())).toContain(read('docs/src/chapters/components/tooltip-escape.js').trim());
});

test('dist/ is what the sources build now', () => {
  const { css, json } = build(readSource());
  expect(read('dist/tokens.css')).toBe(css);
  expect(read('dist/tokens.json')).toBe(json);
  expect(read('dist/AGENTS.md')).toBe(agentsFile(readGuides()));
});

test('it warns that CSS outside a layer beats the components', () => {
  expect(agentsFile(readGuides())).toContain('CSS-mu yang di luar `@layer` selalu menang');
});
