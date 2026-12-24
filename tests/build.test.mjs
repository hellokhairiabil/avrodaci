import { expect, test } from 'vitest';
import { build } from '../scripts/build-tokens.mjs';
import { cssVars } from './css.mjs';

// The smallest source that builds. Each test changes one thing.
const source = change => {
  const doc = { use: 'dipakai di tes', why: 'karena tes' };
  const s = {
    primitives: {
      p: { black: { value: '#000000' }, white: { value: '#ffffff' }, grey: { value: '#eeeeee', derived: 'dibuat buat tes' } },
    },
    contract: {
      prefix: 'av',
      defaultTheme: 'one',
      tokens: {
        page: { type: 'color', ...doc },
        text: { type: 'color', ...doc, on: ['page'], min: 4.5 },
        radius: { type: 'size', ...doc, values: { sm: '6px', md: '10px' } },
        tap: { type: 'size', ...doc, value: '44px' },
        dur: { type: 'duration', ...doc, values: { fast: '120ms', base: '200ms' } },
      },
    },
    themes: {
      one: { label: 'One', note: 'catatan tema', scheme: 'light', tokens: { page: '{p.white}', text: '{p.black}' } },
      two: { label: 'Two', scheme: 'light', tokens: { page: '{p.grey}', text: '{p.black}', 'radius-md': '12px' } },
    },
  };
  change?.(s);
  return s;
};

const vars = (selector, change) => cssVars(build(source(change)).css, selector);

test('a role gets the colour its theme points to', () => {
  expect(vars("[data-av-theme='one']")).toMatchObject({ '--av-page': '#ffffff', '--av-text': '#000000' });
  expect(vars("[data-av-theme='two']")).toMatchObject({ '--av-page': '#eeeeee', '--av-text': '#000000' });
});

test('a scale becomes one variable per step, and a single value keeps its own name', () => {
  expect(vars("[data-av-theme='one']")).toMatchObject({ '--av-radius-sm': '6px', '--av-radius-md': '10px', '--av-tap': '44px' });
});

test('numbers in the source are fine', () => {
  expect(vars(':root', s => { s.contract.tokens.weight = { type: 'number', use: 'x', why: 'x', value: 400 }; })['--av-weight']).toBe('400');
});

test('a theme can change one step of a scale and leave the rest', () => {
  expect(vars("[data-av-theme='two']")).toMatchObject({ '--av-radius-sm': '6px', '--av-radius-md': '12px' });
});

test('a page that sets no theme gets the default one', () => {
  expect(vars(':root')['--av-page']).toBe('#ffffff');
  expect(vars(':root', s => { s.contract.defaultTheme = 'two'; })['--av-page']).toBe('#eeeeee');
});

// Both selectors weigh the same, so whichever comes last wins.
test('a theme set on the <html> element beats the default, wherever its name falls in the alphabet', () => {
  const { css } = build(source(s => { s.contract.defaultTheme = 'two'; }));
  expect(css.indexOf(':root')).toBeLessThan(css.indexOf("[data-av-theme='one']"));
});

test('colours can sit inside a longer value', () => {
  const glow = s => {
    s.contract.tokens.glow = { type: 'gradient', use: 'x', why: 'x', decorative: 'cuma hiasan' };
    s.themes.one.tokens.glow = 'linear-gradient(90deg, {p.white}, {p.grey})';
    s.themes.two.tokens.glow = '{p.white}';
  };
  expect(vars("[data-av-theme='one']", glow)['--av-glow']).toBe('linear-gradient(90deg, #ffffff, #eeeeee)');
});

test('every duration drops to zero for people who turned animation off', () => {
  const still = vars('[data-av-theme]');
  expect(still).toEqual({ '--av-dur-fast': '0ms', '--av-dur-base': '0ms' });
  expect(vars(':root')['--av-dur-fast']).toBe('120ms');

  const { css } = build(source());
  expect(css.lastIndexOf('0ms;')).toBeGreaterThan(css.lastIndexOf("[data-av-theme='two']"));
});

test('changing the prefix changes every public name', () => {
  const { css, json } = build(source(s => { s.contract.prefix = 'xx'; }));
  expect(css).not.toMatch(/\bav\b/);
  expect(cssVars(css, "[data-xx-theme='one']")).toMatchObject({ '--xx-page': '#ffffff', '--xx-dur-fast': '120ms' });
  expect(JSON.parse(json).prefix).toBe('xx');
});

test('the json carries the values, the rules, and which colours were added to the original palette', () => {
  const data = JSON.parse(build(source()).json);
  expect(data.themes.two.tokens).toMatchObject({ page: '#eeeeee', 'radius-md': '12px', 'dur-base': '200ms' });
  expect(data.themes.two.derived).toEqual({ page: 'dibuat buat tes' });
  expect(data.themes.one).toMatchObject({ label: 'One', note: 'catatan tema', scheme: 'light', derived: {} });
  expect(data.rules.text).toMatchObject({ type: 'color', on: ['page'], min: 4.5, why: 'karena tes' });
  expect(data.rules['radius-md']).toMatchObject({ type: 'size', why: 'karena tes' });
});

// A wrong token must stop the build. In CSS it would only make a colour disappear.
test.each([
  ['an alias that points nowhere', s => { s.themes.two.tokens.text = '{p.blck}'; }, /two.*text.*p\.blck/],
  ['an alias inside a longer value that points nowhere', s => { s.themes.two.tokens['radius-md'] = 'calc({p.nope} + 1px)'; }, /two.*radius-md.*p\.nope/],
  ['a role the theme forgot', s => { delete s.themes.two.tokens.text; }, /two.*text/],
  ['an empty value', s => { s.themes.two.tokens['radius-md'] = ' '; }, /two.*radius-md/],
  ['a role the theme misspelled', s => { s.themes.two.tokens.txet = '{p.black}'; }, /two.*txet/],
  ['a raw colour in a theme', s => { s.themes.one.tokens.text = '#000000'; }, /one.*text.*#000000/],
  ['a raw rgb() in a theme', s => { s.themes.one.tokens['radius-md'] = '0 0 1px rgb(0 0 0 / 0.5)'; }, /one.*radius-md.*rgb/],
  ['a role that mixes two colours, because its contrast could not be checked', s => { s.themes.one.tokens.text = 'color-mix(in srgb, {p.black}, {p.white})'; }, /one.*text/],
  ['a colour that is not #rrggbb', s => { s.primitives.p.black.value = '#000'; }, /p\.black.*#000/],
  ['a token without a reason', s => { delete s.contract.tokens.text.why; }, /text.*why/],
  ['a token without a use', s => { s.contract.tokens.radius.use = ' '; }, /radius.*use/],
  ['a colour nobody checks', s => { s.contract.tokens.link = { type: 'color', use: 'x', why: 'x' }; s.themes.one.tokens.link = s.themes.two.tokens.link = '{p.black}'; }, /link/],
  ['a colour allowed on a background that does not exist', s => { s.contract.tokens.text.on.push('pgae'); }, /text.*pgae/],
  ['a colour with a place but no minimum', s => { delete s.contract.tokens.text.min; }, /text.*min/],
  ['two tokens that end up with the same name', s => { s.contract.tokens['radius-sm'] = { type: 'size', use: 'x', why: 'x', value: '1px' }; }, /radius-sm/],
  ['a default theme that does not exist', s => { s.contract.defaultTheme = 'three'; }, /three/],
])('the build stops at %s, and says where', (_, change, message) => {
  expect(() => build(source(change))).toThrow(message);
});

test('all mistakes are reported at once', () => {
  const broken = source(s => {
    s.themes.one.tokens.text = '{p.nope}';
    delete s.themes.two.tokens.page;
  });
  expect(() => build(broken)).toThrow(/one.*text[\s\S]*two.*page/);
});
