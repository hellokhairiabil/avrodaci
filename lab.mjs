import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { inflateSync } from 'node:zlib';
import { webkit } from '@playwright/test';

const read = file => readFileSync(file, 'utf8');
const [tokens, button, tooltip, nav] = ['dist/tokens.css', 'src/components/button.css', 'lab-asli/tooltip.css', 'lab-asli/nav.css'].map(read);
const sleep = ms => new Promise(done => setTimeout(done, ms));
const limit = (promise, ms = 4000, what = '') => Promise.race([promise, sleep(ms).then(() => Promise.reject(new Error(`HANG ${what}`)))]);
const log = (tag, data) => console.log(`LAB ${tag} ${JSON.stringify(data)}`);
const swap = (text, ...pairs) => {
  for (const [from, to] of pairs) {
    if (!text.includes(from)) throw new Error(`nggak ketemu: ${from.slice(0, 60)}`);
    text = text.replace(from, () => to);
  }
  return text;
};
/** A browser of its own, thrown away afterwards, also when it hangs. */
async function own(options, work) {
  const browser = await webkit.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 360, height: 400 }, ...options });
    return await work(await context.newPage(), browser);
  } finally {
    await Promise.race([browser.close().catch(() => {}), sleep(1500)]);
    try { execSync('pkill -9 -f "[Ww]eb[Kk]it.*(MiniBrowser|WebProcess|NetworkProcess|WPE|pw_run)" || true', { stdio: 'ignore' }); } catch {}
  }
}
/** Rows of [r, g, b], for any filter PNG may use. */
function decode(png) {
  const data = []; let width, height, depth;
  for (let at = 8; at < png.length; at += 12 + png.readUInt32BE(at)) {
    const type = png.toString('latin1', at + 4, at + 8);
    if (type === 'IHDR') [width, height, depth] = [png.readUInt32BE(at + 8), png.readUInt32BE(at + 12), png[at + 17] === 6 ? 4 : 3];
    if (type === 'IDAT') data.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
  }
  const raw = inflateSync(Buffer.concat(data)), line = width * depth, rows = [];
  let up = Buffer.alloc(line);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (line + 1)], now = Buffer.from(raw.subarray(y * (line + 1) + 1, (y + 1) * (line + 1)));
    for (let i = 0; i < line; i++) {
      const [a, b, c] = [i >= depth ? now[i - depth] : 0, up[i], i >= depth ? up[i - depth] : 0];
      const p = a + b - c, [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
      now[i] = (now[i] + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filter]) & 255;
    }
    rows.push(Array.from({ length: width }, (_, x) => [...now.subarray(x * depth, x * depth + 3)].join(',')));
    up = now;
  }
  return rows;
}
const line = async (page, x, y, width, height) => {
  const rows = decode(await page.screenshot({ clip: { x: Math.floor(x), y: Math.floor(y), width, height } }));
  return (height === 1 ? rows[0] : rows.map(([first]) => first)).join(' ');
};
const picture = async (page, name, clip) => {
  const text = (await page.screenshot({ clip })).toString('base64');
  console.log(`PIC ${name} START`);
  for (let i = 0; i < text.length; i += 3900) console.log(`PIC ${name} ${text.slice(i, i + 3900)}`);
  console.log(`PIC ${name} END`);
};
const freeze = (page, time) => page.evaluate(ms => document.getAnimations().map(a => { a.pause(); a.currentTime = ms; return `${a.animationName ?? a.transitionProperty}${a.effect.pseudoElement ?? ''}`; }), time);

/* 1. What it knows */
await own({}, async (page, browser) => {
  await page.setContent('<!doctype html>');
  log('versi', { browser: browser.version(), ...(await page.evaluate(() => Object.fromEntries(['(anchor-scope: --x)', '(position-area: top)', '(position-try-fallbacks: flip-block)', '(top: clamp(anchor(--a top), anchor(center), anchor(--a bottom)))', '(top: calc(anchor(--a top, 100%) + 1px))', '(position-visibility: always)', '(position-try-order: most-height)', '(container-type: anchored)', '(interpolate-size: allow-keywords)', '(width: calc-size(auto, size))', 'selector(::details-content)', '(transition-behavior: allow-discrete)', '(overflow-clip-margin: 4px)', '(hanging-punctuation: first)', '(font: -apple-system-body)', '(-webkit-touch-callout: none)', '(margin-trim: inline)', '(text-wrap: balance)'].map(q => [q, CSS.supports(q)])))) });
});

/* 2. The tooltip, in versions */
const ARROW = tooltip.slice(tooltip.indexOf('    /* On the edge that faces the button'), tooltip.lastIndexOf('  }\n}'));
const PLACE = `      top: clamp(anchor(--av-tooltip top), anchor(center), anchor(--av-tooltip bottom));
      left: clamp(anchor(--av-tooltip left) + var(--av-space-3), anchor(center), anchor(--av-tooltip right) - var(--av-space-3));
      translate: -50% -50%;`;
const OPEN = `.av-tip:is(:hover, :has(:focus-visible)):not([data-av-closed])`;
const arrowWhenOpen = css => swap(css, [ARROW, `    ${OPEN}::after {\n${PLACE}\n    }\n`]);
const physical = css => swap(css,
  ['margin-block: calc(var(--av-space-2) + var(--_tip-shift)) calc(var(--_gap) - var(--_tip-shift));', 'margin-top: calc(var(--av-space-2) + var(--_tip-shift)); margin-bottom: calc(var(--_gap) - var(--_tip-shift));'],
  ['margin-block: calc(var(--_gap) - var(--_tip-shift)) calc(var(--av-space-2) + var(--_tip-shift));', 'margin-top: calc(var(--_gap) - var(--_tip-shift)); margin-bottom: calc(var(--av-space-2) + var(--_tip-shift));']);
const logical = css => physical(css).replaceAll('margin-top:', 'margin-block-start:').replaceAll('margin-bottom:', 'margin-block-end:');
const parent = css => swap(css, ['inherits: false;', 'inherits: true;'], ['      --_tip-shift: var(--av-space-1);\n', ''],
  ['  @keyframes av-tooltip {', `  ${OPEN} { animation: av-tip-shift var(--av-dur-base) var(--av-ease-out) backwards; }\n  @media (hover: hover) { .av-tip:hover:not(:has(:focus-visible)) { animation-delay: calc(var(--av-dur-base) * 2) } }\n  @keyframes av-tip-shift { from { --_tip-shift: var(--av-space-1) } }\n  @keyframes av-tooltip {`]);
const named = css => swap(physical(css), ['position-try-fallbacks: flip-block;', 'position-try-fallbacks: --av-tip-below;'],
  ['  @supports (anchor-scope: --av-tip) {', `  @position-try --av-tip-below { position-area: bottom; margin-top: calc(var(--_gap) - var(--_tip-shift)); margin-bottom: calc(var(--av-space-2) + var(--_tip-shift)) }\n  @supports (anchor-scope: --av-tip) {`]);
const unseen = css => swap(css, ['    display: none;\n    background', '    display: block;\n    visibility: hidden;\n    background'], ['      display: block;\n      opacity: 1;', '      visibility: visible;\n      opacity: 1;'], ['display var(--av-dur-fast) allow-discrete', 'visibility var(--av-dur-fast)']);
const noFade = css => swap(css, ['    transition: opacity var(--av-dur-fast) var(--av-ease-out), display var(--av-dur-fast) allow-discrete;\n', '']);
const VERSIONS = {
  asli: css => css,
  'panah: nggak ada': css => `${css} .av-tip::after { content: none !important }`,
  'panah: cuma ke tombol': css => css.replaceAll('anchor(--av-tooltip top)', 'anchor(top)').replaceAll('anchor(--av-tooltip bottom)', 'anchor(bottom)').replaceAll('anchor(--av-tooltip left)', 'anchor(left)').replaceAll('anchor(--av-tooltip right)', 'anchor(right)'),
  'panah: jangkar cuma waktu terbuka': arrowWhenOpen,
  'panah: ada cadangan': css => css.replaceAll('anchor(--av-tooltip top)', 'anchor(--av-tooltip top, 0px)').replaceAll('anchor(--av-tooltip bottom)', 'anchor(--av-tooltip bottom, 0px)').replaceAll('anchor(--av-tooltip left)', 'anchor(--av-tooltip left, 0px)').replaceAll('anchor(--av-tooltip right)', 'anchor(--av-tooltip right, 0px)'),
  'panah: tanpa clamp': css => swap(css, [PLACE, '      top: anchor(--av-tooltip bottom); left: anchor(center); translate: -50% -50%;']),
  'tanpa fallback': css => swap(css, ['      position-try-fallbacks: flip-block;\n', '']),
  'tanpa pudar': noFade,
  'pudar tanpa display': css => swap(css, [', display var(--av-dur-fast) allow-discrete', '']),
  'tanpa animasi': css => swap(css, ['      animation: av-tooltip var(--av-dur-base) var(--av-ease-out) backwards;\n', '']),
  'tanpa scope': css => swap(css, ['      anchor-scope: --av-tip, --av-tooltip;\n', '']),
  'tanpa :has': css => css.replaceAll(':has(:focus-visible)', ':focus-within').replace('.av-tip:where(:has(> .av-tooltip--bottom))::after', '.av-nggak::after'),
  'absolute': css => swap(css, ['      position: fixed;\n', '      position: absolute;\n']),
  'visibility': unseen,
  'margin fisik': physical,
  'margin logis': logical,
  'position-try sendiri': named,
  'geser di induk': css => parent(physical(css)),
  'gabung A: panah waktu terbuka, fisik, induk': css => arrowWhenOpen(parent(physical(css))),
  'gabung B: visibility, fisik, induk': css => unseen(parent(physical(css))),
  'gabung C: A tanpa pudar': css => noFade(arrowWhenOpen(parent(physical(css)))),
};
const tip = (look = '') => `<span class="av-tip"><button class="av-button">Arsipkan</button><span class="av-tooltip ${look}" role="tooltip">Bisa dibuka lagi kapan saja.</span></span>`;
const measure = page => page.evaluate(() => {
  const [b, t] = ['.av-button', '.av-tooltip'].map(s => document.querySelector(s).getBoundingClientRect());
  const a = getComputedStyle(document.querySelector('.av-tip'), '::after'), m = getComputedStyle(document.querySelector('.av-tooltip'));
  const above = t.y < b.y, r = n => Math.round(n * 10) / 10;
  return `${above ? 'atas' : 'bawah'} jarak ${r(above ? b.y - t.bottom : t.y - b.bottom)} margin ${m.marginTop}/${m.marginBottom} x ${r(t.x)} lebar ${r(t.width)} panah ${a.top},${a.left} tooltip ${r(t.y)}..${r(t.bottom)} tombol ${r(b.x)}..${r(b.right)}`;
});
for (const [name, change] of Object.entries(VERSIONS)) {
  const out = {}; let css;
  try { css = change(tooltip); } catch (error) { log(`tooltip ${name}`, error.message); continue; }
  const page = (place, look) => `<!doctype html><style>${tokens}${button}${css} body{margin:0}</style><div style="position:absolute;${place}">${tip(look)}</div><button style="position:absolute;top:0;right:0;width:9px">x</button>`;
  await own({}, async p => {
    for (const [key, place, look] of [['tengah', 'left:130px;top:180px'], ['mentok atas', 'left:130px;top:0'], ['mentok bawah', 'left:0;bottom:0', 'av-tooltip--bottom']]) {
      await limit(p.setContent(page(place, look)), 5000, 'isi');
      await limit(p.keyboard.press('Tab'), 4000, 'buka');
      out[`${key} awal`] = [(await limit(freeze(p, 0), 4000, 'jeda')).join(), await limit(measure(p), 4000, 'ukur')].join(' | ');
      await limit(freeze(p, 1000), 4000, 'jeda'); out[key] = await limit(measure(p), 4000, 'ukur');
    }
    for (const [how, open, close] of [['fokus', () => p.keyboard.press('Tab'), () => p.keyboard.press('Tab')], ['kursor', () => p.mouse.move(170, 200), () => p.mouse.move(5, 390)]]) {
      await limit(p.setContent(page('left:130px;top:180px')), 5000, 'isi');
      await limit(open(), 4000, `${how} buka`); await sleep(800);
      out[`${how} terbuka`] = await limit(p.locator('.av-tooltip').isVisible(), 4000, `${how} terbuka`);
      await limit(close(), 4000, `${how} tutup`);
      await limit(p.evaluate(() => 1), 4000, `${how} sesudah tutup`); await sleep(400);
      out[`${how} tertutup`] = !(await limit(p.locator('.av-tooltip').isVisible(), 4000, 'lihat'));
    }
  }).catch(error => (out.GAGAL = error.message.split('\n')[0].slice(0, 140)));
  log(`tooltip ${name}`, out);
}

/* 3. The bar of the menu */
const rows = `<nav class="av-nav" style="width:240px"><a href="#1">Beranda</a><a href="#2" aria-current="page">Pesanan</a><details class="av-nav__group" open><summary>Katalog</summary><a href="#3">Teh</a><a href="#4">Teko</a></details><a href="#5">Pelanggan</a></nav>`;
const SHARED = nav.slice(nav.indexOf('  @supports (anchor-scope: --av-nav-now) {'), nav.indexOf('  /* Without this a group still opens'));
const withoutHas = swap(nav, [SHARED, `  @supports (anchor-scope: --av-nav-now) {
    .av-nav { --_own-bar: hidden; anchor-scope: --av-nav-now; }
    .av-nav::before { top: calc(anchor(--av-nav-now top, 100%) + var(--av-space-2)); bottom: calc(anchor(--av-nav-now bottom, 100%) + var(--av-space-2)); left: anchor(--av-nav-now left, 0%); transition-property: top, bottom, left; transition-duration: var(--av-dur-base); transition-timing-function: var(--av-ease-out); content: ''; }
    .av-nav:has(summary:is(:hover, :focus)) { --_own-bar: visible; &::before { content: none; } }
  }
`]);
for (const [name, css] of Object.entries({ asli: nav, 'tanpa :has': withoutHas, 'tanpa :has sama sekali': withoutHas.replace('.av-nav:has(summary:is(:hover, :focus))', '.av-nggak').replace(":has([aria-current='page']) > summary", ' > .nggak') })) {
  for (const how of ['skrip', 'klik', 'buka grup lalu klik']) {
    const out = await own({}, async p => {
      await p.setContent(`<!doctype html><style>${tokens}${css} body{margin:40px}</style>${rows}`);
      await p.evaluate(() => {
        window.runs = [];
        document.addEventListener('transitionrun', e => runs.push(e.propertyName + e.pseudoElement));
        window.go = link => { document.querySelector('[aria-current]').removeAttribute('aria-current'); link.setAttribute('aria-current', 'page'); };
        document.addEventListener('click', e => { const link = e.target.closest('a'); if (link) { e.preventDefault(); go(link); } });
        window.log = []; let last = '';
        const look = () => { const s = getComputedStyle(document.querySelector('nav'), '::before'), now = `${s.content === 'none' ? '-' : `${parseFloat(s.top).toFixed(0)}+${parseFloat(s.height).toFixed(0)}`}`; if (now !== last) window.log.push(last = now); requestAnimationFrame(look); };
        look();
      });
      await sleep(200);
      const target = p.locator('a', { hasText: 'Teko' });
      if (how === 'skrip') await p.evaluate(() => go(document.querySelector('[href="#4"]')));
      else {
        if (how !== 'klik') { await p.locator('summary').click(); await sleep(300); await p.locator('summary').click(); await sleep(300); }
        await target.hover(); await sleep(100); await p.mouse.down(); await sleep(60); await p.mouse.up();
      }
      await sleep(500);
      return p.evaluate(() => ({ log: window.log.slice(0, 40).join(' '), runs: runs.join(' '), focus: document.activeElement.tagName }));
    }).catch(error => error.message.slice(0, 140));
    log(`nav ${name}, ${how}`, out);
  }
}

/* 4. What is really painted in a group */
const older = css => css.replace(/@supports[^{]+/g, '@supports (av: none) ');
for (const [name, css] of Object.entries({ baru: nav, lama: older(nav) })) await own({}, async p => {
  await p.setContent(`<!doctype html><style>${tokens}${css} body{margin:40px}</style>${rows.replace(' aria-current="page"', '').replace('href="#4"', 'href="#4" aria-current="page"')}`);
  await sleep(400);
  const about = async text => {
    const row = p.locator('.av-nav :is(a, summary)', { hasText: text }), box = await row.boundingBox();
    const rect = await row.evaluate(el => { const { x, y, width, height } = el.getBoundingClientRect(), s = getComputedStyle(el, '::before'), n = getComputedStyle(el.closest('nav'), '::before'); return { rect: [x, y, width, height], sendiri: [s.content, s.visibility, s.left, s.width, s.top, s.height], bersama: [n.content, n.left, n.width, n.top, n.height] }; });
    const cy = box.y + box.height / 2, cx = box.x + box.width / 2;
    return { box, ...rect, mendatar: await line(p, box.x - 7, cy, 16, 1), tegak: await line(p, box.x + 1, box.y - 4, 1, 44), atas: await line(p, cx, box.y - 7, 1, 12), bawah: await line(p, cx, box.y + box.height - 4, 1, 12), kanan: await line(p, box.x + box.width - 4, cy, 12, 1) };
  };
  log(`lukisan ${name}, Teko sekarang`, await about('Teko'));
  await picture(p, `menu-${name}`, { x: 30, y: 30, width: 270, height: 240 });
  for (let i = 0; i < 4; i++) await p.keyboard.press('Tab');
  log(`lukisan ${name}, fokus`, { fokus: await p.evaluate(() => document.activeElement.textContent), ...(await about('Teh')) });
  await picture(p, `fokus-${name}`, { x: 30, y: 30, width: 270, height: 240 });
}).catch(error => log(`lukisan ${name}`, error.message.slice(0, 200)));

/* 5. Why a tap never comes back */
const touch = `<!doctype html><meta name="viewport" content="width=device-width"><style>${tokens}${button} button:hover{outline:3px solid red}</style><body style="margin:60px"><button class="av-button">OK</button><p>teks</p><script>window.seen=[];for(const t of ['touchstart','touchend','pointerdown','pointerup','mousemove','mousedown','mouseup','click','focus'])document.addEventListener(t,e=>seen.push(t),true)</script>`;
const server = createServer((_, answer) => answer.writeHead(200, { 'content-type': 'text/html' }).end(touch)).listen(4999);
for (const isMobile of [true, false]) for (const from of ['isi', 'http']) for (const [how, press] of [
  ['locator.tap', p => p.locator('button').tap()],
  ['locator.tap force', p => p.locator('button').tap({ force: true })],
  ['touchscreen.tap', async p => { const { x, y } = await p.locator('button').boundingBox(); await p.touchscreen.tap(x + 10, y + 10); }],
]) await own({ hasTouch: true, isMobile, viewport: { width: 390, height: 800 } }, async p => {
  await (from === 'http' ? p.goto('http://localhost:4999/') : p.setContent(touch));
  const result = await limit(press(p), 5000, how).then(() => 'selesai', error => error.message.slice(0, 60));
  await sleep(300);
  const state = () => limit(p.evaluate(() => ({ seen: seen.join(' '), hover: document.querySelector('button').matches(':hover'), fokus: document.activeElement.tagName, media: matchMedia('(hover: hover)').matches, kasar: matchMedia('(pointer: coarse)').matches })), 3000, 'keadaan');
  const first = await state(); await limit(p.touchscreen.tap(200, 400), 3000, 'ketuk lain').catch(() => {}); await sleep(200);
  log(`ketuk ${how}, mobile ${isMobile}, ${from}`, { result, first, lalu: (await state()).hover });
}).catch(error => log(`ketuk ${how}, mobile ${isMobile}, ${from}`, error.message.slice(0, 120)));
server.close();
process.exit(0);
