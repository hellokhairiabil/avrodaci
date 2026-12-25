import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { expect, test } from '@playwright/test';

const css = ['dist/tokens.css', 'src/components/nav.css'].map(file => readFileSync(file, 'utf8')).join('\n');
const font = `@font-face { font-family: 'Mona Sans'; font-weight: 200 900; src: url(data:font/woff2;base64,${readFileSync('fonts/mona-sans.woff2', 'base64')}) }`;

// The second one is the same file, in a browser without anchor positioning and without sizes that can grow to auto.
const BROWSERS = [['with the newest CSS', css], ['without it', css.replace(/@supports[^{]+/g, '@supports (av: none) ')]];

// The pictures below are read pixel by pixel, and Playwright's Safari would have two for one.
test.use({ deviceScaleFactor: 1 });

const icon = '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/></svg>';
const show = async (page, { current = '/pesanan', open = 'open', width = 240, styles = css } = {}) => {
  const nav = `
    <nav class="av-nav" aria-label="Utama" style="width: ${width}px">
      <a href="/">${icon}Beranda</a>
      <a href="/pesanan">${icon}Pesanan <span class="av-nav__count">12</span></a>
      <details class="av-nav__group" ${open}>
        <summary>${icon}Katalog</summary>
        <a href="/teh">Teh</a>
        <a href="/teko">Teko dan cangkir</a>
        <a href="/hadiah">Paket hadiah</a>
      </details>
      <a href="/pelanggan">${icon}Pelanggan dan alamat <span class="av-nav__count">1.204</span></a>
    </nav>`;
  const marked = nav.replace(`href="${current}"`, '$& aria-current="page"');
  await page.setContent(`<!doctype html><html lang="id"><meta name="viewport" content="width=device-width" /><style>${styles} ${font} body { margin: 40px }</style><body>${marked}</body></html>`);
  // Until then the labels are wider, and one of them needs a second line.
  await page.evaluate(() => document.fonts.ready);
};
const row = (page, name) => page.locator('.av-nav :is(a, summary)', { hasText: name });
const goTo = (page, to) =>
  page.evaluate(href => {
    document.querySelector('[aria-current]')?.removeAttribute('aria-current');
    document.querySelector(`a[href="${href}"]`).setAttribute('aria-current', 'page');
  }, to);
const freeze = (page, time) =>
  page.evaluate(ms => {
    for (const animation of document.getAnimations()) {
      animation.pause();
      animation.currentTime = ms;
    }
  }, time);

/** The colours on screen from one point down, the way people see them. */
const column = async (page, x, y, height = 1) => {
  const png = await page.screenshot({ clip: { x: Math.floor(x), y: Math.floor(y), width: 1, height } });
  const data = [];
  for (let at = 8; at < png.length; at += 12 + png.readUInt32BE(at)) {
    if (png.toString('latin1', at + 4, at + 8) === 'IDAT') data.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
  }
  const raw = inflateSync(Buffer.concat(data));
  let above = [0, 0, 0];
  return Array.from({ length: height }, (_, i) => {
    const [filter, ...rgb] = raw.subarray((i * raw.length) / height, (i * raw.length) / height + 4);
    // PNG may write a line down as the difference with the line above it.
    above = rgb.map((value, c) => (value + (filter === 2 || filter === 4 ? above[c] : filter === 3 ? above[c] >> 1 : 0)) % 256);
    return `rgb(${above.join(', ')})`;
  });
};
const [INK, LIME, DEW] = ['rgb(20, 32, 26)', 'rgb(227, 244, 160)', 'rgb(233, 242, 220)'];

/** The rows with a bar at their left edge. One that does not belong there, or does not fit the row, is called out. */
const barred = async page => {
  const found = [];
  for (const one of await page.locator('.av-nav :is(a, summary):visible').all()) {
    const { x, y, height } = await one.boundingBox();
    const dark = (await column(page, x + 1, y - 10, height + 20)).flatMap((colour, i) => (colour === INK ? i - 10 : []));
    if (!dark.length) continue;
    // Some of them are looked at while they move, so a few pixels do not matter.
    const fits = Math.abs(dark[0] - 8) < 5 && Math.abs(dark.at(-1) - height + 9) < 5;
    found.push((await one.textContent()).trim().split(' ')[0] + (fits ? '' : ` ${dark[0]} to ${dark.at(-1)}`));
  }
  return found;
};
/** Where the shared bar is right now, next to the row it belongs to. */
const slider = page =>
  page.evaluate(() => {
    const nav = document.querySelector('.av-nav');
    const here = document.querySelector('[aria-current]').getBoundingClientRect();
    const [top, height] = ['top', 'height'].map(name => parseFloat(getComputedStyle(nav, '::before')[name]));
    return { bar: top + height / 2, length: height, row: here.top + here.height / 2 - nav.getBoundingClientRect().top };
  });

for (const [browser, styles] of BROWSERS) {
  test(`${browser}: the page people are on stands out by its colour, its letters, and a bar`, async ({ page }) => {
    await show(page, { styles });
    const here = row(page, 'Pesanan');
    await expect(here).toHaveCSS('background-color', LIME);
    await expect(here).toHaveCSS('color', INK);
    const strokes = () => page.locator('.av-nav a').evaluateAll(all => all.filter(el => parseFloat(getComputedStyle(el).webkitTextStrokeWidth) > 0).map(el => el.getAttribute('href')));
    expect(await strokes()).toEqual(['/pesanan']);
    expect(await barred(page)).toEqual(['Pesanan']);

    await goTo(page, '/teko');
    await freeze(page, 1000);
    expect(await strokes()).toEqual(['/teko']);
    expect(await barred(page)).toEqual(['Teko']);
  });

  test(`${browser}: a group opens and closes, with the mouse and with the keyboard`, async ({ page }) => {
    await show(page, { styles, open: '' });
    const [title, inside] = [row(page, 'Katalog'), page.getByRole('link', { name: 'Teko' })];
    const arrow = () => title.evaluate(el => getComputedStyle(el, '::after').rotate);
    const closed = await arrow();
    await expect(inside).toBeHidden();
    // On its last pixel, open and closed: nothing of the group may lie over its title.
    const edge = { position: { x: 100, y: 35 } };
    await title.click(edge);
    await expect(inside).toBeVisible();
    await expect.poll(arrow).not.toBe(closed);
    await title.click(edge);
    await expect(inside).toBeHidden();
    await title.press('Enter');
    await expect(inside).toBeVisible();
    await title.press('Enter');
    await expect(inside).toBeHidden();
    await expect.poll(arrow).toBe(closed);
  });

  test(`${browser}: when its group is closed, the title says that the page is in there`, async ({ page }) => {
    await show(page, { styles, current: '/teko', open: '' });
    const [title, inside] = [row(page, 'Katalog'), row(page, 'Teko')];
    await expect(title).toHaveCSS('background-color', LIME);
    expect(await barred(page)).toEqual(['Katalog']);

    await title.click();
    await page.mouse.move(5, 5);
    await expect(title).not.toHaveCSS('background-color', LIME);
    await expect.poll(() => barred(page)).toEqual(['Teko']);
    await title.click();
    await expect(inside).toBeHidden();
    expect(await barred(page)).toEqual(['Katalog']);
  });
}

test('marking another page moves nothing at all, at any width', async ({ page }) => {
  await show(page);
  await page.evaluate(() => document.fonts.ready);
  const moved = await page.evaluate(() => {
    const nav = document.querySelector('.av-nav');
    const links = [...nav.querySelectorAll('a')];
    const texts = [];
    for (const walker = document.createTreeWalker(nav, NodeFilter.SHOW_TEXT); walker.nextNode(); ) if (walker.currentNode.data.trim()) texts.push(walker.currentNode);
    const places = () =>
      JSON.stringify([
        ...links.map(el => el.getBoundingClientRect()),
        ...texts.map(text => {
          const range = document.createRange();
          range.selectNodeContents(text);
          return [...range.getClientRects()];
        }),
      ]);
    const wrong = [];
    const shapes = new Set();
    for (let width = 130; width <= 280; width++) {
      nav.style.width = `${width}px`;
      nav.querySelector('[aria-current]')?.removeAttribute('aria-current');
      const plain = places();
      shapes.add(nav.offsetHeight);
      for (const link of links) {
        nav.querySelector('[aria-current]')?.removeAttribute('aria-current');
        link.setAttribute('aria-current', 'page');
        if (places() !== plain) wrong.push(`${width}px ${link.textContent.trim()}`);
      }
    }
    return { wrong, shapes: shapes.size };
  });
  expect(moved.wrong).toEqual([]);
  // Otherwise nothing ever wrapped, and this test proved nothing.
  expect(moved.shapes).toBeGreaterThan(2);
});

test('a long label wraps next to its icon, with the number still at the right of the first line', async ({ page }) => {
  await show(page, { width: 180 });
  await page.evaluate(() => document.fonts.ready);
  const { lines, icon: svg, count, box } = await row(page, 'Pelanggan').evaluate(el => {
    const range = document.createRange();
    range.selectNodeContents([...el.childNodes].find(node => node.data?.trim()));
    const flat = ({ left, right, top, bottom }) => ({ left, right, top, bottom });
    return {
      lines: [...range.getClientRects()].map(flat),
      icon: flat(el.querySelector('svg').getBoundingClientRect()),
      count: flat(el.querySelector('.av-nav__count').getBoundingClientRect()),
      box: flat(el.getBoundingClientRect()),
    };
  });
  expect(lines.length).toBe(2);
  expect(lines[1].left).toBe(lines[0].left);
  expect(lines[0].left).toBeGreaterThan(svg.right);
  const center = ({ top, bottom }) => (top + bottom) / 2;
  expect(Math.abs(center(svg) - center(lines[0]))).toBeLessThanOrEqual(1);
  expect(Math.abs(center(count) - center(lines[0]))).toBeLessThanOrEqual(2);
  expect(box.right - count.right).toBe(12);
  expect(lines[0].right).toBeLessThanOrEqual(count.left);
  expect(Math.abs(box.bottom - lines[1].bottom - (lines[0].top - box.top))).toBeLessThanOrEqual(1);
});

test('what is in a group lines up with the text of its title', async ({ page }) => {
  await show(page);
  const left = name =>
    row(page, name).evaluate(el => {
      const range = document.createRange();
      range.selectNodeContents([...el.childNodes].find(node => node.data?.trim()));
      return range.getBoundingClientRect().left;
    });
  expect(await left('Teh')).toBeCloseTo(await left('Katalog'), 1);
  const [title, first, second] = await Promise.all(['Katalog', 'Teh', 'Teko'].map(name => row(page, name).boundingBox()));
  expect(first.y - title.y - title.height).toBe(2);
  expect(second.y - first.y - first.height).toBe(2);
});

for (const [name, options, height] of [['a mouse', {}, 36], ['a finger', { hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } }, 44]]) {
  test.describe(() => {
    test.use(options);
    test(`with ${name} every row is ${height}px tall`, async ({ page }) => {
      await show(page);
      const heights = await page.locator('.av-nav :is(a, summary)').evaluateAll(all => all.map(el => el.getBoundingClientRect().height));
      expect(heights.map(one => Number(one.toFixed(2)))).toEqual(Array(7).fill(height));
    });
  });
}

test('hovering and pressing answer, and the current page keeps its colour', async ({ page }) => {
  await show(page);
  const link = row(page, 'Beranda');
  await link.hover();
  await expect(link).toHaveCSS('background-color', DEW);
  const shadow = () => link.evaluate(el => getComputedStyle(el).boxShadow);
  expect(await shadow()).toBe('none');
  await page.mouse.down();
  // No polling here: a press that fades in is a press nobody sees on a quick tap.
  expect(await shadow()).toContain('inset');
  await row(page, 'Pesanan').hover();
  await page.mouse.up();
  await page.waitForTimeout(200);
  await expect(row(page, 'Pesanan')).toHaveCSS('background-color', LIME);
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } });

  test('the hover colour does not stay behind after a tap', async ({ page }) => {
    await show(page);
    await row(page, 'Katalog').tap();
    await expect(row(page, 'Katalog')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  });
});

test('the focus ring is whole on every row, also inside a group and next to the current page', async ({ page }) => {
  await show(page);
  for (const name of ['Beranda', 'Pesanan', 'Katalog', 'Teh', 'Teko', 'Paket', 'Pelanggan']) {
    await page.keyboard.press('Tab');
    const link = row(page, name);
    await expect(link).toBeFocused();
    await freeze(page, 1000);
    const { x, y, width, height } = await link.boundingBox();
    const [cx, cy] = [x + width / 2, y + height / 2];
    for (const [px, py] of [[cx, y - 3], [cx, y + height + 3], [x - 3, cy], [x + width + 3, cy]]) expect(await column(page, px, py), name).toEqual([INK]);
  }
});

/** Slow enough to look at while it moves. */
const slow = seconds => `${css} :root { --av-dur-base: ${seconds}s }`;

/** It is on its way: past the start, not at the end yet, and as long as ever. */
const sliding = async (page, start) => {
  // Not after a fixed time: a busy machine may not have drawn a single frame yet.
  await expect.poll(async () => (await slider(page)).bar).toBeGreaterThan(start + 1);
  const { bar, row: end, length } = await slider(page);
  expect(bar).toBeLessThan(end - 5);
  expect(length).toBeCloseTo(20, 0);
};

test('the bar slides from the old page to the new one', async ({ page }) => {
  await show(page, { styles: slow(8) });
  const { bar: start } = await slider(page);
  await goTo(page, '/teko');
  await sliding(page, start);

  await show(page);
  await goTo(page, '/teko');
  await expect.poll(async () => { const { bar, row: end } = await slider(page); return Math.abs(bar - end); }).toBeLessThan(0.5);
});

test('the bar stays as long as ever when the menu gets shorter on the way', async ({ page }) => {
  await show(page, { styles: slow(8) });
  const { bar: start } = await slider(page);
  await goTo(page, '/teko');
  await expect.poll(async () => (await slider(page)).bar).toBeGreaterThan(start + 1);
  await row(page, 'Pelanggan').evaluate(el => el.remove());
  await sliding(page, start);
});

test('it also slides when people open a group and then pick a page in there', async ({ page }) => {
  await show(page, { open: '' });
  await page.evaluate(() =>
    document.addEventListener('click', event => {
      const link = event.target.closest('a');
      if (!link) return;
      event.preventDefault();
      document.querySelector('[aria-current]').removeAttribute('aria-current');
      link.setAttribute('aria-current', 'page');
    }),
  );
  const { bar: start } = await slider(page);
  await row(page, 'Katalog').click();
  await page.waitForTimeout(300);
  await page.addStyleTag({ content: ':root { --av-dur-base: 8s }' });
  await row(page, 'Paket').hover();
  await page.mouse.down();
  await page.waitForTimeout(50);
  await page.mouse.up();
  await sliding(page, start);
});

test('a group grows open, and meanwhile the bar stays on its row', async ({ page }) => {
  await show(page, { current: '/pelanggan', open: '', styles: slow(30) });
  const height = () => page.locator('details').evaluate(el => el.getBoundingClientRect().height);
  expect(await height()).toBe(36);
  await row(page, 'Katalog').click();
  await page.waitForTimeout(300);
  expect(await barred(page)).toEqual(['Pelanggan']);
  await page.mouse.move(5, 5);
  expect(await barred(page)).toEqual(['Pelanggan']);
  const early = await height();
  expect(early).toBeGreaterThan(41);
  expect(early).toBeLessThan(36 + 3 * 38 - 5);
});

for (const [who, open] of [['people open', page => row(page, 'Katalog').click()], ['a script opens', page => page.evaluate(() => (document.querySelector('details').open = true))]]) {
  test(`when ${who} the group of the current page, that shows up together with its row, bar and all`, async ({ page }) => {
    await show(page, { current: '/hadiah', open: '', styles: slow(8) });
    await open(page);
    // Below the edge of what is open so far, there is nothing of it to be seen.
    const [edge, { x }] = [await page.locator('details').evaluate(el => el.getBoundingClientRect().bottom), await row(page, 'Paket').boundingBox()];
    expect(await column(page, x + 1, edge + 8, 100)).not.toContain(INK);
    const covered = () => page.locator('details').evaluate(el => el.getBoundingClientRect().bottom < el.lastElementChild.getBoundingClientRect().bottom - 18);
    expect(await covered()).toBe(true);
    await expect.poll(covered, { timeout: 9000 }).toBe(false);
    await expect.poll(() => barred(page), { timeout: 9000 }).toEqual(['Paket']);
  });
}

test('two menus on a page each keep their own bar, and it never gets in the way of a click', async ({ page }) => {
  await show(page);
  await page.evaluate(() => {
    const other = document.querySelector('.av-nav').cloneNode(true);
    other.style.marginTop = '40px';
    other.querySelector('[aria-current]').removeAttribute('aria-current');
    other.querySelector('a').setAttribute('aria-current', 'page');
    document.body.append(other);
  });
  expect(await barred(page)).toEqual(['Pesanan', 'Beranda']);
  const { x, y, height } = await row(page, 'Pesanan').first().boundingBox();
  expect(await page.evaluate(([left, top]) => document.elementFromPoint(left, top).getAttribute('href'), [x + 1, y + height / 2])).toBe('/pesanan');
});

test('without a current page there is no bar', async ({ page }) => {
  await show(page, { current: 'none' });
  expect(await barred(page)).toEqual([]);
  const { x, y, height } = await page.locator('.av-nav').boundingBox();
  expect(await column(page, x + 1, y - 10, height + 20)).not.toContain(INK);
});

test('it fits a narrow phone with text at 200%, and long words break', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await show(page, { current: '/teko' });
  await page.addStyleTag({ content: 'html { font-size: 32px } body { margin: 16px !important } .av-nav { width: auto !important }' });
  await row(page, 'Teko').evaluate(el => (el.textContent = 'Pertanggungjawabannyalah'));
  await row(page, 'Beranda').evaluate(el => el.lastChild.replaceWith('Keanekaragamannyalah'));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const cut = await page.locator('.av-nav :is(a, summary)').evaluateAll(all => all.filter(el => el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight).length);
  expect(cut).toBe(0);
});

test('nothing moves for people who turned animation off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show(page, { open: '' });
  await row(page, 'Katalog').click();
  await goTo(page, '/hadiah');
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  expect(await barred(page)).toEqual(['Paket']);
});
