// One run on GitHub, to see in Safari's engine what cannot be seen from here.
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { chromium, devices, webkit } from '@playwright/test';

const local = process.env.LAB_LOCAL && { executablePath: execSync(process.env.LAB_LOCAL).toString().trim() };
const browser = await (local ? chromium.launch(local) : webkit.launch());
const css = ['dist/tokens.css', ...['button', 'badge', 'card', 'meter'].map(name => `src/components/${name}.css`)].map(file => readFileSync(file, 'utf8')).join('\n');
const font = `@font-face { font-family: 'Mona Sans'; font-weight: 200 900; src: url(data:font/woff2;base64,${readFileSync('fonts/mona-sans.woff2', 'base64')}) }`;
const html = (body, head = '') => `<!doctype html><html lang="id"><head>${head}</head><style>${font}${css} body { margin: 0 }</style><body>${body}</body></html>`;
const say = (name, value) => console.log(`LAB ${name} ${JSON.stringify(value)}`);
const picture = (name, png) => {
  const text = png.toString('base64');
  console.log(`PNG-START ${name}`);
  for (let i = 0; i < text.length; i += 4000) console.log(`PNG ${text.slice(i, i + 4000)}`);
  console.log(`PNG-END ${name}`);
};
const attempt = async (name, run) => {
  try {
    await run();
  } catch (error) {
    say(`${name} ERROR`, String(error).slice(0, 300));
  }
};
const safari = devices['Desktop Safari'];
say('version', browser.version());

// 1. Meter: what the engine makes of the two suspects.
await attempt('meter', async () => {
  const page = await browser.newPage({ ...safari, viewport: { width: 700, height: 500 } });
  const meter = (amount, more = '') => `<div class="av-meter ${more}" role="meter" style="--av-meter: ${amount}; width: 200px"></div>`;
  for (const amount of ['64%', '100%', '140%', '0.2%', '0.005%', '0%', '-20%']) {
    await page.setContent(html(meter(amount)));
    say(`meter ${amount}`, await page.evaluate(() => {
      const { opacity, width, height, display, backgroundColor, borderTopColor, borderTopWidth } = getComputedStyle(document.querySelector('.av-meter'), '::before');
      return { dpr: devicePixelRatio, opacity, width, height, display, backgroundColor, borderTopColor, borderTopWidth };
    }));
  }
  // Halfway there: does the width really travel?
  await page.setContent(html(meter('20%')));
  say('meter on its way from 40px to 160px', await page.evaluate(async () => {
    const el = document.querySelector('.av-meter');
    const read = () => [getComputedStyle(el, '::before').width, getComputedStyle(el, '::before').opacity];
    const seen = [read()];
    el.style.setProperty('--av-meter', '80%');
    for (let i = 0; i < 8; i++) {
      await new Promise(done => setTimeout(done, 90));
      seen.push(read());
    }
    el.style.setProperty('--av-meter', '0%');
    for (let i = 0; i < 8; i++) {
      await new Promise(done => setTimeout(done, 90));
      seen.push(read());
    }
    return seen;
  }));
  await page.emulateMedia({ forcedColors: 'active' });
  say('high contrast mode is on', await page.evaluate(() => matchMedia('(forced-colors: active)').matches));
  await page.close();
});

// 2. Everything in one picture: one card under the mouse, one with the focus.
await attempt('picture', async () => {
  const page = await browser.newPage({ ...safari, viewport: { width: 720, height: 420 } });
  const image = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#4fc098"/></svg>')}`;
  const card = media => `<article class="av-card" style="width: 200px">${media}<h2 class="av-card__title"><a class="av-card__link" href="#x">Teh melati</a></h2><p>Seduh tiga menit.</p></article>`;
  const row = (amount, more = '') => `<div class="av-meter ${more}" role="meter" style="--av-meter: ${amount}"></div>`;
  await page.setContent(html(`<div style="padding: 20px; background: var(--av-canvas); display: grid; gap: 20px">
    <div style="display: flex; gap: 20px">
      ${card('<svg class="av-card__media" viewBox="0 0 320 180"><rect width="320" height="180" fill="#e3f4a0"/></svg>')}
      ${card(`<img class="av-card__media" src="${image}" alt="">`)}
      ${card('<div class="av-card__media"><div style="height: 300px; background: #b3261e"></div></div>')}
    </div>
    <div><span class="av-badge">Draf</span> <span class="av-badge av-badge--highlight">3</span> <span class="av-badge av-badge--danger"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m4 4 8 8m0-8-8 8"/></svg>Gagal</span> <span class="av-badge av-badge--inverse">118</span></div>
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px 20px">${row('64%')}${row('92%', 'av-meter--danger')}${row('0.2%')}${row('0%')}${row('100%')}${row('140%', 'av-meter--danger')}</div></div>`));
  await page.evaluate(() => document.fonts.load("500 12px 'Mona Sans'"));
  await page.locator('.av-card__link').nth(1).focus();
  await page.keyboard.press(local ? 'Tab' : 'Alt+Tab');
  const { x, y } = await page.locator('.av-card').first().boundingBox();
  await page.mouse.move(x + 100, y + 150);
  await page.waitForTimeout(400);
  say('focus', await page.evaluate(() => [...document.querySelectorAll('.av-card')].map(el => [getComputedStyle(el).outlineStyle, getComputedStyle(el).translate, getComputedStyle(el.querySelector('a')).outlineStyle])));
  picture('all', await page.screenshot());
  await page.close();
});

// 3. Card on a touch screen: which press gets lost, and is it the card?
const THINGS = {
  card: '<article class="av-card" style="width: 300px"><h2 class="av-card__title"><a class="av-card__link" href="#teh">Teh melati</a></h2><p>Seduh tiga menit, jangan lebih.</p></article>',
  link: '<a href="#teh" style="display: block; width: 300px; height: 100px">Teh melati</a>',
  button: '<button class="av-button" style="width: 300px; height: 100px">Teh melati</button>',
};
const mouse = async (page, x, y) => {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.evaluate(() => document.body.offsetWidth);
  await page.mouse.up();
};
const tap = (page, x, y) => page.touchscreen.tap(x, y);
const rest = page => page.waitForTimeout(900);
const ORDERS = { mouse: [mouse], tap: [tap], 'mouse, tap': [mouse, tap], 'mouse, rest, tap': [mouse, rest, tap], 'tap, tap': [tap, tap], 'tap, rest, tap': [tap, rest, tap], 'tap, mouse': [tap, mouse], 'mouse, mouse': [mouse, mouse] };
for (const [thing, body] of Object.entries(THINGS)) {
  for (const [order, steps] of Object.entries(ORDERS)) {
    if (thing !== 'card' && !['mouse, tap', 'tap, tap', 'tap'].includes(order)) continue;
    await attempt(`${thing}: ${order}`, async () => {
      const context = await browser.newContext({ ...safari, hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } });
      const page = await context.newPage();
      await page.setContent(html(`<div style="padding: 60px">${body}</div>`));
      await page.evaluate(() => {
        window.log = [];
        for (const type of ['touchstart', 'touchend', 'touchcancel', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'dragstart'])
          addEventListener(type, event => {
            if (type === 'click') event.preventDefault();
            window.log.push([type, event.target.className || event.target.tagName, Math.round(event.clientX ?? event.changedTouches?.[0].clientX), Math.round(event.clientY ?? event.changedTouches?.[0].clientY), event.detail].join(' '));
          }, true);
      });
      const { x, y, width, height } = await page.locator('.av-card, a, button').first().boundingBox();
      for (const step of steps) await step(page, x + width / 2, y + height / 2);
      await page.waitForTimeout(400);
      say(`${thing}: ${order}`, { at: [x + width / 2, y + height / 2].map(Math.round), innerWidth: await page.evaluate(() => innerWidth), log: await page.evaluate(() => window.log) });
      await context.close();
    });
  }
}
await browser.close();
