import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { expect, test } from '@playwright/test';

const css = ['dist/tokens.css', 'src/components/button.css', 'src/components/tooltip.css'].map(file => readFileSync(file, 'utf8')).join('\n');
const font = `@font-face { font-family: 'Mona Sans'; font-weight: 200 900; src: url(data:font/woff2;base64,${readFileSync('fonts/mona-sans.woff2', 'base64')}) }`;

// The second one is the same file, in a browser that has never heard of anchor positioning.
const BROWSERS = [['with anchor positioning', css], ['without it', css.replace(/@supports[^{]+/g, '@supports (av: none) ')]];
const [WIDTH, HEIGHT] = [360, 400];
test.use({ viewport: { width: WIDTH, height: HEIGHT } });

const TEXT = 'Bisa dibuka lagi kapan saja.';
const LONG = 'Pindah ke folder Arsip, dan bisa dibuka lagi kapan saja dari menu samping.';

const tip = ({ text = TEXT, look = '', id = 'tip-1' } = {}) => `
  <span class="av-tip">
    <button class="av-button" aria-describedby="${id}">Arsipkan</button>
    <span class="av-tooltip ${look}" role="tooltip" id="${id}">${text}</span>
  </span>`;
const at = (place, options) => `<div style="position: absolute; ${place}">${tip(options)}</div>`;
const MIDDLE = 'left: 130px; top: 180px';

const show = (page, body, styles = css) => page.setContent(`<!doctype html><html lang="id"><meta name="viewport" content="width=device-width" /><style>${styles} body { margin: 0 }</style><body>${body}</body></html>`);
const parts = page => [page.getByRole('button').first(), page.locator('.av-tooltip').first()];
const boxes = page => Promise.all(parts(page).map(part => part.boundingBox()));
const middle = box => box.x + box.width / 2;

/** Which side it is on, and how much room there is between the two. */
const placed = async page => {
  const [button, tooltip] = await boxes(page);
  const above = tooltip.y < button.y;
  return { side: above ? 'above' : 'below', gap: above ? button.y - tooltip.y - tooltip.height : tooltip.y - button.y - button.height };
};

/** Holds every movement at one moment, in ms after it was set off. */
const freeze = (page, time) =>
  page.evaluate(ms => {
    for (const animation of document.getAnimations()) {
      animation.pause();
      animation.currentTime = ms;
    }
  }, time);

/** The colour on screen at one point, the way people see it. */
const pixel = async (page, x, y) => {
  const png = await page.screenshot({ clip: { x: Math.floor(x), y: Math.floor(y), width: 1, height: 1 } });
  const data = [];
  for (let at = 8; at < png.length; at += 12 + png.readUInt32BE(at)) {
    if (png.toString('latin1', at + 4, at + 8) === 'IDAT') data.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
  }
  return `rgb(${[...inflateSync(Buffer.concat(data)).subarray(1, 4)].join(', ')})`;
};
const INK = 'rgb(20, 32, 26)';
/** Whether that point is dark. Edges are soft, so it does not have to be the exact colour. */
const dark = async (page, x, y) => (await pixel(page, x, y)).match(/\d+/g).every(part => part < 50);

test('until it is needed nobody runs into it, and still it describes the button', async ({ page }) => {
  await show(page, at(MIDDLE));
  const [button] = parts(page);
  await expect(button).toHaveAccessibleDescription(TEXT);
  await expect(page.getByRole('tooltip')).toHaveCount(0);

  // Right where it would open.
  const box = await button.boundingBox();
  await page.mouse.move(middle(box), box.y - 25);
  await page.waitForTimeout(700);
  await expect(page.getByRole('tooltip')).toHaveCount(0);
});

for (const [browser, styles] of BROWSERS) {
  test(`${browser}: a pointer has to rest on the button, and when it goes the tooltip is gone quickly`, async ({ page }) => {
    await show(page, at(MIDDLE), styles);
    const [button, tooltip] = parts(page);
    await button.hover();
    await freeze(page, 200);
    await expect(tooltip).toBeHidden();
    await freeze(page, 600);
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toHaveCSS('opacity', '1');

    await page.mouse.move(5, 5);
    const rest = await tooltip.evaluate(el => Math.max(...el.getAnimations().map(animation => animation.effect.getComputedTiming().endTime)));
    expect(rest).toBeLessThanOrEqual(150);
    await expect(tooltip).toBeHidden();
  });

  test(`${browser}: from the keyboard it shows at once, and goes with the focus`, async ({ page }) => {
    await show(page, at(MIDDLE) + '<button>Lain</button>', styles);
    const [, tooltip] = parts(page);
    await page.keyboard.press('Tab');
    await freeze(page, 20);
    await expect(tooltip).toBeVisible();
    expect(Number(await tooltip.evaluate(el => getComputedStyle(el).opacity))).toBeGreaterThan(0);
    await page.keyboard.press('Tab');
    await expect(tooltip).toBeHidden();
  });

  for (const [side, look] of [['above', ''], ['below', 'av-tooltip--bottom']]) {
    test(`${browser}: it opens ${side} the button, and the pointer can cross over to it`, async ({ page }) => {
      await show(page, at(MIDDLE, { look }), styles);
      const [button, tooltip] = parts(page);
      await button.hover();
      await freeze(page, 1000);
      const [from, to] = await boxes(page);
      expect(await placed(page)).toEqual({ side, gap: 10 });
      expect(Math.abs(middle(from) - middle(to))).toBeLessThanOrEqual(0.5);
      expect(await dark(page, middle(from), side === 'above' ? to.y + to.height + 2 : to.y - 3)).toBe(true);

      const lost = [];
      const [start, end] = [from.y + from.height / 2, to.y + to.height / 2];
      for (let y = start; Math.abs(y - end) >= 1; y += Math.sign(end - start) / 2) {
        await page.mouse.move(middle(from) + 20, y);
        if (!(await page.locator('.av-tip').evaluate(el => el.matches(':hover')))) lost.push(y);
      }
      expect(lost).toEqual([]);
      await page.waitForTimeout(200);
      await expect(tooltip).toBeVisible();
    });
  }

  test(`${browser}: while it is closed it does not make the page any bigger`, async ({ page }) => {
    await show(page, `${at('right: 0; bottom: 0', { text: LONG })}${at('right: 0; bottom: 0', { text: LONG, look: 'av-tooltip--bottom', id: 'tip-2' })}`, styles);
    expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])).toEqual([WIDTH, HEIGHT]);
  });
}

test('a click with the mouse does not leave it standing there', async ({ page }) => {
  await show(page, at(MIDDLE));
  const [button, tooltip] = parts(page);
  await button.click();
  await expect(tooltip).toBeVisible();
  await page.mouse.move(5, 5);
  await expect(button).toBeFocused();
  await expect(tooltip).toBeHidden();
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true });

  test('one tap presses the button and shows the tooltip, and a tap somewhere else closes it', async ({ page }) => {
    await show(page, at(MIDDLE) + '<button>Lain</button>');
    const [button, tooltip] = [page.getByRole('button', { name: 'Arsipkan' }), page.locator('.av-tooltip')];
    await button.evaluate(el => el.addEventListener('click', () => (el.dataset.pressed = Number(el.dataset.pressed ?? 0) + 1)));
    await button.tap();
    await freeze(page, 20);
    await expect(tooltip).toBeVisible();
    await expect(button).toHaveAttribute('data-pressed', '1');

    // An iPhone does not focus a button that is tapped, it only leaves :hover on.
    await button.evaluate(el => el.blur());
    await page.waitForTimeout(300);
    await expect(tooltip).toBeVisible();
    await page.touchscreen.tap(10, 200);
    await expect(tooltip).toBeHidden();

    // Elsewhere :hover can go, and the focus stays until something else takes it.
    await button.tap();
    await page.mouse.move(5, 200);
    await page.waitForTimeout(300);
    await expect(tooltip).toBeVisible();
    await page.getByRole('button', { name: 'Lain' }).tap();
    await expect(tooltip).toBeHidden();
  });
});

for (const look of ['', 'av-tooltip--bottom']) {
  test(`it never leaves the screen, and still points at its button ${look}`, async ({ page }) => {
    for (const x of ['left: 0', 'left: 130px', 'right: 0']) {
      for (const y of ['top: 0', 'top: 180px', 'bottom: 0']) {
        await show(page, at(`${x}; ${y}`, { text: LONG, look }));
        await page.keyboard.press('Tab');
        await freeze(page, 1000);
        const [button, tooltip] = await boxes(page);
        const room = [tooltip.x, tooltip.y, WIDTH - tooltip.x - tooltip.width, HEIGHT - tooltip.y - tooltip.height];
        expect(Math.min(...room), `${x}; ${y}`).toBeGreaterThanOrEqual(8);

        const side = { 'top: 0': 'below', 'bottom: 0': 'above' }[y] ?? (look ? 'below' : 'above');
        expect(await placed(page), `${x}; ${y}`).toEqual({ side, gap: 10 });
        const [near, far] = side === 'above' ? [tooltip.y + tooltip.height + 2, tooltip.y - 3] : [tooltip.y - 3, tooltip.y + tooltip.height + 2];
        expect(await dark(page, middle(button), near), `${x}; ${y}`).toBe(true);
        expect(await dark(page, middle(button), far), `${x}; ${y}`).toBe(false);
      }
    }
  });
}

test('it comes out of the button, also when it had to change sides', async ({ page }) => {
  for (const [place, look, side] of [[MIDDLE, '', 'above'], [MIDDLE, 'av-tooltip--bottom', 'below'], ['left: 130px; top: 0', '', 'below'], ['left: 130px; bottom: 0', 'av-tooltip--bottom', 'above']]) {
    await show(page, at(place, { look }));
    await page.keyboard.press('Tab');
    await freeze(page, 0);
    expect(await placed(page)).toEqual({ side, gap: 6 });
    await freeze(page, 1000);
    expect(await placed(page)).toEqual({ side, gap: 10 });
  }
});

test('the text wraps after about 28 letters, also in a toolbar where nothing wraps, and a long word breaks', async ({ page }) => {
  await show(page, `<div style="white-space: nowrap">${at(MIDDLE, { text: LONG })}</div>`, css + font);
  await page.evaluate(() => document.fonts.ready);
  const [, tooltip] = parts(page);
  await page.keyboard.press('Tab');
  await freeze(page, 1000);
  const lines = text =>
    tooltip.evaluate((el, t) => {
      el.textContent = t;
      const range = document.createRange();
      range.selectNodeContents(el);
      return { count: new Set([...range.getClientRects()].map(({ top }) => top)).size, fits: el.scrollWidth <= el.clientWidth };
    }, text);
  expect(await lines(TEXT)).toEqual({ count: 1, fits: true });
  expect(await lines(`${TEXT} Yuk.`)).toEqual({ count: 2, fits: true });
  expect(await lines(LONG)).toEqual({ count: 3, fits: true });
  expect(await lines('Keanekaragaman'.repeat(4))).toEqual({ count: 3, fits: true });
});

for (const place of ['left: 0', 'right: 0']) {
  test(`it fits a narrow phone with text at 200% ${place}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await show(page, at(`${place}; top: 300px`, { text: LONG }), `${css} html { font-size: 32px }`);
    await page.keyboard.press('Tab');
    await freeze(page, 1000);
    const [, box] = await boxes(page);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  });
}

test('on a page that is scrolled it stays with its button, arrow and all, and a box around it does not cut it off', async ({ page }) => {
  await show(page, `<div style="margin: 700px 100px 2000px; height: 40px; overflow: hidden">${tip()}</div>`);
  const [button, tooltip] = parts(page);
  /** Where it is, and whether the arrow is really drawn between the two. */
  const whole = async () => {
    const [from, to] = await boxes(page);
    const { side, gap } = await placed(page);
    return { side, gap, arrow: await dark(page, middle(from), side === 'above' ? to.y + to.height + 2 : to.y - 3) };
  };
  await page.evaluate(() => scrollTo(0, 500));
  await button.hover();
  await expect(tooltip).toHaveCSS('opacity', '1');
  await expect.poll(whole).toEqual({ side: 'above', gap: 10, arrow: true });
  const [, before] = await boxes(page);
  expect(await dark(page, before.x + 4, before.y + before.height / 2)).toBe(true);

  // The keyboard keeps it open, wherever the pointer ends up. The browser moves it along when it draws the next frame.
  await button.focus();
  await page.keyboard.press('Shift');
  await page.evaluate(() => scrollTo(0, 560));
  await expect.poll(whole).toEqual({ side: 'above', gap: 10, arrow: true });
  expect((await boxes(page))[1].y).toBeCloseTo(before.y - 60, 0);
  // No room left above it.
  await page.evaluate(() => scrollTo(0, 680));
  await expect.poll(whole).toEqual({ side: 'below', gap: 10, arrow: true });
});

test('with more of them on a page, each one goes to its own button', async ({ page }) => {
  await show(page, at('left: 20px; top: 100px') + at('left: 200px; top: 300px', { id: 'tip-2' }));
  await page.keyboard.press('Tab');
  await freeze(page, 1000);
  expect(await placed(page)).toEqual({ side: 'above', gap: 10 });
});

test('it has the opposite colours of the page, and hangs above it', async ({ page }) => {
  await show(page, at(MIDDLE));
  const [, tooltip] = parts(page);
  await page.keyboard.press('Tab');
  await expect(tooltip).toHaveCSS('background-color', INK);
  await expect(tooltip).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(tooltip).toHaveCSS('box-shadow', /32px/);
});

test('it is simply there for people who turned animation off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show(page, at(MIDDLE));
  const [button, tooltip] = parts(page);
  await button.hover();
  await expect(tooltip).toBeVisible();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.mouse.move(5, 5);
  expect(await tooltip.isVisible()).toBe(false);
});

test('with the script from the docs, Escape closes it until pointer and focus have both left', async ({ page }) => {
  await show(page, at(MIDDLE) + '<button>Lain</button>');
  await page.addScriptTag({ content: readFileSync('docs/src/chapters/components/tooltip-escape.js', 'utf8') });
  const [button, tooltip] = parts(page);
  await button.hover();
  await expect(tooltip).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tooltip).toBeHidden();
  await page.mouse.move(5, 5);
  await button.hover();
  await expect(tooltip).toBeVisible();

  // Now with both. Taking the pointer away is not enough.
  await page.keyboard.press('Tab');
  await expect(button).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(tooltip).toBeHidden();
  await page.mouse.move(5, 5);
  await page.waitForTimeout(300);
  await expect(tooltip).toBeHidden();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(tooltip).toBeVisible();
});
