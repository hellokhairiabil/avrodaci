import { execSync, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { webkit } from '@playwright/test';

const read = file => readFileSync(file, 'utf8');
const [tokens, button, tooltip, nav] = ['dist/tokens.css', 'src/components/button.css', 'src/components/tooltip.css', 'src/components/nav.css'].map(read);
const sleep = ms => new Promise(done => setTimeout(done, ms));
const limit = (promise, ms = 4000, what = '') => Promise.race([promise, sleep(ms).then(() => Promise.reject(new Error(`HANG ${what}`)))]);
const log = (tag, data) => console.log(`LAB ${tag} ${JSON.stringify(data)}`);
const swap = (text, ...pairs) => {
  for (const [from, to] of pairs) {
    if (!text.includes(from)) throw new Error(`nggak ketemu: ${from.slice(0, 60)}`);
    text = text.replaceAll(from, to);
  }
  return text;
};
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
const picture = async (what, name, options) => {
  const text = (await what.screenshot(options)).toString('base64');
  console.log(`PIC ${name} START`);
  for (let i = 0; i < text.length; i += 3900) console.log(`PIC ${name} ${text.slice(i, i + 3900)}`);
  console.log(`PIC ${name} END`);
};

/* 1. Open and close it many times, in every way */
const ONLY = '--av-tooltip';
const TIPS = {
  'panah langsung hilang': css => css,
  'panah langsung hilang, jangkar cuma waktu terbuka': css => swap(css, ['    --_seen: 0;', '    --_seen: 0;\n    --_box: --av-tip;'], ['    --_seen: 1;', '    --_seen: 1;\n    --_box: --av-tooltip;'], ['anchor(--av-tooltip top)', 'anchor(var(--_box) top)'], ['anchor(--av-tooltip bottom)', 'anchor(var(--_box) bottom)'], ['anchor(--av-tooltip left)', 'anchor(var(--_box) left)'], ['anchor(--av-tooltip right)', 'anchor(var(--_box) right)']),
  'panah ikut pudar, tempatnya ditahan': css => css.replace('    content: \'\';\n  }\n\n  .av-tip:where', `    opacity: var(--_seen); transition: opacity var(--av-dur-fast), display var(--av-dur-fast) allow-discrete;\n    content: '';\n  }\n\n  .av-tip:where`),
};
const tip = (place, look = '') => `<div style="position:absolute;${place}"><span class="av-tip"><button class="av-button">Arsipkan</button><span class="av-tooltip ${look}" role="tooltip">Bisa dibuka lagi kapan saja.</span></span></div>`;
for (const [name, change] of Object.entries(TIPS)) for (const calm of [false, true]) {
  const out = { putaran: 0 };
  await own({ reducedMotion: calm ? 'reduce' : 'no-preference' }, async p => {
    const page = `<!doctype html><style>${tokens}${button}${change(tooltip)} body{margin:0;height:900px}</style>${tip('left:130px;top:180px')}${tip('left:0;top:2px')}${tip('right:0;top:330px', 'av-tooltip--bottom')}`;
    await limit(p.setContent(page), 5000, 'isi');
    const open = () => limit(p.evaluate(() => [...document.querySelectorAll('.av-tooltip')].map(el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ? 1 : 0).join('')), 4000, 'lihat');
    const spots = [[170, 200], [40, 20], [320, 350]];
    for (let i = 0; i < 12; i++) {
      const [x, y] = spots[i % 3];
      await limit(p.mouse.move(x, y), 4000, `kursor masuk ${i}`); await sleep([700, 90, 450][i % 3]);
      if (i === 4) out.terbuka = await open();
      if (i % 4 === 3) { await limit(p.mouse.move(x, 395), 4000, 'keluar'); await sleep(40); await limit(p.mouse.move(x, y), 4000, 'balik'); await sleep(300); }
      if (i % 4 === 2) { await limit(p.evaluate(top => scrollTo(0, top), 30), 4000, 'geser'); await sleep(60); await limit(p.evaluate(() => scrollTo(0, 0)), 4000, 'geser'); }
      await limit(p.mouse.move(200, 100), 4000, `kursor keluar ${i}`); await sleep([10, 200, 60][i % 3]);
      await limit(p.keyboard.press('Tab'), 4000, `tab ${i}`); await sleep([20, 300, 150][i % 3]);
      if (i % 5 === 4) { await limit(p.evaluate(() => document.activeElement.closest('.av-tip')?.setAttribute('data-av-closed', '')), 4000, 'tutup'); await sleep(50); await limit(p.evaluate(() => document.querySelectorAll('[data-av-closed]').forEach(el => el.removeAttribute('data-av-closed'))), 4000, 'buka'); }
      out.putaran = i + 1;
    }
    await limit(p.evaluate(() => document.activeElement.blur()), 4000, 'lepas'); await sleep(400);
    out.akhir = await open();
    // Where the arrow is in the frames after it closes, next to the tooltip that fades.
    await limit(p.mouse.move(170, 200), 4000, 'lagi'); await sleep(800);
    await limit(p.evaluate(() => { window.f = []; const look = () => { const t = document.querySelector('.av-tooltip'), r = t.getBoundingClientRect(), a = getComputedStyle(t.parentElement, '::after'), s = getComputedStyle(t); f.push(`${s.display[0]}${(+s.opacity).toFixed(2)}@${r.bottom.toFixed(0)}/${a.display[0]}${a.top}`); if (f.length < 14) requestAnimationFrame(look); }; look(); }), 4000);
    await limit(p.mouse.move(200, 60), 4000, 'pergi'); await sleep(500);
    out.menutup = await limit(p.evaluate(() => f.join(' ')), 4000, 'baca');
  }).catch(error => (out.GAGAL = error.message.split('\n')[0].slice(0, 140)));
  log(`tooltip ${name}${calm ? ', tanpa animasi' : ''}`, out);
}

/* 2. What keeps the bar from sliding */
const rows = `<nav class="av-nav" style="width:240px"><a href="#1">Beranda</a><a href="#2" aria-current="page">Pesanan</a><details class="av-nav__group" open><summary>Katalog</summary><a href="#3">Teh</a><a href="#4">Teko</a></details><a href="#5">Pelanggan</a></nav>`;
const flat = rows.replace(/<\/?details[^>]*>|<summary>.*?<\/summary>/g, '');
const noFallback = css => swap(css, [', 100%)', ')'], [', 0%)', ')']);
const own_ = css => swap(noFallback(css), ['anchor(--av-nav-now top)', 'anchor(top)'], ['anchor(--av-nav-now bottom)', 'anchor(bottom)'], ['anchor(--av-nav-now left)', 'anchor(left)'], ["      transition-property: top, bottom, left;", "      position-anchor: --av-nav-now;\n      transition-property: top, bottom, left;"]);
const noCalc = css => swap(css, ['calc(anchor(top) + var(--av-space-2))', 'anchor(top)'], ['calc(anchor(bottom) + var(--av-space-2))', 'anchor(bottom)']);
const after = css => css.replaceAll('.av-nav::before', '.av-nav::after').replace("&::before {\n        content: none;", "&::after {\n        content: none;");
const BARS = {
  sekarang: [nav], 'tanpa cadangan': [noFallback(nav)], 'jangkar bawaan': [own_(nav)], 'tanpa calc': [noCalc(own_(nav))], '::after': [after(noCalc(own_(nav)))],
  '::after, tanpa scope': [after(noCalc(own_(nav))).replace('      anchor-scope: --av-nav-now;\n', '')], '::after, calc': [after(own_(nav))], '::after, cadangan': [after(nav)],
  '::after, tanpa grup': [after(noCalc(own_(nav))), flat], '::before, tanpa grup': [noCalc(own_(nav)), flat],
  '::after, baris tanpa transisi': [`${after(noCalc(own_(nav)))} .av-nav a, .av-nav summary { transition: none !important }`],
  '::after, nama pindah lewat kelas': [`${after(noCalc(own_(nav)))} .av-nav a.now{anchor-name:--av-nav-now}`, rows.replace(' aria-current="page"', ''), true],
  'contoh dari laporan': [`nav{position:relative;display:block} nav a{display:block;height:36px} nav a.now{anchor-name:--a} nav::after{content:'';position:absolute;position-anchor:--a;top:anchor(top);left:0;width:3px;height:20px;background:red;transition:top 200ms}`, flat.replace(' aria-current="page"', ''), true],
};
for (const [name, [css, html = rows, byClass]] of Object.entries(BARS)) for (const how of ['skrip', 'klik']) {
  const out = await own({}, async p => {
    await p.setContent(`<!doctype html><style>${tokens}${css} body{margin:40px}</style>${html}`);
    await p.evaluate(cls => {
      window.runs = []; window.seen = []; let last = '';
      document.addEventListener('transitionrun', e => e.pseudoElement && e.target.matches('nav') && runs.push(e.propertyName));
      if (cls) document.querySelector('[href="#2"]').classList.add('now');
      window.go = link => { if (cls) { document.querySelector('.now').classList.remove('now'); link.classList.add('now'); } else { document.querySelector('[aria-current]').removeAttribute('aria-current'); link.setAttribute('aria-current', 'page'); } };
      document.addEventListener('click', e => { const link = e.target.closest('a'); if (link) { e.preventDefault(); go(link); } });
      const look = () => { const n = document.querySelector('nav'), s = ['::before', '::after'].map(x => getComputedStyle(n, x)).find(x => x.content !== 'none' && x.content !== 'normal'), now = s ? parseFloat(s.top).toFixed(0) : '-'; if (now !== last) seen.push(last = now); requestAnimationFrame(look); };
      look();
    }, !!byClass);
    await sleep(250);
    if (how === 'skrip') await p.evaluate(() => go(document.querySelector('[href="#4"]')));
    else { await p.locator('[href="#4"]').hover(); await sleep(100); await p.mouse.down(); await sleep(60); await p.mouse.up(); }
    await sleep(450);
    return p.evaluate(() => ({ seen: seen.slice(0, 16).join(' '), runs: runs.join(' ') }));
  }).catch(error => error.message.slice(0, 140));
  log(`garis ${name}, ${how}`, out);
}

/* 3. The docs themselves, the way a visitor meets them */
const server = spawn('npx', ['vite', 'preview', '--port', '4999', '--strictPort'], { stdio: 'ignore', detached: true });
await sleep(2500);
for (const [size, options] of [['hp', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }], ['laptop', { viewport: { width: 1280, height: 800 } }]]) await own(options, async p => {
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.goto('http://localhost:4999/#tooltip'); await sleep(1500);
  const part = p.locator('#tooltip');
  await picture(part.locator('.stage'), `docs-tooltip-${size}`, { scale: 'css' });
  const tooltipBox = part.locator('.av-tooltip'), visible = () => limit(tooltipBox.isVisible(), 4000, 'lihat');
  const out = { tertahan: await visible() };
  await limit(part.getByLabel('Tahan terbuka').uncheck(), 5000, 'lepas'); await sleep(400); out.dilepas = await visible();
  const press = part.locator('.view button');
  if (size === 'hp') await limit(press.tap(), 5000, 'ketuk'); else await limit(press.hover(), 5000, 'hover');
  await sleep(900); out.terbuka = await visible();
  if (size === 'hp') await limit(part.locator('h3').tap(), 5000, 'ketuk lain'); else { await limit(p.keyboard.press('Escape'), 4000, 'Escape'); await sleep(300); out.escape = await visible(); await limit(p.mouse.move(5, 5), 4000, 'pergi'); }
  await sleep(500); out.tertutup = !(await visible()); out.errors = errors;
  log(`docs tooltip ${size}`, out);
  await p.goto('http://localhost:4999/#nav'); await p.reload(); await sleep(1500);
  await p.locator('#nav summary').click(); await sleep(400); await p.locator('#nav summary').click(); await sleep(500);
  await p.locator('#nav .view a', { hasText: 'Cangkir' }).click(); await sleep(600);
  await p.keyboard.press('Shift+Tab'); await sleep(200);
  await picture(p.locator('#nav .stage'), `docs-nav-${size}`, { scale: 'css' });
}).catch(error => log(`docs ${size}`, error.message.slice(0, 200)));
try { process.kill(-server.pid); } catch {}
process.exit(0);
