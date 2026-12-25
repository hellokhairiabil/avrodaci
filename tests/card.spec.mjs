import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const css = ['dist/tokens.css', 'src/components/card.css'].map(file => readFileSync(file, 'utf8')).join('\n');

/** The rest of the page comes after the design system, outside its layers, so it wins wherever they disagree. */
const show = async (page, body, rest = '') => {
  // Without the viewport line a phone zooms the page out, and then Safari's engine taps somewhere else than where the card is.
  await page.setContent(`<!doctype html><html lang="id"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style><style>${rest}</style><body style="margin: 0; padding: 60px">${body}</body></html>`);
  await page.evaluate(() => {
    window.pressed = [];
    addEventListener('click', event => {
      event.preventDefault();
      window.pressed.push(event.target.closest('a[href], button')?.textContent ?? 'nothing');
    });
  });
};
const LINKED = '<h2 class="av-card__title"><a class="av-card__link" href="#teh">Teh melati</a></h2>';
const card = ({ title = LINKED, media = '', more = '' } = {}) => `<article class="av-card" style="width: 300px; max-width: 100%">${media}${title}<p>Seduh tiga menit, jangan lebih.</p>${more}</article>`;

const pressed = page => page.evaluate(() => window.pressed);
const style = (locator, property) => locator.evaluate((el, p) => getComputedStyle(el)[p], property);
const look = page => page.locator('.av-card').evaluate(el => (({ translate, boxShadow, borderTopColor }) => ({ translate, boxShadow, borderTopColor }))(getComputedStyle(el)));
const token = (page, name, property = 'color') =>
  page.evaluate(
    ([n, p]) => {
      const probe = document.body.appendChild(document.createElement('i'));
      probe.style[p] = `var(--av-${n})`;
      const value = getComputedStyle(probe)[p];
      probe.remove();
      return value;
    },
    [name, property],
  );
const raised = page => expect.poll(() => style(page.locator('.av-card'), 'translate')).toBe('0px -6px');
const middle = async locator => {
  const { x, y, width, height } = await locator.boundingBox();
  return [x + width / 2, y + height / 2];
};

const PICTURE = `src="data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="400"/>')}" alt=""`;
for (const [name, media] of [
  ['a small, tall picture', `<img class="av-card__media" ${PICTURE} width="40" height="400">`],
  ['a drawing', '<svg class="av-card__media" viewBox="0 0 320 180"></svg>'],
  ['an empty box', '<div class="av-card__media"></div>'],
]) {
  test(`${name} fills the top of the card from edge to edge`, async ({ page }) => {
    // Half the web says this about pictures.
    await show(page, card({ media }), 'img, svg { max-width: 100% }');
    const [box, picture, title] = await Promise.all(['.av-card', '.av-card__media', '.av-card__title'].map(part => page.locator(part).boundingBox()));
    expect([picture.x, picture.y, picture.width]).toEqual([box.x + 1, box.y + 1, box.width - 2]);
    expect(picture.width / picture.height).toBeCloseTo(16 / 9, 1);
    expect(title.x - box.x).toBe(17);
    expect(title.y - (picture.y + picture.height)).toBeCloseTo(16, 0);
  });
}

test('the browser adds no margins of its own to what is inside', async ({ page }) => {
  await show(page, '<article class="av-card"><h2 class="av-card__title">Judul</h2><p>Satu</p><p>Dua</p></article><article class="av-card"><h2 class="av-card__title">Sendiri</h2></article>');
  const boxes = await Promise.all([page.locator('.av-card').first(), ...['Judul', 'Satu', 'Dua'].map(text => page.getByText(text))].map(part => part.boundingBox()));
  const [box, title, one, two] = boxes.map(({ y, height }) => ({ top: y, bottom: y + height }));
  expect([title.top - box.top, one.top - title.bottom, two.top - one.bottom, box.bottom - two.bottom]).toEqual([17, 8, 12, 17]);

  const [alone, only] = await Promise.all([page.locator('.av-card').last(), page.getByText('Sendiri')].map(part => part.boundingBox()));
  expect(alone.height - only.height).toBe(34);
});

test('pressing the card anywhere follows the link, which is called what the title says', async ({ page }) => {
  await show(page, card({ media: '<div class="av-card__media"></div>' }));
  await expect(page.getByRole('link')).toHaveAccessibleName('Teh melati');
  const { x, y, width, height } = await page.locator('.av-card').boundingBox();
  const places = [[width / 2, 40], [40, height - 30], [0.5, height / 2], [width - 0.5, height / 2], [width / 2, 0.5], [width / 2, height - 0.5]];
  for (const [left, top] of places) await page.mouse.click(x + left, y + top);
  expect(await pressed(page)).toEqual(places.map(() => 'Teh melati'));
});

test('a button and a second link inside it do their own thing, below the title and above it', async ({ page }) => {
  await show(page, card({ media: '<p><a href="#resep">Resep</a></p>', more: '<div><button>Simpan</button></div>' }));
  const button = page.getByRole('button', { name: 'Simpan' });
  await page.mouse.click(...(await middle(button)));
  await page.mouse.click(...(await middle(page.getByRole('link', { name: 'Resep' }))));
  expect(await pressed(page)).toEqual(['Simpan', 'Resep']);

  // The card stays up meanwhile. If it sank, it would pull the button away from under the mouse.
  await page.mouse.move(...(await middle(button)));
  await raised(page);
  await page.mouse.down();
  expect(await style(page.locator('.av-card'), 'translate')).toBe('0px -6px');
});

test('it floats up on hover, and is back on the page at once when pressed', async ({ page }) => {
  await show(page, card());
  const rest = await look(page);
  expect(rest.boxShadow).toBe(await token(page, 'shadow-card', 'boxShadow'));

  await page.mouse.move(...(await middle(page.locator('.av-card'))));
  await raised(page);
  await expect.poll(async () => (await look(page)).boxShadow).toBe(await token(page, 'shadow-float', 'boxShadow'));

  await page.mouse.down();
  // No polling here: a card that takes its time to sink answers too late.
  expect(await look(page)).toMatchObject({ translate: 'none', boxShadow: rest.boxShadow });

  await page.mouse.up();
  await page.mouse.move(0, 0);
  await expect.poll(() => look(page)).toEqual(rest);
});

test('it does not slip away from a mouse at its lower edge', async ({ page }) => {
  await show(page, card());
  const { x, y, width, height } = await page.locator('.av-card').boundingBox();
  await page.mouse.move(x + width / 2, y + height - 3);
  await raised(page);
  // One more pixel, so the browser looks again at what is under the mouse.
  await page.mouse.move(x + width / 2 + 1, y + height - 3);
  expect(await page.locator('.av-card').evaluate(el => el.matches(':hover'))).toBe(true);
  await page.mouse.down();
  await page.mouse.up();
  expect(await pressed(page)).toEqual(['Teh melati']);
});

test('a press at its upper edge counts, although the card sinks away from under it', async ({ page }) => {
  await show(page, card());
  const { x, y, width } = await page.locator('.av-card').boundingBox();
  await page.mouse.move(...(await middle(page.locator('.av-card'))));
  await raised(page);
  await page.mouse.move(x + width / 2, y - 3);
  await page.mouse.down();
  expect(await style(page.locator('.av-card'), 'translate')).toBe('none');
  await page.mouse.up();
  expect(await pressed(page)).toEqual(['Teh melati']);
});

for (const [name, title] of [
  ['a card without a link', '<h2 class="av-card__title">Teh melati</h2>'],
  ['a card with a link that goes nowhere', '<h2 class="av-card__title"><a class="av-card__link">Teh melati</a></h2>'],
]) {
  test(`${name} does nothing on hover, and its text can be selected`, async ({ page }) => {
    await show(page, card({ title }));
    const rest = await look(page);
    const text = page.getByText('Seduh');
    await page.mouse.move(...(await middle(text)));
    expect(await page.locator('.av-card').evaluate(el => el.matches(':hover') && document.getAnimations().length)).toBe(0);
    expect(await look(page)).toEqual(rest);
    expect(await text.evaluate((el, [x, y]) => document.elementFromPoint(x, y) === el, await middle(text))).toBe(true);
  });
}

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } });

  test('a press shows at once, and nothing is left of it after a tap', async ({ page }) => {
    await show(page, card());
    const rest = await look(page);
    await page.mouse.move(...(await middle(page.locator('.av-card'))));
    await page.mouse.down();
    expect(await look(page)).not.toEqual(rest);
    await page.mouse.up();
    await page.touchscreen.tap(...(await middle(page.locator('.av-card'))));
    expect(await pressed(page)).toEqual(['Teh melati', 'Teh melati']);
    await expect.poll(() => look(page)).toEqual(rest);
  });
});

test('there is one focus ring, around the whole card, and only for the keyboard', async ({ page }) => {
  // Many pages draw a ring on everything. That one would go around the title.
  await show(page, card({ more: '<button>Simpan</button>' }), ':focus-visible { outline: 3px dotted }');
  const [box, link, button] = [page.locator('.av-card'), page.getByRole('link'), page.getByRole('button')];
  const ring = async part => [await style(part, 'outlineStyle'), await style(part, 'outlineWidth'), await style(part, 'outlineOffset'), await style(part, 'outlineColor')];

  await page.keyboard.press('Tab');
  await expect(link).toBeFocused();
  expect(await ring(box)).toEqual(['solid', '2px', '2px', await token(page, 'focus-ring')]);
  expect(await style(link, 'outlineStyle')).toBe('none');

  await page.keyboard.press('Tab');
  await expect(button).toBeFocused();
  expect(await style(box, 'outlineStyle')).toBe('none');

  await link.evaluate(el => el.blur());
  await page.mouse.click(...(await middle(box)));
  await expect(link).toBeFocused();
  expect(await style(box, 'outlineStyle')).toBe('none');
});

test('a button inside does not shine through a menu on top of the page', async ({ page }) => {
  await show(page, `${card({ more: '<button>Simpan</button>' })}<div style="position: fixed; inset: 0; background: Canvas">Menu</div>`);
  const [x, y] = await middle(page.getByRole('button'));
  expect(await page.evaluate(([left, top]) => document.elementFromPoint(left, top).textContent, [x, y])).toBe('Menu');
});

test('it moves without a transition for people who turned animation off', async ({ page }) => {
  await show(page, card());
  expect(await style(page.locator('.av-card'), 'transitionDuration')).toBe('0.2s');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.mouse.move(...(await middle(page.locator('.av-card'))));
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  expect(await style(page.locator('.av-card'), 'translate')).toBe('0px -6px');
});

test('long words wrap inside the card, also in a grid and with text at 200%', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await show(
    page,
    `<div style="display: grid; grid-template-columns: 1fr"><article class="av-card">
      <h2 class="av-card__title"><a class="av-card__link" href="#x">Mempertanggungjawabkannya</a></h2>
      <p>https://kedai-teh.example/${'melati'.repeat(12)}</p></article></div>`,
    'html { font-size: 32px } body { padding: 16px !important }',
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const fits = await page.locator('.av-card__title, p').evaluateAll(all => all.map(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= 304 - 33));
  expect(fits).toEqual([true, true]);
});
