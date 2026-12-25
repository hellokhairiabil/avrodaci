import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const css = ['dist/tokens.css', 'src/components/button.css'].map(file => readFileSync(file, 'utf8')).join('\n');

const show = (page, body) => page.setContent(`<!doctype html><html lang="id"><meta name="viewport" content="width=device-width"><style>${css}</style><body style="padding: 60px">${body}</body></html>`);
const style = (locator, property, pseudo) => locator.evaluate((el, [p, ps]) => getComputedStyle(el, ps)[p], [property, pseudo]);
const token = (page, name) =>
  page.evaluate(n => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.color = `var(--av-${n})`;
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  }, name);

const SIZES = [
  ['kecil', 'av-button av-button--sm', 32],
  ['biasa', 'av-button', 40],
  ['besar', 'av-button av-button--lg', 48],
];

test('the main button has the sheen, the edge, and both shadows of its theme', async ({ page }) => {
  await show(page, '<button class="av-button">Simpan</button>');
  const button = page.getByRole('button');
  expect(await style(button, 'backgroundColor')).toBe(await token(page, 'action-bg'));
  expect(await style(button, 'backgroundImage')).toContain('linear-gradient');
  expect(await style(button, 'borderTopColor')).toBe(await token(page, 'action-border'));
  expect(await style(button, 'boxShadow')).toMatch(/inset.*,.*2px/);
});

test('it changes on hover, and sinks at once when pressed', async ({ page }) => {
  await show(page, '<button class="av-button">Simpan</button>');
  const button = page.getByRole('button');
  await button.hover();
  await expect.poll(() => style(button, 'backgroundColor')).toBe(await token(page, 'action-bg-hover'));

  await page.mouse.down();
  // No polling here: a press that fades in is a press nobody sees on a quick tap.
  expect(await style(button, 'backgroundColor')).toBe(await token(page, 'action-bg-active'));
  expect(await style(button, 'translate')).toBe('0px 1px');
});

for (const [name, classes, height] of SIZES) {
  test.describe('on a touch screen', () => {
    test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } });

    test(`ukuran ${name} looks ${height}px tall, but can be tapped across 44px`, async ({ page }) => {
      await show(page, `<button class="${classes}">OK</button>`);
      const button = page.getByRole('button');
      const box = await button.boundingBox();
      expect(box.height).toBe(height);

      const hit = await button.evaluate(el => {
        const { left, top, width, height: h } = el.getBoundingClientRect();
        const [x, y] = [left + width / 2, top + h / 2];
        return [[0, -21], [0, 21], [-21, 0], [21, 0]].every(([dx, dy]) => document.elementFromPoint(x + dx, y + dy) === el);
      });
      expect(hit).toBe(true);
    });
  });
}

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } });

  test('the hover colour does not stay behind after a tap', async ({ page }) => {
    await show(page, '<button class="av-button">Simpan</button>');
    await page.getByRole('button').tap();
    await expect.poll(() => style(page.getByRole('button'), 'backgroundColor')).toBe(await token(page, 'action-bg'));
  });
});

test('the focus ring shows for the keyboard and not for the mouse', async ({ page }) => {
  await show(page, '<button class="av-button">Simpan</button>');
  const button = page.getByRole('button');
  await page.keyboard.press('Tab');
  await expect(button).toBeFocused();
  expect(await style(button, 'outlineStyle')).toBe('solid');
  expect(await style(button, 'outlineColor')).toBe(await token(page, 'focus-ring'));

  await show(page, '<button class="av-button">Simpan</button>');
  await button.click();
  await expect(button).toBeFocused();
  expect(await style(button, 'outlineStyle')).toBe('none');
});

test('a disabled button is flat, and hovering does nothing', async ({ page }) => {
  await show(page, '<button class="av-button" disabled>Simpan</button>');
  const button = page.getByRole('button');
  await button.hover({ force: true });
  expect(await style(button, 'backgroundColor')).toBe(await token(page, 'disabled-bg'));
  expect(await style(button, 'color')).toBe(await token(page, 'disabled-text'));
  expect(await style(button, 'backgroundImage')).toBe('none');
  expect(await style(button, 'boxShadow')).toBe('none');
});

for (const [variant, label] of [['', 'action-text'], ['av-button--outline', 'text'], ['av-button--ghost', 'text']]) {
  test(`loading keeps the size and the name, and ignores the pointer ${variant}`, async ({ page }) => {
    await show(page, `<button class="av-button ${variant}"><svg viewBox="0 0 16 16"></svg>Simpan</button>`);
    // Both themes happen to use the same dark colour for these two. A theme with white button text would not.
    await page.addStyleTag({ content: ':root { --av-action-text: rgb(1, 2, 3) }' });
    const button = page.getByRole('button', { name: 'Simpan' });
    const before = await button.boundingBox();
    expect(await style(button, 'color')).toBe(await token(page, label));

    await button.evaluate(el => el.setAttribute('aria-busy', 'true'));
    expect(await button.boundingBox()).toEqual(before);
    await expect(button).toBeVisible();
    expect(await style(button, 'pointerEvents')).toBe('none');
    expect(await style(button, 'animationName', '::before')).toBe('av-spin');
    expect(await style(button, 'borderTopColor', '::before')).toBe(await token(page, label));
  });
}

test('nothing moves for people who turned animation off', async ({ page }) => {
  await show(page, '<button class="av-button">Simpan</button><button class="av-button" aria-busy="true">Kirim</button>');
  const button = page.getByRole('button', { name: 'Simpan' });
  const running = () => page.evaluate(() => document.getAnimations().length);
  expect(await style(button, 'transitionDuration')).toBe('0.12s');
  expect(await running()).toBe(1);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await style(button, 'transitionDuration')).toBe('0s');
  expect(await running()).toBe(0);
});

test('a link can look the same as a button', async ({ page }) => {
  await show(page, '<button class="av-button">Buka</button> <a class="av-button" href="#x">Buka</a>');
  const [button, link] = [page.getByRole('button'), page.getByRole('link')];
  const [a, b] = [await button.boundingBox(), await link.boundingBox()];
  expect([b.width, b.height]).toEqual([a.width, a.height]);
  expect(await style(link, 'textDecorationLine')).toBe('none');
  expect(await style(link, 'color')).toBe(await style(button, 'color'));
});

test('a long label with text at 200% wraps instead of being cut off', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await show(page, '<button class="av-button">Simpan semua perubahan sekarang</button>');
  await page.addStyleTag({ content: 'html { font-size: 32px } body { padding: 16px !important }' });
  const button = page.getByRole('button');
  const [fits, box] = [await button.evaluate(el => el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth), await button.boundingBox()];
  expect(fits).toBe(true);
  expect(box.x + box.width).toBeLessThanOrEqual(320);
});
