import { expect, test } from 'vitest';
import { contrast } from '../scripts/contrast.mjs';

// Expected ratios come from outside this repo: the ends of the WCAG scale, and the two greys on either side of 4.5.
test.each([
  ['#000000', '#ffffff', 21],
  ['#ffffff', '#ffffff', 1],
  ['#767676', '#ffffff', 4.54],
  ['#777777', '#ffffff', 4.48],
])('%s on %s is %d', (a, b, ratio) => {
  expect(contrast(a, b)).toBeCloseTo(ratio, 2);
});

test('the order of the two colours makes no difference', () => {
  expect(contrast('#ffffff', '#767676')).toBeCloseTo(4.54, 2);
});

// NaN would slip through a "lower than 4.5?" check without a sound.
test.each(['#fff', 'white', '', undefined])('refuses %s instead of returning NaN', bad => {
  expect(() => contrast(bad, '#ffffff')).toThrow(/#rrggbb/);
});
