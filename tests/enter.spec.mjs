import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const css = ['dist/tokens.css', 'src/motion.css'].map(file => readFileSync(file, 'utf8')).join('\n');
const js = readFileSync('src/motion.js', 'utf8');

test.use({ viewport: { width: 800, height: 600 } });

const show = (page, body) =>
  page.setContent(`<!doctype html><html lang="id"><style>${css} body { margin: 0 } .gap { height: 2000px }</style><body>${body}</body></html>`);

/** Runs the real module, the way a site would import it. */
const enter = page =>
  page.evaluate(async source => {
    const { enter } = await import(`data:text/javascript,${encodeURIComponent(source)}`);
    window.stop = enter();
    // One frame to look at the page, one more for the answer to reach the styles.
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done))));
  }, js);

const style = (locator, property) => locator.evaluate((el, p) => getComputedStyle(el)[p], property);
const moving = locator => locator.evaluate(el => el.getAnimations().map(a => a.animationName));
const scrollTo = (page, y) => page.evaluate(top => scrollTo(0, top), y);

/** Waiting looks a lot like being done, except that nothing can be seen. So look at both. */
const settled = async locator => {
  await expect.poll(async () => [await moving(locator), await style(locator, 'opacity')]).toEqual([[], '1']);
  expect(await style(locator, 'translate')).toBe('none');
};

test('without any JavaScript it rises into place when the page opens', async ({ page }) => {
  await show(page, '<p class="av-enter">Halo</p>');
  const text = page.getByText('Halo');
  expect(await moving(text)).toEqual(['av-enter']);
  const [first] = await text.evaluate(el => el.getAnimations()[0].effect.getKeyframes());
  expect(first).toMatchObject({ opacity: '0', translate: '0px 28px' });
  await settled(text);
});

test('further down it waits, unseen, until it is on screen', async ({ page }) => {
  await show(page, '<div class="gap"></div><p class="av-enter">Halo</p><div class="gap"></div>');
  await enter(page);
  const text = page.getByText('Halo');
  expect(await moving(text)).toEqual([]);
  expect(await style(text, 'opacity')).toBe('0');

  await scrollTo(page, 1700);
  await expect.poll(() => moving(text)).toEqual(['av-enter']);
  await settled(text);

  // Once is enough: coming back to it later should not play it again.
  await scrollTo(page, 0);
  await scrollTo(page, 1700);
  await page.waitForTimeout(100);
  expect(await moving(text)).toEqual([]);
});

test('a sliver at the edge is not enough to start', async ({ page }) => {
  await show(page, '<div class="gap"></div><p class="av-enter" style="margin: 0; height: 400px">Halo</p><div class="gap"></div>');
  await enter(page);
  const text = page.getByText('Halo');
  await scrollTo(page, 2000 - 600 + 30);
  await page.waitForTimeout(100);
  expect(await style(text, 'opacity')).toBe('0');
  await scrollTo(page, 2000 - 600 + 50);
  await expect.poll(() => moving(text)).toEqual(['av-enter']);
});

test('what arrives together starts one after another', async ({ page }) => {
  await show(page, `<div class="gap"></div><div style="display: flex">${'<p class="av-enter">x</p>'.repeat(3)}<p class="av-enter" style="--av-order: 9">x</p></div>`);
  await enter(page);
  await scrollTo(page, 5000);
  await expect.poll(() => moving(page.locator('p').first())).toEqual(['av-enter']);
  const delays = await page.locator('p').evaluateAll(all => all.map(el => getComputedStyle(el).animationDelay));
  // The last one brought its own order, and keeps it.
  expect(delays).toEqual(['0s', '0.06s', '0.12s', '0.54s']);
});

test('a long line of them does not keep the last one waiting', async ({ page }) => {
  await show(page, `<div class="gap"></div>${'<p class="av-enter" style="display: inline-block">x</p>'.repeat(20)}`);
  await enter(page);
  await scrollTo(page, 5000);
  const last = page.locator('p').last();
  await expect.poll(() => moving(last)).toEqual(['av-enter']);
  expect(parseFloat(await style(last, 'animationDelay'))).toBeLessThan(0.5);
});

test('a group enters as one, even the parts that are still below the edge', async ({ page }) => {
  await show(
    page,
    `<div class="gap"></div>
     <section class="av-enter-group" style="height: 500px"><p class="av-enter">Judul</p><p class="av-enter" style="margin-top: 380px">Keterangan</p></section>
     <div class="gap"></div>`,
  );
  await enter(page);
  const [title, note] = [page.getByText('Judul'), page.getByText('Keterangan')];
  expect(await style(title, 'opacity')).toBe('0');
  expect(await style(note, 'opacity')).toBe('0');

  await scrollTo(page, 1600);
  await expect.poll(() => moving(note)).toEqual(['av-enter']);
  expect(await style(note, 'animationDelay')).toBe('0.06s');
  await settled(title);
  await settled(note);
});

for (const [name, body] of [
  ['the last line of the page', '<div class="gap"></div><p class="av-enter" style="margin: 0; font-size: 12px">akhir</p>'],
  ['something many screens tall', '<div class="gap"></div><p class="av-enter" style="height: 20000px">akhir</p>'],
  ['something as tall as the screen', '<div class="gap"></div><p class="av-enter" style="margin: 0; height: 600px">akhir</p>'],
]) {
  test(`${name} is never left out`, async ({ page }) => {
    await show(page, body);
    await enter(page);
    expect(await style(page.getByText('akhir'), 'opacity')).toBe('0');
    await scrollTo(page, 2000);
    await settled(page.getByText('akhir'));
  });
}

test('a script that arrives late leaves alone what people are already reading', async ({ page }) => {
  await show(page, '<p class="av-enter">Halo</p>');
  const text = page.getByText('Halo');
  await settled(text);
  await enter(page);
  expect(await moving(text)).toEqual([]);
  expect(await style(text, 'opacity')).toBe('1');
});

test('it ends the way the element looks by itself', async ({ page }) => {
  await show(page, '<style>.soft { opacity: 0.5 }</style><div class="gap"></div><p class="av-enter soft">Halo</p>');
  await enter(page);
  const text = page.getByText('Halo');
  expect(await style(text, 'opacity')).toBe('0');
  await scrollTo(page, 5000);
  await expect.poll(() => style(text, 'opacity')).toBe('0.5');
});

for (const media of [{ reducedMotion: 'reduce' }, { media: 'print' }]) {
  test(`nothing is hidden or moving with ${JSON.stringify(media)}`, async ({ page }) => {
    await page.emulateMedia(media);
    await show(page, '<p class="av-enter">Atas</p><div class="gap"></div><section class="av-enter-group"><p class="av-enter">Bawah</p></section>');
    await enter(page);
    expect(await style(page.getByText('Atas'), 'opacity')).toBe('1');
    expect(await style(page.getByText('Bawah'), 'opacity')).toBe('1');
    if (media.reducedMotion) expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  });
}

test('stopping shows whatever was still waiting', async ({ page }) => {
  await show(page, '<div class="gap"></div><p class="av-enter">Satu</p><section class="av-enter-group"><p class="av-enter">Dua</p></section>');
  await enter(page);
  expect(await style(page.getByText('Satu'), 'opacity')).toBe('0');
  await page.evaluate(() => stop());
  await settled(page.getByText('Satu'));
  await settled(page.getByText('Dua'));
});
