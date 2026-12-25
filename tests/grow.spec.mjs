import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const css = ['dist/tokens.css', 'src/motion.css'].map(file => readFileSync(file, 'utf8')).join('\n');
const js = readFileSync('src/motion.js', 'utf8');

test.use({ viewport: { width: 400, height: 300 }, hasTouch: true });

test.beforeEach(async ({ page }) => {
  await page.setContent(`<!doctype html><html lang="id"><style>${css} body { margin: 0; height: 300px; background: var(--av-canvas) } button { position: absolute; left: 100px; top: 50px; width: 80px; height: 40px }</style>
    <body><button>Ganti</button></body></html>`);
  await page.evaluate(async source => {
    const { grow } = await import(`data:text/javascript,${encodeURIComponent(source)}`);
    window.changes = 0;
    document.querySelector('button').addEventListener('click', event => {
      window.done = grow(() => {
        window.changes += 1;
        document.documentElement.dataset.avTheme = 'tactile';
      }, event);
    });
  }, js);
});

/** The circle at the moment it starts, and whatever else is moving. */
const growing = page =>
  page.evaluate(() =>
    document.getAnimations().map(({ animationName, effect }) => ({ name: animationName, on: effect.pseudoElement, from: effect.getKeyframes()[0].clipPath })),
  );
const theme = page => page.evaluate(() => document.documentElement.dataset.avTheme);

test('the new look grows out of the spot that was pressed', async ({ page }) => {
  await page.mouse.click(120, 60);
  await expect.poll(() => growing(page)).toEqual([{ name: 'av-grow', on: '::view-transition-new(root)', from: 'circle(0px at 120px 60px)' }]);
  expect(await theme(page)).toBe('tactile');

  // Halfway there are two looks at once: the new one inside the circle, the old one still outside.
  await page.evaluate(async () => {
    const [circle] = document.getAnimations();
    const radius = () => parseFloat(getComputedStyle(document.documentElement, '::view-transition-new(root)').clipPath.slice('circle('.length));
    // Almost standing still. If it really stood still, Safari would call the whole transition finished.
    circle.playbackRate = 0.0001;
    circle.currentTime = 0;
    while (radius() < 40) circle.currentTime += 1;
  });
  const shot = await page.screenshot();
  const colours = await page.evaluate(
    async ([png, points]) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
      const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d');
      canvas.drawImage(image, 0, 0);
      return points.map(([x, y]) => [...canvas.getImageData(x, y, 1, 1).data.slice(0, 3)].map(v => v.toString(16).padStart(2, '0')).join(''));
    },
    [shot.toString('base64'), [[120, 150], [380, 280]]],
  );
  expect(colours).toEqual(['eceeea', 'f6faee']);
});

test('with the keyboard it grows out of the middle of the button', async ({ page }) => {
  await page.getByRole('button').focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => growing(page)).toMatchObject([{ from: 'circle(0px at 140px 70px)' }]);
});

test('afterwards nothing is left behind, so other page transitions look the way they should', async ({ page }) => {
  await page.getByRole('button').click();
  await page.evaluate(() => done);
  expect(await growing(page)).toEqual([]);
  expect(await page.evaluate(() => [document.documentElement.getAttribute('style'), changes, document.documentElement.getAttributeNames().sort()])).toEqual(['', 1, ['data-av-theme', 'lang', 'style']]);
});

for (const [name, press] of [['mouse', page => page.mouse.click(170, 80)], ['finger', page => page.touchscreen.tap(170, 80)]]) {
  test(`a second press while it is still growing is not lost, with a ${name}`, async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.getByRole('button').click();
  await expect.poll(() => growing(page)).toHaveLength(1);
  await press(page);
  await expect.poll(() => page.evaluate(() => changes)).toBe(2);
  await expect.poll(() => growing(page)).toMatchObject([{ from: 'circle(0px at 170px 80px)' }]);
  await page.evaluate(() => done);
  expect(await page.evaluate(() => document.documentElement.getAttributeNames().sort())).toEqual(['data-av-theme', 'lang', 'style']);
  expect(errors).toEqual([]);
  });
}

test('it just changes for people who turned animation off, and in browsers that cannot do this', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button').click();
  expect(await theme(page)).toBe('tactile');
  expect(await growing(page)).toEqual([]);

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => {
    delete document.documentElement.dataset.avTheme;
    document.startViewTransition = undefined;
  });
  await page.getByRole('button').click();
  expect(await theme(page)).toBe('tactile');
  expect(await growing(page)).toEqual([]);
});
