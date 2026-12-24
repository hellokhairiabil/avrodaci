// Turns tokens/ and themes/ into dist/tokens.css and dist/tokens.json.
// Any mistake stops the build. Left alone, a wrong token gives no error in CSS: a colour just disappears.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ALIAS = /\{([\w.-]+)\}/g;
const RAW_COLOUR = /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|hwb|lab|lch|oklab|oklch)a?\([^)]*\)/i;

const root = new URL('../', import.meta.url);

/** Something wrong in tokens/ or themes/. The message says it all, so nobody needs the stack trace. */
class SourceError extends Error {}

export function readSource() {
  const read = path => {
    const text = readFileSync(new URL(path, root), 'utf8');
    try {
      return JSON.parse(text);
    } catch (error) {
      throw new SourceError(`${path}: ${error.message}`);
    }
  };
  const files = readdirSync(new URL('themes/', root)).filter(file => file.endsWith('.json'));
  return {
    primitives: read('tokens/primitive.json'),
    contract: read('tokens/semantic.json'),
    themes: Object.fromEntries(files.sort().map(file => [file.replace('.json', ''), read(`themes/${file}`)])),
  };
}

export function build({ primitives, contract, themes }) {
  const problems = [];
  const report = message => problems.push(message);

  const palette = flatten(primitives, report);
  const rules = expand(contract.tokens, report);
  checkRules(rules, report);

  const { prefix, defaultTheme } = contract;
  if (!themes[defaultTheme]) report(`defaultTheme "${defaultTheme}" nggak ada di themes/`);

  // The default goes first. Its :root weighs as much as the other selectors, so the others have to come later to win.
  const ids = Object.keys(themes).sort((a, b) => (b === defaultTheme) - (a === defaultTheme));
  const resolved = Object.fromEntries(ids.map(id => [id, resolve(id, themes[id], rules, palette, report)]));

  if (problems.length) throw new SourceError(`Build berhenti, ${problems.length} masalah:\n- ${problems.join('\n- ')}`);
  return { css: toCss(contract, rules, resolved), json: toJson({ prefix, defaultTheme, themes: resolved, rules }) };
}

/** { matcha: { jade } } becomes { 'matcha.jade' }, the way themes write it. */
function flatten(primitives, report) {
  const palette = {};
  for (const [group, colours] of Object.entries(primitives)) {
    for (const [name, colour] of Object.entries(colours)) {
      palette[`${group}.${name}`] = colour;
      if (!/^#[0-9a-f]{6}$/i.test(colour.value)) report(`${group}.${name}: warna harus #rrggbb, dapatnya "${colour.value}"`);
    }
  }
  return palette;
}

/** A scale such as radius: { values: { sm, md } } becomes radius-sm and radius-md. */
function expand(tokens, report) {
  const rules = {};
  const add = (name, rule) => {
    if (name in rules) report(`${name}: ada dua token dengan nama ini`);
    rules[name] = rule;
  };
  for (const [name, { values, ...rule }] of Object.entries(tokens)) {
    if (values) Object.entries(values).forEach(([step, value]) => add(`${name}-${step}`, { ...rule, value }));
    else add(name, rule);
  }
  return rules;
}

function checkRules(rules, report) {
  const backgrounds = new Set(Object.values(rules).flatMap(rule => rule.on ?? []));
  for (const [name, rule] of Object.entries(rules)) {
    for (const key of ['use', 'why']) if (!rule[key]?.trim()) report(`${name}: "${key}" belum diisi`);
    for (const background of rule.on ?? []) {
      if (rules[background]?.type !== 'color') report(`${name}: "on" menunjuk ke "${background}", padahal warna itu nggak ada`);
    }
    if (rule.on && !rule.min) report(`${name}: punya "on" tapi "min" belum diisi`);

    const isColour = ['color', 'gradient'].includes(rule.type);
    if (isColour && !rule.on && !rule.decorative && !backgrounds.has(name)) {
      report(`${name}: kontrasnya nggak dites. Isi "on" dan "min", atau "decorative" kalau memang cuma hiasan`);
    }
  }
}

function resolve(id, { tokens: chosen, ...about }, rules, palette, report) {
  const tokens = {};
  const derived = {};
  for (const name of Object.keys(chosen)) {
    if (!(name in rules)) report(`tema ${id}: "${name}" nggak ada di tokens/semantic.json`);
  }
  for (const [name, rule] of Object.entries(rules)) {
    const value = String(chosen[name] ?? rule.value ?? '').trim();
    if (!value) {
      report(`tema ${id}: "${name}" belum diisi`);
      continue;
    }
    const raw = value.match(RAW_COLOUR);
    if (raw) report(`tema ${id}: "${name}" memakai warna mentah ${raw[0]}. Taruh di tokens/primitive.json, lalu tunjuk namanya`);
    else if (rule.type === 'color' && !/^\{[^{}]+\}$/.test(value)) report(`tema ${id}: "${name}" harus menunjuk tepat satu warna`);

    tokens[name] = value.replace(ALIAS, (alias, path) => {
      const colour = palette[path];
      if (!colour) report(`tema ${id}: "${name}" menunjuk ke ${alias}, padahal nggak ada di tokens/primitive.json`);
      if (colour?.derived) derived[name] = colour.derived;
      return colour?.value;
    });
  }
  return { ...about, tokens, derived };
}

function toCss({ prefix, defaultTheme }, rules, themes) {
  const attribute = `data-${prefix}-theme`;
  const block = (selectors, lines) => `${selectors.join(',\n')} {\n${lines.map(line => `  ${line};\n`).join('')}}`;
  const indent = text => text.replace(/^(?=.)/gm, '  ');

  const blocks = Object.entries(themes).map(([id, { scheme, tokens }]) =>
    block(
      [...(id === defaultTheme ? [':root'] : []), `[${attribute}='${id}']`],
      [`color-scheme: ${scheme}`, ...Object.entries(tokens).map(([name, value]) => `--${prefix}-${name}: ${value}`)],
    ),
  );
  const durations = Object.keys(rules).filter(name => rules[name].type === 'duration');
  const still = block([':root', `[${attribute}]`], durations.map(name => `--${prefix}-${name}: 0ms`));
  blocks.push(`@media (prefers-reduced-motion: reduce) {\n${indent(still)}\n}`);

  return `/* Dibuat otomatis. Jangan diedit di sini: ubah tokens/ atau themes/, lalu npm run build. */
@layer ${prefix}.tokens {
${indent(blocks.join('\n\n'))}
}
`;
}

function toJson({ rules, ...data }) {
  const documented = Object.entries(rules).map(([name, { value, ...rule }]) => [name, rule]);
  return `${JSON.stringify({ ...data, rules: Object.fromEntries(documented) }, null, 2)}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const { css, json } = build(readSource());
    mkdirSync(new URL('dist/', root), { recursive: true });
    writeFileSync(new URL('dist/tokens.css', root), css);
    writeFileSync(new URL('dist/tokens.json', root), json);
    console.log('dist/tokens.css dan dist/tokens.json sudah diperbarui');
  } catch (error) {
    if (!(error instanceof SourceError)) throw error;
    console.error(error.message);
    process.exitCode = 1;
  }
}
