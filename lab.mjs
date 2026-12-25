// One run on GitHub, to see in Safari's engine what cannot be seen from here.
import { execSync, spawn } from 'node:child_process';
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


const VIEWPORT = '<meta name="viewport" content="width=device-width, initial-scale=1">';

/** For every bar: how many of its 200 pixels are painted, from a picture. */
const painted = async (page, options = {}) => {
  const source = (await page.screenshot({ scale: 'css', ...options })).toString('base64');
  return page.evaluate(async text => {
    const image = new Image();
    image.src = `data:image/png;base64,${text}`;
    await image.decode();
    const context = new OffscreenCanvas(image.width, image.height).getContext('2d');
    context.drawImage(image, 0, 0);
    return [...document.querySelectorAll('.av-meter')].map(bar => {
      const { left, top } = bar.getBoundingClientRect();
      const { data } = context.getImageData(left, top + 6, 200, 1);
      let end = 0;
      // The empty track is the canvas colour, #f6faee.
      while (end < 200 && !(data[end * 4] === 246 && data[end * 4 + 1] === 250 && data[end * 4 + 2] === 238)) end++;
      return end;
    });
  }, source);
};

// 1. Does the bar travel, or does it freeze and jump? The way it is now next to simpler ways to say the same.
const WAYS = {
  now: '',
  'min-width and max-width': 'width: var(--_amount); min-width: var(--_size); max-width: 100%;',
  'clamp, only width moves': 'transition-property: width;',
  'max() alone': 'width: max(var(--_size), var(--_amount));',
};
const bars = html(
  Object.keys(WAYS).map((_, i) => `<div class="av-meter way${i}" role="meter" style="--av-meter: 20%; width: 200px; margin: 20px"></div>`).join(''),
  VIEWPORT,
).replace('</style>', `${Object.values(WAYS).map((rule, i) => `.way${i}::before { ${rule} }`).join(' ')}</style>`);
for (const wait of [0, 1500]) {
  await attempt(`moving, ${wait}ms after opening`, async () => {
    const page = await browser.newPage({ ...safari, viewport: { width: 300, height: 200 } });
    await page.setContent(bars);
    await page.waitForTimeout(wait);
    const seen = await page.evaluate(async () => {
      const all = [...document.querySelectorAll('.av-meter')];
      const read = () => all.map(el => Math.round(parseFloat(getComputedStyle(el, '::before').width)));
      const rows = [[0, ...read()]];
      const start = performance.now();
      all.forEach(el => el.style.setProperty('--av-meter', '80%'));
      let frames = 0;
      while (performance.now() - start < 800) {
        await new Promise(done => requestAnimationFrame(done));
        frames++;
        const now = Math.round(performance.now() - start);
        if (now - rows.at(-1)[0] >= 60) rows.push([now, ...read()]);
      }
      return { frames, rows };
    });
    say(`moving, ${wait}ms after opening: [ms, ${Object.keys(WAYS).join(' | ')}]`, seen);
    await page.close();
  });
}
await attempt('painted', async () => {
  const page = await browser.newPage({ ...safari, viewport: { width: 300, height: 200 } });
  await page.setContent(bars.replace('</style>', ':root { --av-dur-slow: 6000ms !important; }</style>'));
  await page.waitForTimeout(1000);
  await page.evaluate(() => document.querySelectorAll('.av-meter').forEach(el => el.style.setProperty('--av-meter', '80%')));
  const rows = [];
  const start = Date.now();
  for (let i = 0; i < 8; i++) {
    rows.push([Date.now() - start, ...(await painted(page))]);
    await page.waitForTimeout(300);
  }
  say('painted while a slow one is on its way: [ms, ways]', rows);
  await page.close();
});

// 2. Tapping, on a page that is not zoomed out.
const THINGS = {
  card: '<article class="av-card" style="width: 270px"><h2 class="av-card__title"><a class="av-card__link" href="#teh">Teh melati</a></h2><p>Seduh tiga menit, jangan lebih.</p></article>',
  link: '<a href="#teh" style="display: block; width: 270px; height: 100px">Teh melati</a>',
  button: '<button class="av-button" style="width: 270px; height: 100px">Teh melati</button>',
};
for (const [thing, body] of Object.entries(THINGS)) {
  for (const how of ['touchscreen.tap', 'locator.tap', 'mouse, then tap']) {
    await attempt(`${thing}: ${how}`, async () => {
      const context = await browser.newContext({ ...safari, hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } });
      const page = await context.newPage();
      await page.setContent(html(`<div style="padding: 60px">${body}</div>`, VIEWPORT));
      await page.evaluate(() => {
        window.log = [];
        for (const type of ['touchstart', 'touchend', 'touchcancel', 'mousedown', 'mouseup', 'click'])
          addEventListener(type, event => {
            if (type === 'click') event.preventDefault();
            window.log.push(`${type} ${event.target.className || event.target.tagName}`);
          }, true);
      });
      const thingOnPage = page.locator('.av-card, a, button').first();
      const { x, y, width, height } = await thingOnPage.boundingBox();
      const [left, top] = [x + width / 2, y + height / 2];
      if (how.startsWith('mouse')) await page.mouse.click(left, top);
      if (how === 'locator.tap') await page.locator('a, button').first().tap();
      else await page.touchscreen.tap(left, top);
      await page.waitForTimeout(400);
      const state = await page.evaluate(() => ({ innerWidth, hover: matchMedia('(hover: hover)').matches, log: window.log }));
      say(`${thing}: ${how}`, state);
      await context.close();
    });
  }
}

// 3. Bars and badges, large enough to judge.
await attempt('picture', async () => {
  const page = await browser.newPage({ ...safari, viewport: { width: 560, height: 230 } });
  const row = (amount, more = '') => `<div class="av-meter ${more}" role="meter" style="--av-meter: ${amount}"></div>`;
  const icon = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">';
  await page.setContent(html(`<div style="padding: 20px; display: grid; gap: 20px">
    <div><span class="av-badge">Draf</span> <span class="av-badge av-badge--highlight">${icon}<path d="m3.5 8.5 3 3 6-7"/></svg>Aktif</span> <span class="av-badge av-badge--danger">${icon}<path d="m4 4 8 8m0-8-8 8"/></svg>Gagal</span> <span class="av-badge av-badge--inverse">Baru</span> <span class="av-badge">3</span> <span class="av-badge av-badge--highlight">8</span> <span class="av-badge">11</span> <span class="av-badge">88</span></div>
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px 20px">${row('64%')}${row('92%', 'av-meter--danger')}${row('0.2%')}${row('0%')}${row('100%')}${row('140%', 'av-meter--danger')}</div>
    <div class="av-meter-group"><span class="av-meter__label">Penyimpanan</span><span class="av-meter__value">6,4 dari 10 GB</span>${row('64%')}</div></div>`));
  await page.evaluate(() => document.fonts.load("500 12px 'Mona Sans'"));
  picture('bars', await page.screenshot());
  await page.close();
});

// 4. My parts of the docs, the way they go online.
const server = spawn('npx', ['vite', 'preview', '--port', '4311', '--strictPort'], { stdio: 'ignore', detached: true });
await new Promise(done => setTimeout(done, 2500));
for (const [size, options] of [['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }], ['laptop', { viewport: { width: 1280, height: 800 } }]]) {
  await attempt(`docs on a ${size}`, async () => {
    const context = await browser.newContext({ ...safari, ...options, reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.on('pageerror', error => say('docs ERROR', error.message));
    await page.goto('http://localhost:4311/#badge');
    await page.evaluate(() => document.fonts.ready);
    for (const id of ['badge', 'card', 'meter']) {
      await page.evaluate(name => {
        for (const input of document.querySelectorAll(`#${name} .playground input`)) {
          if (input.name === 'icon' || input.name === 'button') input.checked = true;
          if (input.name === 'used') input.value = '9.2';
        }
        document.querySelector(`#${name} .playground input`).dispatchEvent(new Event('input', { bubbles: true }));
      }, id);
      await page.waitForTimeout(150);
      const stage = page.locator(`#${id} .playground`);
      say(`docs ${size} ${id}`, await stage.evaluate(el => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, box: [Math.round(el.getBoundingClientRect().width), Math.round(el.getBoundingClientRect().height)], text: el.querySelector('.view').innerText.replace(/\s+/g, ' ') })));
      picture(`${size}-${id}`, await stage.screenshot({ scale: 'css' }));
    }
    await context.close();
  });
}
try { process.kill(-server.pid); } catch { say('the server was gone already', true); }
await browser.close();
