import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const css = ['dist/tokens.css', 'src/components/badge.css'].map(file => readFileSync(file, 'utf8')).join('\n');
const { rules } = JSON.parse(readFileSync('dist/tokens.json', 'utf8'));
// The real font: how wide a digit is matters here.
const font = `@font-face { font-family: 'Mona Sans'; font-weight: 200 900; src: url(data:font/woff2;base64,${readFileSync('fonts/mona-sans.woff2', 'base64')}) }`;

const show = async (page, body) => {
  await page.setContent(`<!doctype html><html lang="id"><style>${font}${css}</style><body style="margin: 16px">${body}</body></html>`);
  await page.evaluate(() => document.fonts.load("500 12px 'Mona Sans'"));
};
const style = (locator, property) => locator.evaluate((el, p) => getComputedStyle(el)[p], property);
const sizes = page => page.locator('.av-badge').evaluateAll(all => all.map(el => el.getBoundingClientRect()).map(({ width, height }) => [width, height]));
const token = (page, name) =>
  page.evaluate(n => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.color = `var(--av-${n})`;
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  }, name);

const LOOKS = [
  ['', 'text', 'surface-hover'],
  ['av-badge--highlight', 'highlight-text', 'highlight-bg'],
  ['av-badge--danger', 'danger', 'surface'],
  ['av-badge--inverse', 'inverse-text', 'inverse-bg'],
];

for (const [variant, text, background] of LOOKS) {
  test(`${variant || 'av-badge'} puts ${text} on ${background}, a pair the tokens allow`, async ({ page }) => {
    expect(rules[text].on).toContain(background);
    await show(page, `<span class="av-badge ${variant}">Draf</span>`);
    const badge = page.getByText('Draf');
    expect(await style(badge, 'color')).toBe(await token(page, text));
    expect(await style(badge, 'backgroundColor')).toBe(await token(page, background));
  });
}

test('danger has an edge in its own colour', async ({ page }) => {
  await show(page, '<span class="av-badge av-badge--danger">Gagal</span>');
  const badge = page.getByText('Gagal');
  expect(await style(badge, 'borderTopStyle')).toBe('solid');
  expect(await style(badge, 'borderTopColor')).toBe(await token(page, 'danger'));
});

test('one digit makes a square, and a count does not wobble on its way up', async ({ page }) => {
  await show(page, ['1', '8', '11', '88'].map(count => `<span class="av-badge">${count}</span>`).join(' '));
  const [one, eight, eleven, eightyEight] = await sizes(page);
  expect([one, eight]).toEqual([[24, 24], [24, 24]]);
  expect(eleven[0]).toBeGreaterThan(24);
  // The font itself is a hair off: 0.02px between these two.
  expect(Math.abs(eleven[0] - eightyEight[0])).toBeLessThan(0.1);
});

test('it keeps its size next to a long title, and in a parent that stretches everything', async ({ page }) => {
  const badge = '<span class="av-badge">Menunggu dibayar</span>';
  await show(
    page,
    `${badge}
    <div style="display: flex; width: 260px"><h2>Pesanan meja empat yang belum selesai</h2>${badge}</div>
    <div style="display: flex; flex-direction: column; width: 260px">${badge}</div>
    <div style="display: grid; width: 260px; height: 90px">${badge}</div>`,
  );
  const [alone, ...others] = await sizes(page);
  expect(alone[1]).toBe(24);
  expect(others).toEqual([alone, alone, alone]);
});

test('in a tight table it is the long text that wraps, not the word in the badge', async ({ page }) => {
  await show(
    page,
    `<table style="width: 220px"><tr><td>Teh melati dingin tanpa gula, dua gelas, dibawa pulang</td>
    <td><span class="av-badge">Menunggu</span></td></tr></table>`,
  );
  expect((await sizes(page))[0][1]).toBe(24);
});

test('an icon stays in front of every line, and adds nothing to the height', async ({ page }) => {
  const icon = '<svg viewBox="0 0 16 16"></svg>';
  await show(page, `<span class="av-badge">${icon}Aktif</span><div style="width: 100px"><span class="av-badge">${icon}Menunggu dibayar</span></div>`);
  const badges = await page.locator('.av-badge').evaluateAll(all =>
    all.map(el => {
      const text = document.createRange();
      text.selectNodeContents(el.lastChild);
      const [box, svg] = [el, el.firstChild].map(part => part.getBoundingClientRect());
      return { height: box.height, icon: svg.width, off: svg.top + svg.height / 2 - (box.top + box.height / 2), lines: [...text.getClientRects()].map(line => line.left - svg.right) };
    }),
  );
  const [short, long] = badges;
  expect(short.height).toBe(24);
  expect(long.lines).toHaveLength(2);
  for (const { icon: width, off, lines } of badges) {
    expect(width).toBe(13.5);
    expect(Math.abs(off)).toBeLessThan(0.6);
    expect(Math.min(...lines)).toBeGreaterThanOrEqual(3);
  }
});

test('long labels and long words wrap inside the badge, also with text at 200%', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const labels = ['Menunggu konfirmasi dari pemilik toko', 'Mempertanggungjawabkannya', '<svg viewBox="0 0 16 16"></svg>Mempertanggungjawabkannya'];
  await show(page, labels.map(label => `<p><span class="av-badge">${label}</span></p>`).join(''));
  await page.addStyleTag({ content: 'html { font-size: 32px }' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const fits = await page.locator('.av-badge').evaluateAll(all => all.map(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= 304));
  expect(fits).toEqual([true, true, true]);
});
