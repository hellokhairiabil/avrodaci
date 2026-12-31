import { readdirSync, readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { contrast } from '../scripts/contrast.mjs';

const { themes } = JSON.parse(readFileSync('dist/tokens.json', 'utf8'));
const phone = { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true };

test.use({
  baseURL: 'http://localhost:4173',
  // Only Chromium lets a test read the clipboard.
  permissions: async ({ browserName }, use) => use(browserName === 'chromium' ? ['clipboard-read', 'clipboard-write'] : []),
});

let errors;
test.beforeEach(({ page }) => {
  errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => message.type() === 'error' && errors.push(message.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

const open = async (page, hash = '') => {
  await page.goto(`/#${hash}`);
  await page.evaluate(() => document.fonts.ready);
};
const pickTheme = (page, id) => page.locator(`.side [name=theme][value=${id}]`).evaluate(input => input.click());
const clipboard = page => page.evaluate(() => navigator.clipboard.readText());
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Down the whole page, until everything has had its turn. In steps small enough for every part to pass the line where it starts. */
const scrollThrough = async page => {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.8) {
      scrollTo({ top: y, behavior: 'instant' });
      await new Promise(done => requestAnimationFrame(() => setTimeout(done, 30)));
    }
  });
  await expect(page.locator('[data-av-wait]')).toHaveCount(0);
  await page.evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect.getComputedTiming().endTime < 1e5).map(a => a.finished.catch(() => {}))));
};

for (const id of Object.keys(themes)) {
  for (const [size, options] of [['a phone', phone], ['a laptop', { viewport: { width: 1440, height: 900 } }]]) {
    test.describe(() => {
      test.use(options);

      test(`theme ${id} on ${size}: it fits, everything shows up, and axe finds nothing`, async ({ page }) => {
        test.slow();
        await open(page);
        await pickTheme(page, id);
        await expect(page.locator('html')).not.toHaveAttribute('data-av-grow');
        await scrollThrough(page);
        const hidden = await page.locator('.av-enter').evaluateAll(all => all.filter(el => getComputedStyle(el).opacity !== '1').length);
        expect(hidden).toBe(0);
        expect(await overflow(page)).toBe(0);

        // Those are the examples of how not to do it.
        const { violations } = await new AxeBuilder({ page }).exclude('.examples [data-no]').analyze();
        expect(violations.map(({ id: rule, nodes }) => `${rule}: ${nodes.map(node => node.target).slice(0, 4).join(' | ')}`)).toEqual([]);
      });
    });
  }
}

test.describe('on a phone', () => {
  test.use(phone);

  test('it still fits with text at 200%', async ({ page }) => {
    await open(page);
    await page.addStyleTag({ content: 'html { font-size: 32px }' });
    expect(await overflow(page)).toBe(0);
  });

  test('the menu covers the page, and lets go of it again', async ({ page }) => {
    await open(page);
    const [opener, menu] = [page.getByRole('button', { name: 'Menu', exact: true }), page.locator('#side')];
    await expect(menu).toBeHidden();
    await opener.click();
    await expect(menu).toBeVisible();
    await expect(page.getByRole('button', { name: 'Close menu' })).toBeFocused();
    expect(await page.locator('main').evaluate(el => el.inert)).toBe(true);

    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(opener).toBeFocused();

    await opener.click();
    await menu.getByRole('link', { name: 'Typography' }).click();
    await expect(menu).toBeHidden();
    await expect(page.getByRole('heading', { name: 'Typography', level: 2 })).toBeInViewport();
    expect(await page.locator('main').evaluate(el => el.inert)).toBe(false);
  });

  test('nothing that can be pressed is too small for a finger', async ({ page }) => {
    await open(page);
    const small = await page.locator('main :is(button, .choice label, .toggle, .swatches label, .letters label, .contents a)').evaluateAll(all =>
      all
        .map(el => {
          const { width, height } = el.getBoundingClientRect();
          const zone = getComputedStyle(el, '::after');
          return { name: el.textContent.trim().slice(0, 20) || el.className, width: Math.max(width, parseFloat(zone.width) || 0), height: Math.max(height, parseFloat(zone.height) || 0) };
        })
        .filter(({ width, height }) => width && (height < 40 || width < 32)),
    );
    expect(small).toEqual([]);
  });
});

test('the title of a chapter fits on one line, however wide the screen is', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  const broken = [];
  for (const id of Object.keys(themes)) {
    await pickTheme(page, id);
    for (const width of [320, 390, 768, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate(() => document.fonts.ready);
      const titles = await page.locator('.cover:not(#end) :is(h1, h2)').evaluateAll(all =>
        all.filter(el => el.clientHeight > parseFloat(getComputedStyle(el).lineHeight) * 1.5).map(el => el.textContent),
      );
      broken.push(...titles.map(title => `${title}, ${id}, ${width}px`));
    }
  }
  expect(broken).toEqual([]);
});

test('what a theme changes, the words next to it change as well', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  for (const [id, { tokens }] of Object.entries(themes)) {
    await pickTheme(page, id);
    const corner = page.locator('#radius li', { hasText: 'radius-md' });
    await expect(corner, id).toContainText(tokens['radius-md']);
    await expect(corner.locator('i'), id).toHaveCSS('border-radius', tokens['radius-md']);

    // With one font for everything there is nothing to choose from.
    const same = tokens['font-ui'] === tokens['font-body'];
    for (const part of ['#glyphs', '#type-tester']) await expect(page.locator(`${part} .choice`), `${id} ${part}`).toBeVisible({ visible: !same });
  }
});

test('every link inside the page leads somewhere, and no name is used twice', async ({ page }) => {
  await open(page);
  const { missing, twice, inline } = await page.evaluate(() => {
    const ids = [...document.querySelectorAll('[id]')].map(el => el.id);
    return {
      missing: [...document.querySelectorAll('a[href^="#"]')].map(a => a.hash.slice(1)).filter(id => !ids.includes(id)),
      twice: ids.filter((id, i) => ids.indexOf(id) !== i),
      inline: [...document.querySelectorAll('*')].filter(el => el.getAttributeNames().some(name => name.startsWith('on'))).length,
    };
  });
  expect({ missing, twice, inline }).toEqual({ missing: [], twice: [], inline: 0 });
});

test('a link to one part opens there, with that part marked in the menu', async ({ page }) => {
  await open(page, 'contrast-checker');
  await expect(page.getByRole('heading', { name: 'Contrast checker' })).toBeInViewport();
  await expect(page.locator('.side [aria-current]')).toHaveText(/Contrast checker/);
  await expect(page.locator('.side .open')).toHaveCount(1);
});

test('nothing waits or moves for people who turned animation off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  expect(await page.locator('.av-enter').evaluateAll(all => all.filter(el => getComputedStyle(el).opacity !== '1').length)).toBe(0);
  await expect(page.locator('.cover .rings').last()).toBeVisible();
  await pickTheme(page, 'tactile');
  await expect(page.locator('html')).toHaveAttribute('data-av-theme', 'tactile');
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('the checker says the same as the tests', async ({ page }) => {
  await open(page, 'contrast-checker');
  const part = page.locator('#contrast-checker');
  const check = async (bg, text) => {
    await part.getByRole('radiogroup', { name: 'Background' }).getByLabel(bg, { exact: true }).check();
    await part.getByRole('radiogroup', { name: 'Text' }).getByLabel(text, { exact: true }).check();
    return { number: await part.locator('strong').textContent(), verdicts: await part.locator('.score b').allTextContents() };
  };
  expect(await check('white', 'jade')).toEqual({ number: '2,25', verdicts: ['Fail', 'Fail'] });
  expect(await check('white', 'stone')).toEqual({ number: '4,09', verdicts: ['Fail', 'Pass'] });
  const { number, verdicts } = await check('jade', 'ink');
  expect(verdicts).toEqual(['Pass', 'Pass']);
  expect(Math.abs(Number(number.replace(',', '.')) - contrast('#4fc098', '#14201a'))).toBeLessThan(0.01);

  await part.getByRole('button', { name: 'Swap colors' }).click();
  await expect(part.locator('.layer')).toHaveCount(1);
  expect(await part.locator('.layer').evaluate(el => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color])).toEqual(['rgb(20, 32, 26)', 'rgb(79, 192, 152)']);
});

test('changing the theme also changes what CSS alone cannot', async ({ page }) => {
  await open(page, 'themes');
  await expect(page.locator('.own b').first()).toHaveText('white');
  await page.locator('[data-theme-pick=tactile]').click();
  await expect(page.locator('html')).toHaveAttribute('data-av-theme', 'tactile');
  await expect(page.locator('.own b').first()).toHaveText('yellow');
  await expect(page.locator('[data-font=font-ui] h4')).toHaveText('Plus Jakarta Sans');
  await expect(page.locator('.side [name=theme][value=tactile]')).toBeChecked();
  await expect(page.locator('[data-theme-pick=tactile]')).toHaveText('Lagi dipakai');
});

test('a new colour takes its time, and leaves one layer behind', async ({ page }) => {
  await open(page, 'on-color');
  const time = selector => page.evaluate(s => Math.max(0, ...[...document.querySelectorAll(s)].flatMap(el => el.getAnimations()).map(a => a.effect.getComputedTiming().duration)), selector);

  await page.locator('[name=logo-on][value=lime]').check();
  expect(await time('.spread')).toBe(1200);
  await expect(page.locator('.spread')).toHaveCount(0);
  await expect(page.locator('.on-colour')).toHaveCSS('background-color', 'rgb(227, 244, 160)');

  const demo = page.locator('.grow-demo');
  await demo.scrollIntoViewIfNeeded();
  for (let i = 0; i < 3; i++) await demo.click({ position: { x: 40 + i * 60, y: 40 } });
  expect(await time('.grow-demo .layer')).toBe(600);
  await expect(demo.locator('.layer')).toHaveCount(1);
});

test('the copy buttons copy the real files, and whatever the code shows right now', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the clipboard cannot be read');
  await open(page);
  await page.getByRole('button', { name: 'Copy tokens.css' }).first().click();
  expect(await clipboard(page)).toBe(readFileSync('dist/tokens.css', 'utf8'));
  await expect(page.getByRole('status').last()).toHaveText('tokens.css copied.');

  await page.getByRole('button', { name: 'Copy app-icon.svg' }).click();
  expect(await clipboard(page)).toBe(readFileSync('logo/app-icon.svg', 'utf8'));
  await page.getByRole('button', { name: 'Copy jade, #4fc098' }).click();
  expect(await clipboard(page)).toBe('#4fc098');
});

test('the same files can be saved, under their own names', async ({ page }) => {
  await open(page, 'quick-start');
  for (const [name, file] of [['tokens.css', 'dist/tokens.css'], ['tokens.json', 'dist/tokens.json'], ['motion.css', 'src/motion.css'], ['motion.js', 'src/motion.js'], ['AGENTS.md', 'dist/AGENTS.md']]) {
    const [saved] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: `Download ${name}` }).click()]);
    expect(saved.suggestedFilename()).toBe(name);
    expect(readFileSync(await saved.path(), 'utf8'), name).toBe(readFileSync(file, 'utf8'));
  }
});

test('the copied button works on an empty page', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'the clipboard cannot be read');
  await open(page, 'button');
  const part = page.locator('#button');
  await part.getByLabel('Outline').check();
  await part.getByLabel('Large').check();
  const take = async name => {
    await page.getByRole('button', { name }).first().click();
    return clipboard(page);
  };
  const [html, tokens, css] = [await take('Copy HTML, Button'), await take('Copy tokens.css'), await take('Copy button.css')];
  expect(html).toBe('<button class="av-button av-button--outline av-button--lg">Simpan</button>');

  const empty = await context.newPage();
  await empty.setContent(`<!doctype html><style>${tokens}${css}</style>${html}`);
  const button = empty.getByRole('button', { name: 'Simpan' });
  await expect(button).toHaveCSS('height', '48px');
  await expect(button).toHaveCSS('background-color', 'rgb(255, 255, 255)');
});

test('what every component gives away looks the same on an empty page', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  const pieces = await page.locator('.code:has([data-copy$=".css"])').evaluateAll(all =>
    all.map(el => ({ html: el.querySelector('code').textContent, css: el.querySelector('[data-copy$=".css"]').dataset.copy })),
  );
  expect(new Set(pieces.map(({ css }) => css)).size).toBe(readdirSync('src/components').length);

  const looks = where =>
    where.evaluateAll(all =>
      all.map(el => {
        const { backgroundColor, color, borderTopLeftRadius, borderTopWidth, fontSize, paddingLeft } = getComputedStyle(el);
        // Without words of its own, it just passes on the text of the page.
        const words = [...el.childNodes].some(node => node.nodeType === 3 && node.data.trim());
        return [el.className, backgroundColor, borderTopLeftRadius, borderTopWidth, paddingLeft, ...(words ? [color, fontSize] : [])].join(' ');
      }),
    );
  const empty = await context.newPage();
  await empty.emulateMedia({ reducedMotion: 'reduce' });
  for (const { html, css } of pieces) {
    expect(html).not.toContain('<svg …');
    await empty.setContent(`<!doctype html><html lang="id"><title>${css}</title><style>${readFileSync('dist/tokens.css', 'utf8')}${readFileSync(`src/components/${css}`, 'utf8')} body { color: var(--av-text) }</style><body>${html}</body></html>`);
    // A button inside another component needs its own CSS. Whoever copies that has it already.
    const copied = await looks(empty.locator(css === 'button.css' ? '.av-button' : 'body [class^=av-]:not(.av-button)'));
    expect(copied.length).toBeGreaterThan(0);
    const inDocs = await looks(page.locator('article[aria-label=Components] .view [class^=av-]'));
    expect(copied.filter(look => !inDocs.includes(look))).toEqual([]);
  }
});

test('each layer of the big button can be taken off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 'button');
  const layers = page.locator('.layers');
  const look = () => layers.locator('.av-button').evaluate(el => (({ backgroundImage, borderTopColor, boxShadow }) => ({ backgroundImage, borderTopColor, boxShadow }))(getComputedStyle(el)));
  const whole = await look();
  for (const [name, property] of [['Gradient', 'backgroundImage'], ['Highlight', 'boxShadow'], ['Border', 'borderTopColor'], ['Shadow', 'boxShadow']]) {
    await layers.getByLabel(name).uncheck();
    const without = await look();
    expect(Object.keys(whole).filter(key => whole[key] !== without[key])).toEqual([property]);
    await layers.getByLabel(name).check();
    expect(await look()).toEqual(whole);
  }
});

// axe skips text on a gradient, and the buttons have one.
test('a link that looks like a button keeps the colours of the button', async ({ page }) => {
  await open(page);
  const colour = selector => page.locator(selector).first().evaluate(el => getComputedStyle(el).color);
  expect(await colour('#end a.av-button')).toBe(await colour('.playground button.av-button'));
});

test('search finds a part by what people call it', async ({ page }) => {
  await open(page);
  await page.keyboard.press('Control+k');
  const search = page.getByRole('searchbox', { name: 'Find a section' });
  await expect(search).toBeFocused();
  const results = page.locator('.side ol a:visible');
  await search.fill('Sudut');
  await expect(results).toHaveText([/Radius/]);
  await search.press('Enter');
  await expect(page.getByRole('heading', { name: 'Radius' })).toBeInViewport();

  await search.fill('kulkas');
  await expect(results).toHaveCount(0);
  await expect(page.getByText('Nggak ada yang cocok.')).toBeVisible();
  await search.fill('');
  await expect(page.locator('.side .chapter:visible')).toHaveCount(7);
});

test('folding the menu keeps the reader in the same place', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, 'spacing');
  const heading = page.getByRole('heading', { name: 'Spacing', level: 3 });
  await expect(page.locator('.side [aria-current]')).toHaveText(/Spacing/);
  // It is still rising into place at first.
  await expect.poll(() => heading.evaluate(el => el.getAnimations().length)).toBe(0);
  const before = (await heading.boundingBox()).y;
  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  await expect(page.locator('#side')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeFocused();
  expect(Math.abs((await heading.boundingBox()).y - before)).toBeLessThan(4);

  await page.getByRole('button', { name: 'Expand sidebar' }).click();
  await expect(page.locator('#side')).toBeVisible();
});

test('the letters follow the pointer, and go back to the one that was picked', async ({ page }) => {
  await open(page, 'glyphs');
  const [big, grid] = [page.locator('.glyphs .view span'), page.locator('.letters')];
  await grid.getByLabel('Q', { exact: true }).check();
  await expect(big).toHaveText('Q');
  await grid.getByLabel('R', { exact: true }).hover();
  await expect(big).toHaveText('R');
  await page.mouse.move(5, 5);
  await expect(big).toHaveText('Q');
});

test('every rule in the guidelines has a reason, and shows both sides', async ({ page }) => {
  await open(page);
  const rules = page.locator('.rules li');
  expect(await rules.count()).toBeGreaterThan(8);
  for (const rule of await rules.all()) {
    expect((await rule.locator('p').textContent()).length).toBeGreaterThan(30);
    await expect(rule.locator('.examples > div > b')).toHaveText(['Do', "Don't"]);
  }
});

test('every component says when to use it, when not to, and why', async ({ page }) => {
  await open(page);
  const parts = page.locator('article[aria-label=Components] > .part');
  expect(await parts.count()).toBeGreaterThan(0);
  for (const part of await parts.all()) {
    await expect(part.locator('.guide dt')).toHaveText(['When to use', 'When not to use', 'Why']);
    for (const text of await part.locator('.guide dd').allTextContents()) expect(text.length).toBeGreaterThan(20);
  }
});
