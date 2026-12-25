import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { contrast } from '../scripts/contrast.mjs';

const css = ['dist/tokens.css', 'src/components/meter.css'].map(file => readFileSync(file, 'utf8')).join('\n');
const { themes } = JSON.parse(readFileSync('dist/tokens.json', 'utf8'));

// The track is 200px wide and starts 20px from the left, so a percentage is easy to turn into pixels.
const show = (page, body, theme = 'matcha') =>
  page.setContent(`<!doctype html><html lang="id" data-av-theme="${theme}"><style>${css} body { margin: 0 } #frame { width: 200px; padding: 20px }</style><body><div id="frame">${body}</div></body></html>`);
const meter = (amount, variant = '') =>
  `<div class="av-meter ${variant}" role="meter" aria-label="Penyimpanan" aria-valuemin="0" aria-valuemax="100" aria-valuenow="64" style="--av-meter: ${amount}"></div>`;

/** One row of pixels across the frame, from a picture of it. This is what people see, however it was drawn. */
const pixels = async (page, y) => {
  // One pixel for every CSS pixel, also in a browser that draws everything twice as sharp.
  const picture = (await page.locator('#frame').screenshot({ animations: 'disabled', scale: 'css' })).toString('base64');
  return page.evaluate(
    async ([source, row]) => {
      const image = new Image();
      image.src = `data:image/png;base64,${source}`;
      await image.decode();
      const { width, height } = image;
      const context = new OffscreenCanvas(width, height).getContext('2d');
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, row, width, 1);
      return Array.from({ length: width }, (_, x) => `#${[...data.slice(x * 4, x * 4 + 3)].map(part => part.toString(16).padStart(2, '0')).join('')}`);
    },
    [picture, y],
  );
};
const [TOP, MIDDLE] = [20, 26];

/** How many pixels are filled, counted from the start of the track. An empty one starts with its own edge: one pixel, and a soft one after it. */
const filled = async (page, theme = 'matcha') => {
  const track = (await pixels(page, MIDDLE)).slice(20, 220);
  const end = track.findIndex(pixel => [themes[theme].tokens.canvas, '#ffffff'].includes(pixel));
  return end < 0 ? track.length : end;
};

for (const [amount, least, most] of [
  ['64%', 127, 129],
  ['100%', 200, 200],
  ['140%', 200, 200],
  ['0.2%', 8, 13],
  ['0%', 0, 2],
  ['-20%', 0, 2],
]) {
  test(`${amount} fills between ${least} and ${most} of 200 pixels, and nothing outside the track`, async ({ page }) => {
    await show(page, meter(amount));
    const length = await filled(page);
    expect(length).toBeGreaterThanOrEqual(least);
    expect(length).toBeLessThanOrEqual(most);
    const row = await pixels(page, MIDDLE);
    expect(new Set([...row.slice(0, 18), ...row.slice(222)])).toEqual(new Set(['#ffffff']));
  });
}

for (const [theme, { tokens }] of Object.entries(themes)) {
  test(`in ${theme} the filled part is made like the main button, and both edges reach 3:1`, async ({ page }) => {
    await show(page, meter('50%'), theme);
    const face = await page.getByRole('meter').evaluate(el => (({ backgroundColor, backgroundImage }) => ({ backgroundColor, backgroundImage }))(getComputedStyle(el, '::before')));
    const rgb = tokens['action-bg'].match(/\w\w/g).map(part => parseInt(part, 16)).join(', ');
    expect(face).toEqual({ backgroundColor: `rgb(${rgb})`, backgroundImage: expect.stringContaining('linear-gradient') });

    const row = await pixels(page, TOP);
    const [full, empty] = [row[70], row[170]];
    expect(full).toBe(tokens['action-border']);
    for (const background of ['canvas', 'surface']) {
      expect(contrast(full, tokens[background])).toBeGreaterThanOrEqual(3);
      expect(contrast(empty, tokens[background])).toBeGreaterThanOrEqual(3);
    }
  });
}

test('almost full can also be told apart without seeing colour', async ({ page }) => {
  // Only light and dark are left, the way a black and white print shows it.
  const steps = async variant => {
    await show(page, meter('90%', variant));
    const greys = (await pixels(page, MIDDLE)).slice(28, 190).map(hex => contrast(hex, '#000000'));
    return greys.filter((grey, i) => i && Math.abs(grey - greys[i - 1]) > 1).length;
  };
  expect(await steps('')).toBe(0);
  expect(await steps('av-meter--danger')).toBeGreaterThan(10);
  const edge = (await pixels(page, TOP))[70];
  expect(edge).toBe(themes.matcha.tokens.danger);
});

test('a new amount slides into place, and jumps for people who turned animation off', async ({ page }) => {
  await show(page, meter('20%'));
  const change = amount =>
    page.getByRole('meter').evaluate((el, value) => {
      el.style.setProperty('--av-meter', value);
      return el.getAnimations({ subtree: true }).map(({ transitionProperty, effect }) => [transitionProperty, effect.getComputedTiming().duration]);
    }, amount);
  expect(await change('80%')).toEqual([['width', 600]]);
  await expect.poll(() => page.getByRole('meter').evaluate(el => getComputedStyle(el, '::before').width)).toBe('160px');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await change('30%')).toEqual([]);
  expect(await filled(page)).toBeCloseTo(60, -1);
});

test('it is still a bar where an empty box would have no width', async ({ page }) => {
  await show(page, `<div style="display: grid; place-items: center">${meter('50%')}</div><div style="display: flex"><span>Teh</span>${meter('50%')}</div>`);
  const widths = await page.getByRole('meter').evaluateAll(all => all.map(el => el.getBoundingClientRect().width));
  expect(widths[0]).toBe(200);
  expect(widths[1]).toBeGreaterThan(150);
});

test('high contrast mode leaves the amount visible', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await show(page, meter('64%'));
  expect(Math.abs((await filled(page)) - 128)).toBeLessThanOrEqual(1);
});

const group = (label, value) => `<div class="av-meter-group">
  <span class="av-meter__label" id="ruang">${label}</span><span class="av-meter__value">${value}</span>
  <div class="av-meter" role="meter" aria-labelledby="ruang" aria-valuemin="0" aria-valuemax="10" aria-valuenow="6.4" style="--av-meter: 64%"></div></div>`;

test('the label and the amount share the line above the bar', async ({ page }) => {
  await show(page, group('Ruang', '6,4 dari 10 GB'));
  await expect(page.getByRole('meter')).toHaveAccessibleName('Ruang');
  const [label, value, bar] = await Promise.all([page.locator('.av-meter__label'), page.locator('.av-meter__value'), page.getByRole('meter')].map(part => part.boundingBox()));
  expect(label.x).toBe(20);
  expect(Math.abs(label.y - value.y)).toBeLessThan(2);
  expect(value.x + value.width).toBeCloseTo(220, 0);
  expect([bar.x, bar.width]).toEqual([20, 200]);
  expect(bar.y).toBeGreaterThanOrEqual(label.y + label.height);
});

test('without enough room the amount goes below the label, and long words wrap', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await show(page, group('Mempertanggungjawabkannya', '6,4 dari 10 GB, hampir penuh'));
  await page.addStyleTag({ content: 'html { font-size: 32px } #frame { width: auto; padding: 16px }' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const [label, value] = await Promise.all(['.av-meter__label', '.av-meter__value'].map(part => page.locator(part).boundingBox()));
  expect(value.y).toBeGreaterThanOrEqual(label.y + label.height);
  const fits = await page.locator('.av-meter-group > *').evaluateAll(all => all.map(el => el.scrollWidth <= Math.ceil(el.getBoundingClientRect().width) && el.getBoundingClientRect().right <= 304));
  expect(fits).toEqual([true, true, true]);
});
