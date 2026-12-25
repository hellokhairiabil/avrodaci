import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const css = ['dist/tokens.css', 'src/components/pagination.css'].map(file => readFileSync(file, 'utf8')).join('\n');
// With the real font, because this is about the widths of its digits.
const font = `@font-face { font-family: 'Mona Sans'; src: url(data:font/woff2;base64,${readFileSync('fonts/mona-sans.woff2').toString('base64')}); font-weight: 200 900 }`;

// Without the viewport line, a phone lays the page out for a screen of 980px, and WebKit then taps next to everything.
const show = async (page, body, width = 600) => {
  await page.setContent(`<!doctype html><html lang="id"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css} ${font}</style><body style="margin: 0; padding: 60px 16px"><div id="place" style="width: ${width}px">${body}</div></body></html>`);
  await page.evaluate(() => document.fonts.load("500 14px 'Mona Sans'"));
  await page.evaluate(() => document.addEventListener('click', event => event.preventDefault()));
};
const style = (locator, property, pseudo) => locator.evaluate((el, [p, ps]) => getComputedStyle(el, ps)[p], [property, pseudo]);
const token = (page, name) =>
  page.evaluate(n => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.color = `var(--av-${n})`;
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  }, name);

const step = (name, to) => `<a ${to ? `href="?halaman=${to}"` : 'role="link" aria-disabled="true"'} aria-label="${name}"><svg viewBox="0 0 16 16"><path d="M10 3 5 8l5 5" /></svg></a>`;
/** 0 is an ellipsis. */
const pages = (now, places) => {
  const total = places.at(-1);
  return `<nav class="av-pagination" aria-label="Halaman">
    ${step('Sebelumnya', now - 1)}
    ${places.map(p => (p ? `<a href="?halaman=${p}"${p === now ? ' aria-current="page"' : ''}>${p}</a>` : '<span aria-hidden="true">…</span>')).join('\n')}
    <span class="av-pagination__count">${now} dari ${total}</span>
    ${step('Berikutnya', now < total && now + 1)}
  </nav>`;
};
const FIVE = pages(5, [1, 0, 4, 5, 6, 0, 12]);

/** What a screen reader comes across, in order. Hidden things are not in it. */
const links = place => place.getByRole('link').evaluateAll(all => all.map(el => el.getAttribute('aria-label') ?? el.textContent));
/** Everything on screen: which box it has inside the place it was given. */
const boxes = page =>
  page.locator('.av-pagination > *:visible').evaluateAll(all =>
    all.map(el => {
      const [box, place] = [el.getBoundingClientRect(), document.querySelector('#place').getBoundingClientRect()];
      return { left: box.left - place.left, right: box.right - place.left, top: box.top - place.top, width: box.width, height: box.height };
    }),
  );

test('the current page stands out by its colour, its weight and its edge', async ({ page }) => {
  await show(page, FIVE);
  const [now, other] = [page.getByRole('link', { name: '5', exact: true }), page.getByRole('link', { name: '4', exact: true })];
  expect(await style(now, 'backgroundColor')).toBe(await token(page, 'highlight-bg'));
  expect(await style(now, 'color')).toBe(await token(page, 'highlight-text'));
  expect(await style(now, 'borderTopColor')).toBe(await token(page, 'border-control'));
  expect(await style(now, 'fontWeight')).toBe('600');
  expect(await style(other, 'borderTopColor')).toBe('rgba(0, 0, 0, 0)');
  // One step lighter is hard to see at this size.
  expect(Number(await style(other, 'fontWeight'))).toBeLessThanOrEqual(400);
  expect(await style(other, 'color')).toBe(await token(page, 'text'));
  expect(await style(other, 'textDecorationLine')).toBe('none');
});

test('everything stands in squares of 40px, on one line, in the middle of its place', async ({ page }) => {
  await show(page, FIVE);
  const all = await boxes(page);
  expect(all).toHaveLength(9);
  for (const { width, height, top } of all) expect([width, height, top]).toEqual([40, 40, 0]);
  expect(all[0].left).toBe(600 - all.at(-1).right);
});

for (const [name, width] of [['wide', 600], ['narrow', 300]]) {
  test(`nothing moves from page 9 to page 10, ${name}`, async ({ page }) => {
    await show(page, pages(9, [1, 0, 8, 9, 10, 0, 20]), width);
    const before = await boxes(page);
    await show(page, pages(10, [1, 0, 9, 10, 11, 0, 20]), width);
    expect(await boxes(page)).toEqual(before);
  });
}

test('its digits have equal widths', async ({ page }) => {
  await show(page, FIVE);
  const widths = await page.getByRole('link', { name: '4', exact: true }).evaluate(el =>
    ['0', '1', '8'].map(digit => {
      el.textContent = digit.repeat(40);
      const range = document.createRange();
      range.selectNodeContents(el.firstChild);
      return range.getBoundingClientRect().width;
    }),
  );
  // Mona Sans itself is a few percent off here. With its ordinary digits the 1 is only half as wide as the 0.
  expect(Math.min(...widths) / Math.max(...widths)).toBeGreaterThan(0.85);
});

test('a page lights up on hover, and sinks at once when pressed', async ({ page }) => {
  await show(page, FIVE);
  const link = page.getByRole('link', { name: '4', exact: true });
  expect(await style(link, 'backgroundColor')).toBe('rgba(0, 0, 0, 0)');
  await link.hover();
  await expect.poll(() => style(link, 'backgroundColor')).toBe(await token(page, 'surface-hover'));
  await page.mouse.down();
  // No polling here: a press that fades in is a press nobody sees on a quick tap.
  expect(await style(link, 'translate')).toBe('0px 1px');
  expect(await style(link, 'boxShadow')).toContain('inset');
});

test('the current page keeps its colour under the pointer', async ({ page }) => {
  await show(page, FIVE);
  const now = page.getByRole('link', { name: '5', exact: true });
  await now.hover();
  await page.waitForTimeout(150);
  expect(await style(now, 'backgroundColor')).toBe(await token(page, 'highlight-bg'));
});

test('the ring shows for the keyboard and not for the mouse', async ({ page }) => {
  await show(page, FIVE);
  await page.keyboard.press('Tab');
  const previous = page.getByRole('link', { name: 'Sebelumnya' });
  await expect(previous).toBeFocused();
  expect(await style(previous, 'outlineColor')).toBe(await token(page, 'focus-ring'));
  expect([await style(previous, 'outlineStyle'), await style(previous, 'outlineWidth'), await style(previous, 'outlineOffset')]).toEqual(['solid', '2px', '2px']);

  await show(page, FIVE);
  await previous.click();
  await expect(previous).toBeFocused();
  expect(await style(previous, 'outlineStyle')).toBe('none');
});

test('on the first page, previous is there but cannot be used', async ({ page }) => {
  await show(page, pages(1, [1, 2, 3, 4, 5, 0, 12]));
  const previous = page.getByRole('link', { name: 'Sebelumnya', disabled: true });
  await expect(previous).toBeVisible();
  const look = async () => [await style(previous, 'backgroundColor'), await style(previous, 'color'), await style(previous, 'translate')];
  const flat = [await token(page, 'disabled-bg'), await token(page, 'disabled-text'), 'none'];
  expect(await look()).toEqual(flat);
  await previous.hover();
  await page.mouse.down();
  await page.waitForTimeout(150);
  expect(await look()).toEqual(flat);
  await page.mouse.up();

  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: '1', exact: true })).toBeFocused();
});

test('it follows its place and not the window, and says everything once', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 600 });
  const count = page.getByText('5 dari 12');
  await show(page, FIVE, 600);
  expect(await links(page)).toEqual(['Sebelumnya', '1', '4', '5', '6', '12', 'Berikutnya']);
  await expect(count).toBeHidden();

  await show(page, FIVE, 300);
  expect(await links(page)).toEqual(['Sebelumnya', 'Berikutnya']);
  await expect(count).toBeVisible();
  const [previous, middle, next] = await boxes(page);
  expect([previous.left, next.right]).toEqual([0, 300]);
  expect(middle.left + middle.width / 2).toBe(150);
});

// 182px is what is left inside a card on a phone of 360px, when everything in rem is twice as large.
for (const [root, smallest] of [[16, 130], [32, 182]]) {
  test(`it folds before anything falls off, text at ${(root / 16) * 100}%`, async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 600 });
    await show(page, FIVE);
    await page.addStyleTag({ content: `html { font-size: ${root}px }` });
    const seen = new Set();
    for (const width of [130, 182, 240, 288, 320, 360, 391, 392, 393, 420, 480, 600, 783, 784, 900].filter(w => w >= smallest)) {
      await page.locator('#place').evaluate((el, w) => (el.style.width = `${w}px`), width);
      const all = await boxes(page);
      seen.add(all.length);
      expect(new Set(all.map(({ top }) => top)).size, `one line at ${width}px`).toBe(1);
      for (const { left, right } of all) expect(left >= 0 && right <= width, `${left} to ${right} at ${width}px`).toBe(true);
    }
    expect([...seen].sort()).toEqual([3, 9]);
  });
}

test('it does not vanish next to something else, or when its parent centres it', async ({ page }) => {
  for (const around of ['display: flex', 'display: grid; justify-items: center']) {
    await show(page, `<div style="${around}"><p style="margin: 0">Resep 41 sampai 50</p>${FIVE}</div>`);
    for (const { left, right } of await boxes(page)) expect(left >= 0 && right <= 600, around).toBe(true);
    expect((await boxes(page)).length, around).toBe(9);
  }
});

test('very long page numbers wrap instead of sticking out', async ({ page }) => {
  await show(page, pages(12345, [1, 0, 12344, 12345, 12346, 0, 24680]), 392);
  for (const { left, right } of await boxes(page)) expect(left >= 0 && right <= 392).toBe(true);
  // Squeezed onto one line the squares would fit as well, but the numbers would not fit in the squares.
  expect(await page.getByRole('link').evaluateAll(all => all.filter(el => el.scrollWidth > el.clientWidth).map(el => el.textContent))).toEqual([]);
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 800, height: 800 } });

  for (const width of [600, 300]) {
    test(`every link can be tapped across 44px, and none of them takes a tap from the next, in ${width}px`, async ({ page }) => {
      await show(page, FIVE, width);
      const missed = await page.getByRole('link').evaluateAll(all =>
        all.flatMap(el => {
          const { left, top, width: w, height: h } = el.getBoundingClientRect();
          const [x, y] = [left + w / 2, top + h / 2];
          return [[0, 0], [0, -21], [0, 21], [-21, 0], [21, 0]].filter(([dx, dy]) => document.elementFromPoint(x + dx, y + dy)?.closest('a') !== el).map(at => `${el.textContent.trim()} ${at}`);
        }),
      );
      expect(missed).toEqual([]);
    });
  }

  test('the hover colour does not stay behind after a tap', async ({ page }) => {
    await show(page, FIVE);
    const link = page.getByRole('link', { name: '4', exact: true });
    await link.tap();
    await expect.poll(() => style(link, 'backgroundColor')).toBe('rgba(0, 0, 0, 0)');
  });
});

test('nothing moves for people who turned animation off', async ({ page }) => {
  await show(page, FIVE);
  const link = page.getByRole('link', { name: '4', exact: true });
  expect(await style(link, 'transitionDuration')).toBe('0.12s');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await style(link, 'transitionDuration')).toBe('0s');
});

/** The section as it was last built. npm run test:browser builds it first. */
test.describe('in the docs', () => {
  const part = page => page.locator('#pagination');
  const open = async page => {
    await page.route('http://docs.example/**', route => route.fulfill({ path: `dist-docs${new URL(route.request().url()).pathname.replace(/\/$/, '/index.html')}` }));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('http://docs.example/#pagination');
  };
  const focused = page => page.evaluate(() => document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent);

  test('next goes on to the last page, stays under the finger, and then hands the focus over', async ({ page }) => {
    await open(page);
    const [now, next] = [part(page).locator('[role=status]'), part(page).getByRole('link', { name: 'Berikutnya' })];
    await expect(now).toHaveText('Resep 41 sampai 50 dari 120');
    await next.focus();
    const place = await next.boundingBox();
    for (let n = 6; n < 12; n++) {
      await page.keyboard.press('Enter');
      await expect(now).toHaveText(`Resep ${n * 10 - 9} sampai ${n * 10} dari 120`);
      await expect(part(page).locator('[aria-current=page]')).toHaveText(`${n}`);
      await expect(next).toBeFocused();
      expect(await next.boundingBox()).toEqual(place);
    }
    await page.keyboard.press('Enter');
    await expect(part(page).getByRole('link', { name: 'Berikutnya', disabled: true })).toBeVisible();
    await expect(part(page).getByRole('link', { name: '12', exact: true })).toBeFocused();
    expect(await links(part(page))).toEqual(['Sebelumnya', '1', '8', '9', '10', '11', '12', 'Berikutnya']);
    expect(page.url()).toBe('http://docs.example/#pagination');
  });

  test('previous does the same towards the first page', async ({ page }) => {
    await open(page);
    await part(page).getByRole('link', { name: 'Sebelumnya' }).focus();
    for (let n = 5; n > 1; n--) await page.keyboard.press('Enter');
    await expect(part(page).locator('[role=status]')).toHaveText('Resep 1 sampai 10 dari 120');
    await expect(part(page).getByRole('link', { name: 'Sebelumnya', disabled: true })).toBeVisible();
    expect(await focused(page)).toBe('1');
    expect(await links(part(page))).toEqual(['Sebelumnya', '1', '2', '3', '4', '5', '12', 'Berikutnya']);
  });

  test('a number opens its page, and a click leaves no ring behind', async ({ page }) => {
    await open(page);
    await part(page).getByRole('link', { name: '12', exact: true }).click();
    await expect(part(page).locator('[role=status]')).toHaveText('Resep 111 sampai 120 dari 120');
    const now = part(page).getByRole('link', { name: '12', exact: true });
    await expect(now).toBeFocused();
    expect(await style(now, 'outlineStyle')).toBe('none');
  });

  test('one page only, and more pages than fit', async ({ page }) => {
    await open(page);
    const amount = part(page).getByRole('slider', { name: 'Jumlah halaman' });
    await amount.press('Home');
    await expect(part(page).locator('[role=status]')).toHaveText('Resep 1 sampai 10 dari 10');
    await expect(part(page).getByRole('link', { disabled: true })).toHaveCount(2);
    await amount.press('End');
    await expect(part(page).locator('nav > *:visible')).toHaveCount(9);
  });

  test('the code is what is on screen, and works on an empty page', async ({ page, context }) => {
    await open(page);
    await part(page).getByRole('link', { name: 'Berikutnya' }).click();
    const empty = await context.newPage();
    await show(empty, await part(page).locator('.code code').textContent());
    expect(await links(empty)).toEqual(['Sebelumnya', '1', '5', '6', '7', '12', 'Berikutnya']);
    await expect(empty.locator('[aria-current=page]')).toHaveText('6');
    expect((await empty.locator('svg').first().boundingBox()).width).toBeGreaterThan(12);
  });

  test.describe('on a phone', () => {
    test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } });

    test('at the last page the focus goes to the only link that is left', async ({ page }) => {
      await open(page);
      const next = part(page).getByRole('link', { name: 'Berikutnya' });
      await expect(part(page).locator('.av-pagination__count')).toHaveText('5 dari 12');
      await next.focus();
      for (let n = 5; n < 12; n++) await page.keyboard.press('Enter');
      await expect(part(page).locator('.av-pagination__count')).toHaveText('12 dari 12');
      await expect(part(page).locator('.av-pagination__count')).toBeVisible();
      expect(await focused(page)).toBe('Sebelumnya');
    });
  });
});
