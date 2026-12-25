import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const css = ['dist/tokens.css', 'src/components/input.css'].map(file => readFileSync(file, 'utf8')).join('\n');

// Without the viewport line, a phone lays the page out for a screen of 980px, and WebKit then taps next to everything.
const show = (page, body, theme = 'matcha') =>
  page.setContent(`<!doctype html><html lang="id" data-av-theme="${theme}"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style><body style="padding: 60px; background: var(--av-canvas)">${body}</body></html>`);
const style = (locator, property, pseudo) => locator.evaluate((el, [p, ps]) => getComputedStyle(el, ps)[p], [property, pseudo]);
const token = (page, name) =>
  page.evaluate(n => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.color = `var(--av-${n})`;
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  }, name);

/** What people really see of an element: its size, and the colour at any point. Safari takes its pictures at twice the size. */
const picture = async (page, locator) => {
  const png = (await locator.screenshot()).toString('base64');
  const scale = await page.evaluate(() => devicePixelRatio);
  const { width, height, data } = await page.evaluate(async source => {
    const image = new Image();
    image.src = `data:image/png;base64,${source}`;
    await image.decode();
    const { width: w, height: h } = image;
    const context = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d');
    context.drawImage(image, 0, 0);
    return { width: w, height: h, data: [...context.getImageData(0, 0, w, h).data] };
  }, png);
  const at = (x, y) => {
    const first = (Math.floor(y * scale) * width + Math.floor(x * scale)) * 4;
    return `rgb(${data.slice(first, first + 3).join(', ')})`;
  };
  return { width: width / scale, height: height / scale, at };
};
const painted = async (page, locator, [x, y]) => (await picture(page, locator)).at(x, y);
const brightness = colour => colour.match(/\d+/g).slice(0, 3).reduce((sum, part) => sum + Number(part), 0);
/** Where the text may start and has to stop, inside the edges and the padding. */
const room = locator =>
  locator.evaluate(el => {
    const [box, s] = [el.getBoundingClientRect(), getComputedStyle(el)];
    return { left: box.left + parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft), right: box.right - parseFloat(s.borderRightWidth) - parseFloat(s.paddingRight) };
  });

const field = (attributes = '', note = 'Dipakai buat masuk.', label = 'Email') =>
  `<div class="av-field"><label for="email">${label}</label><input class="av-input" id="email" type="email" aria-describedby="email-note" ${attributes} /><p class="av-field__note" id="email-note">${note}</p></div>`;
const area = (attributes = '') => `<textarea class="av-input" aria-label="Catatan" ${attributes}></textarea>`;
const search = (attributes = 'placeholder="Cari teh"', hint = '/') =>
  `<label class="av-search"><svg viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.5" /></svg><input class="av-input" type="search" aria-label="Cari" ${attributes} />${hint && `<kbd>${hint}</kbd>`}</label>`;
const narrow = html => `<div style="width: 300px">${html}</div>`;

const KINDS = { input: field(), textarea: area(), search: search() };

for (const [kind, html] of Object.entries({ input: field(), search: search() })) {
  test(`${kind} fills its place, 40px tall, with the edge and the background of its theme`, async ({ page }) => {
    await show(page, narrow(html));
    const input = page.locator('.av-input');
    const { width, height } = await input.boundingBox();
    expect([width, height]).toEqual([300, 40]);
    expect(await style(input, 'backgroundColor')).toBe(await token(page, 'surface'));
    expect(await style(input, 'borderTopColor')).toBe(await token(page, 'border-control'));
    expect(await style(input, 'borderTopLeftRadius')).toBe('8px');
  });
}

test('its text stands on the same line as the label of a button next to it', async ({ page }) => {
  await show(page, '<input class="av-input" value="HHH" style="width: 120px" /><button class="av-button av-button--outline">HHH</button>');
  // With the real font. The difference is one pixel, and another font may round it away.
  const font = readFileSync('fonts/mona-sans.woff2').toString('base64');
  await page.addStyleTag({ content: `${readFileSync('src/components/button.css', 'utf8')} @font-face { font-family: 'Mona Sans'; src: url(data:font/woff2;base64,${font}); font-weight: 200 900 }` });
  await page.evaluate(() => document.fonts.load("14px 'Mona Sans'"));
  const lowest = async locator => {
    const { width, height, at } = await picture(page, locator);
    for (let y = height - 5; y > 0; y--) for (let x = 5; x < width - 5; x++) if (brightness(at(x, y)) < 300) return y;
  };
  const [input, button] = [await lowest(page.locator('input')), await lowest(page.locator('button'))];
  expect(input).toBeGreaterThan(20);
  expect(input).toBe(button);
});

for (const theme of ['matcha', 'tactile']) {
  test(`the edge gets darker on hover, theme ${theme}`, async ({ page }) => {
    await show(page, field(), theme);
    const input = page.getByLabel('Email');
    const before = brightness(await style(input, 'borderTopColor'));
    await input.hover();
    await expect.poll(async () => brightness(await style(input, 'borderTopColor'))).toBeLessThan(before - 60);
  });
}

test('the ring shows for the mouse as well, because that is where the typing goes', async ({ page }) => {
  await show(page, field() + search());
  for (const input of await page.locator('.av-input').all()) {
    expect(await style(input, 'outlineStyle')).toBe('none');
    await input.click();
    expect(await style(input, 'outlineStyle')).toBe('solid');
    expect(await style(input, 'outlineColor')).toBe(await token(page, 'focus-ring'));
    expect([await style(input, 'outlineWidth'), await style(input, 'outlineOffset')]).toEqual(['2px', '2px']);
  }
});

test('a wrong field shows it in three ways, and nothing moves', async ({ page }) => {
  await show(page, narrow(field('value="sari@kedaiteh"')) + '<p id="below">Di bawahnya</p>');
  const [input, note, below] = [page.getByLabel('Email'), page.locator('.av-field__note'), page.locator('#below')];
  const places = async () => {
    const box = await input.boundingBox();
    // Without the round corners, because a thicker edge may show there.
    const inside = { x: box.x + 8, y: box.y + 8, width: box.width - 16, height: box.height - 16 };
    return { box, below: await below.boundingBox(), text: (await page.screenshot({ clip: inside })).toString('base64') };
  };
  const before = await places();
  expect(await style(note, 'color')).toBe(await token(page, 'text-muted'));
  expect(await style(note, 'content', '::before')).toBe('none');

  await input.evaluate(el => el.setAttribute('aria-invalid', 'true'));
  await expect.poll(() => style(input, 'borderTopColor')).toBe(await token(page, 'danger'));
  expect(await style(input, 'borderTopWidth')).toBe('2px');
  expect(await places()).toEqual(before);

  expect(await style(note, 'color')).toBe(await token(page, 'danger'));
  expect(parseFloat(await style(note, 'width', '::before'))).toBeGreaterThan(8);
  // The icon is only for the eyes.
  await expect(input).toHaveAccessibleDescription('Dipakai buat masuk.');
});

test('a wrong textarea keeps its size too', async ({ page }) => {
  await show(page, area('rows="4"'));
  const input = page.getByLabel('Catatan');
  const before = await input.boundingBox();
  await input.evaluate(el => el.setAttribute('aria-invalid', 'true'));
  expect(await style(input, 'borderTopWidth')).toBe('2px');
  expect(await input.boundingBox()).toEqual(before);
});

test('read-only and disabled look different from each other, and hover leaves both alone', async ({ page }) => {
  await show(page, `<input class="av-input" value="a" /><input class="av-input" value="b" readonly /><input class="av-input" value="c" disabled />`);
  const [normal, readonly, disabled] = await page.locator('.av-input').all();
  const look = async input => [await style(input, 'backgroundColor'), await style(input, 'borderTopColor'), await style(input, 'borderTopStyle'), await style(input, 'color')].join(' ');
  const [a, b, c] = [await look(normal), await look(readonly), await look(disabled)];
  expect(new Set([a, b, c]).size).toBe(3);

  // Read-only is still there to read and to copy. Without colours, its line still says what it is.
  expect(await style(readonly, 'color')).toBe(await token(page, 'text'));
  expect(await style(readonly, 'borderTopStyle')).not.toBe(await style(normal, 'borderTopStyle'));
  expect(await style(disabled, 'backgroundColor')).toBe(await token(page, 'disabled-bg'));
  expect(await style(disabled, 'color')).toBe(await token(page, 'disabled-text'));

  for (const [input, before] of [[readonly, b], [disabled, c]]) {
    await input.hover({ force: true });
    await page.waitForTimeout(150);
    expect(await look(input)).toBe(before);
  }
  await readonly.focus();
  expect(await style(readonly, 'outlineStyle')).toBe('solid');
});

test('the placeholder is readable, also in a disabled field', async ({ page }) => {
  await show(page, `<input class="av-input" placeholder="Nama" /><input class="av-input" placeholder="Nama" disabled />${search('disabled')}`);
  const [input, disabled] = await page.locator('.av-input').all();
  expect(await style(input, 'color', '::placeholder')).toBe(await token(page, 'text-muted'));
  expect(await style(input, 'opacity', '::placeholder')).toBe('1');
  expect(await style(disabled, 'color', '::placeholder')).toBe(await token(page, 'disabled-text'));
  // Two themes happen to use one colour for both. A third one might not.
  await page.addStyleTag({ content: ':root { --av-disabled-text: rgb(1, 2, 3) }' });
  expect(await style(disabled, 'color', '::placeholder')).toBe('rgb(1, 2, 3)');
  expect(await style(page.locator('svg'), 'color')).toBe('rgb(1, 2, 3)');
});

test('Chrome cannot turn a field that it filled in blue', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chrome can be told to treat a field as filled in by the browser.');
  await show(page, field('value="sari@kedaiteh.example"'));
  const input = page.getByLabel('Email');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument');
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#email' });
  await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['autofill'] });

  // Its own blue is really there now, with an !important that no stylesheet can win from. It can only be covered.
  expect(await style(input, 'backgroundColor')).toBe('rgb(232, 240, 254)');
  const { width, height } = await input.boundingBox();
  for (const point of [[4, 20], [width - 5, 4], [width / 2, height - 5]]) expect(await painted(page, input, point)).toBe(await token(page, 'surface'));
  expect(await style(input, 'webkitTextFillColor')).toBe(await token(page, 'text'));
});

test('a textarea has the letters of an input, and only stretches downwards', async ({ page }) => {
  await show(page, narrow(`${field()}${area('rows="1"')}${area('rows="5"')}`));
  const [input, short, long] = await page.locator('.av-input').all();
  for (const property of ['fontFamily', 'fontSize', 'fontWeight', 'paddingLeft']) expect(await style(short, property)).toBe(await style(input, property));
  expect((await short.boundingBox()).height).toBe(40);
  expect((await long.boundingBox()).height).toBeGreaterThan(110);
  expect((await long.boundingBox()).width).toBe(300);
  expect(await style(long, 'resize')).toBe('vertical');
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } });

  for (const [kind, html] of Object.entries(KINDS)) {
    test(`${kind} is 44px or more, and its text is never small enough to make an iPhone zoom in`, async ({ page }) => {
      await show(page, html);
      const input = page.locator('.av-input');
      for (const root of ['100%', '62.5%']) {
        await page.evaluate(size => (document.documentElement.style.fontSize = size), root);
        const { height } = await input.boundingBox();
        expect(height).toBeGreaterThanOrEqual(44);
        // What is in it may not blow it up either. Safari did that with the clear button of a search.
        if (kind !== 'textarea') expect(height).toBeLessThanOrEqual(46);
        expect(parseFloat(await style(input, 'fontSize'))).toBeGreaterThanOrEqual(16);
      }
    });
  }

  test('the hover edge does not stay behind after a tap', async ({ page }) => {
    await show(page, field());
    await page.getByLabel('Email').tap();
    await page.waitForTimeout(150);
    expect(await style(page.getByLabel('Email'), 'borderTopColor')).toBe(await token(page, 'border-control'));
  });

  test('the clear button can be tapped across 44px', async ({ page }) => {
    await show(page, search());
    const input = page.getByRole('searchbox');
    const { x, y, width, height } = await input.boundingBox();
    const middle = [x + width - 23, y + height / 2];
    for (const [dx, dy] of [[0, 0], [-21, 0], [21, 0], [0, -21], [0, 21]]) {
      await input.fill('melati');
      await page.touchscreen.tap(middle[0] + dx, middle[1] + dy);
      await expect(input).toHaveValue('');
    }
    // A little to the left of it people want to put the cursor in the text.
    await input.fill('melati');
    await page.touchscreen.tap(middle[0] - 30, middle[1]);
    await expect(input).toHaveValue('melati');

    // A thicker edge leaves less room for the button, and Safari would make the field taller instead.
    await input.evaluate(el => el.setAttribute('aria-invalid', 'true'));
    expect((await input.boundingBox()).height).toBe(height);
  });

  test('there is no hint about a key that a phone does not have', async ({ page }) => {
    await show(page, search());
    await expect(page.locator('kbd')).toBeHidden();
  });
});

test('the search icon lies inside, left of the text, and pressing it is pressing the field', async ({ page }) => {
  await show(page, narrow(search()));
  const [input, icon] = [page.getByRole('searchbox', { name: 'Cari', exact: true }), page.locator('svg')];
  const [box, drawn] = [await input.boundingBox(), await icon.boundingBox()];
  expect(drawn.x - box.x).toBeGreaterThan(8);
  expect((await room(input)).left - (drawn.x + drawn.width)).toBeGreaterThanOrEqual(6);
  expect(Math.abs(drawn.y + drawn.height / 2 - (box.y + box.height / 2))).toBeLessThanOrEqual(0.5);
  // Only pressed, not let go of yet. Through the label alone it would have to wait for that.
  await page.mouse.move(drawn.x + 8, drawn.y + 8);
  await page.mouse.down();
  await expect(input).toBeFocused();
});

for (const attributes of ['placeholder="Cari teh"', '']) {
  test(`the key hint leaves while people type, and its room goes to the text (${attributes || 'no placeholder'})`, async ({ page }) => {
    await show(page, narrow(search(attributes)));
    const [input, hint] = [page.getByRole('searchbox'), page.locator('kbd')];
    await expect(hint).toBeVisible();
    const before = await room(input);
    await input.pressSequentially('mela');
    await expect(hint).toBeHidden();
    const typing = await room(input);
    expect(typing.right).toBeGreaterThan(before.right);
    expect(typing.left).toBe(before.left);

    await input.fill('');
    await input.blur();
    await expect(hint).toBeVisible();
  });
}

test('a hint stays away from a search that is filled in or disabled', async ({ page }) => {
  await show(page, search('placeholder="Cari teh" value="melati"') + search('placeholder="Cari teh" disabled'));
  for (const hint of await page.locator('kbd').all()) await expect(hint).toBeHidden();
});

for (const hint of ['/', 'Ctrl K']) {
  test(`a long placeholder stops before the hint ${hint}`, async ({ page }) => {
    await show(page, narrow(search('placeholder="Cari di semua pesanan bulan ini dan bulan lalu"', hint)));
    const key = await page.locator('kbd').boundingBox();
    expect((await room(page.getByRole('searchbox'))).right).toBeLessThanOrEqual(key.x);
  });
}

test('the clear button is ours, shows as soon as there is text, and empties the field', async ({ page }) => {
  await show(page, narrow(search('value="melati"', '')));
  const input = page.getByRole('searchbox');
  const { x, y, width, height } = await input.boundingBox();
  const cross = [width - 20, height / 2];
  // Neither hovered nor focused: here the browser would still hide its own.
  expect(await painted(page, input, cross)).toBe(await token(page, 'text-muted'));
  await page.mouse.move(x + cross[0], y + cross[1]);
  expect(await painted(page, input, cross)).toBe(await token(page, 'text'));

  // Pressed, it sinks by a pixel, like every button. Safari paints no shadow on it, so a shadow would be the wrong thing to look for.
  const top = [cross[0], cross[1] - 12];
  expect(await painted(page, input, top)).toBe(await token(page, 'surface-hover'));
  await input.evaluate(el => el.addEventListener('input', () => (el.dataset.heard = el.value || 'empty')));
  await page.mouse.down();
  expect(await painted(page, input, top)).toBe(await token(page, 'surface'));
  await page.mouse.up();
  await expect(input).toHaveValue('');
  await expect(input).toHaveAttribute('data-heard', 'empty');
  await expect(input).toBeFocused();
  expect(await painted(page, input, cross)).toBe(await token(page, 'surface'));
});

test('a search that cannot be changed has no clear button', async ({ page }) => {
  for (const [state, background] of [['disabled', 'disabled-bg'], ['readonly', 'canvas']]) {
    await show(page, narrow(search(`value="melati" ${state}`, '')));
    const input = page.getByRole('searchbox');
    const { width, height } = await input.boundingBox();
    expect(await painted(page, input, [width - 20, height / 2])).toBe(await token(page, background));
  }
});

test('in high contrast mode there is still something to press', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await show(page, narrow(`${search('value="melati"', '')}${field('aria-invalid="true"')}`));
  const input = page.getByRole('searchbox');
  await input.focus();
  const { x, y, width, height } = await input.boundingBox();
  const spot = { x: x + width - 32, y: y + 6, width: 28, height: height - 12 };
  const filled = (await page.screenshot({ clip: spot })).toString('base64');
  await input.fill('');
  expect((await page.screenshot({ clip: spot })).toString('base64')).not.toBe(filled);
  expect(await style(page.getByLabel('Email'), 'borderTopWidth')).toBe('2px');
});

test('at 320px with text at 200%, long words wrap and nothing sticks out', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await show(
    page,
    `${field('aria-invalid="true"', 'Contohnya sarikedaitehpojokpasar@kedaiteh.example.', 'Pemberitahuankeseluruhanpesanan')}
    <div class="av-field"><label for="cari">Cari</label>${search('id="cari" placeholder="Cari di semua pesanan"', 'Ctrl K')}</div>
    <div style="display: flex"><input class="av-input" /><button>Kirim</button></div>`,
  );
  await page.addStyleTag({ content: 'html { font-size: 32px } body { margin: 0; padding: 16px !important }' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  expect(await page.locator('.av-field > label, p').evaluateAll(all => all.filter(el => el.scrollWidth > el.clientWidth).map(el => el.textContent))).toEqual([]);
  expect((await page.locator('.av-field > label').first().boundingBox()).height).toBeGreaterThan(60);
});

test('nothing moves for people who turned animation off', async ({ page }) => {
  await show(page, field());
  const input = page.getByLabel('Email');
  expect(await style(input, 'transitionDuration')).toBe('0.12s');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await style(input, 'transitionDuration')).toBe('0s');
});

/** The section as it was last built. npm run test:browser builds it first. */
test.describe('in the docs', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('http://docs.example/**', route => route.fulfill({ path: `dist-docs${new URL(route.request().url()).pathname.replace(/\/$/, '/index.html')}` }));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('http://docs.example/#input');
  });

  test('typing in the example does not start it over', async ({ page }) => {
    const part = page.locator('#input');
    for (const input of [part.getByRole('textbox', { name: 'Email' }), part.getByRole('searchbox')]) {
      await input.click();
      await page.keyboard.type('halo');
      await expect(input).toBeFocused();
      await expect(input).toHaveValue('halo');
    }
  });

  test('the key in the hint works, but never while somebody is typing', async ({ page }) => {
    // High enough for both examples. The key is off for a search that is out of sight.
    await page.setViewportSize({ width: 1280, height: 1400 });
    const part = page.locator('#input');
    const [email, search] = [part.getByRole('textbox', { name: 'Email' }), part.getByRole('searchbox')];
    await email.scrollIntoViewIfNeeded();
    await expect(search).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('/');
    await expect(search).toBeFocused();
    await expect(search).toHaveValue('');

    await email.click();
    await page.keyboard.type('a/b');
    await expect(email).toHaveValue('a/b');
    await expect(search).toBeInViewport({ ratio: 1 });

    // Without the hint there is no key either.
    await part.getByLabel('Shortcut hint').uncheck();
    await page.keyboard.press('/');
    await expect(part.getByRole('searchbox')).not.toBeFocused();
  });

  test('every example is shown with the code that makes it, and that code works on an empty page', async ({ page, context }) => {
    const part = page.locator('#input');
    const empty = await context.newPage();
    const measure = async (locator, names) => ({ size: (await locator.boundingBox()).height, look: await Promise.all(names.map(name => style(locator, name))) });
    const looks = ['backgroundColor', 'borderTopColor', 'borderTopWidth', 'borderTopStyle', 'color', 'fontSize', 'paddingLeft'];
    const compare = async stage => {
      const [html, shown] = [await part.locator('.code code').nth(stage).textContent(), part.locator('.stage .av-input').nth(stage)];
      await show(empty, `<div style="width: ${(await shown.boundingBox()).width}px">${html}</div>`);
      expect(await measure(empty.locator('.av-input'), looks)).toEqual(await measure(shown, looks));
    };
    for (const kind of ['Input', 'Textarea']) {
      await part.getByRole('radio', { name: kind, exact: true }).check();
      for (const state of ['Default', 'Invalid', 'Read-only', 'Disabled']) {
        await part.getByRole('radio', { name: state }).check();
        await page.mouse.move(0, 0);
        await compare(0);
      }
    }
    await compare(1);
    await expect(empty.locator('kbd')).toBeVisible();
    expect((await empty.locator('svg').boundingBox()).width).toBe(16);
  });
});
