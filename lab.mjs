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



const tip = (place, look = '', text = 'Bisa dibuka lagi kapan saja.') => `<div style="position:absolute;${place}"><span class="av-tip"><button class="av-button">Arsipkan</button><span class="av-tooltip ${look}" role="tooltip">${text}</span></span></div>`;
/** Whether the arrow is really drawn, right between the button and its tooltip. */
const arrow = async (p, i) => {
  const box = await limit(p.evaluate(n => { const el = document.querySelectorAll('.av-tip')[n], [b, t] = [el.querySelector('button'), el.querySelector('.av-tooltip')].map(x => x.getBoundingClientRect()); return { x: (b.left + b.right) / 2, above: t.top < b.top, edge: t.top < b.top ? t.bottom : t.top, gap: Math.round((t.top < b.top ? b.top - t.bottom : t.top - b.bottom) * 10) / 10 }; }, i), 4000, 'ukur');
  const png = (await p.screenshot({ clip: { x: Math.round(box.x) - 6, y: Math.round(box.above ? box.edge + 1 : box.edge - 4), width: 12, height: 3 }, scale: 'css' })).toString('base64');
  const n = await p.evaluate(async src => { const im = new Image(); im.src = `data:image/png;base64,${src}`; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, im.width, im.height).data; let k = 0; for (let j = 0; j < d.length; j += 4) if (d[j] < 60) k++; return k; }, png);
  return `${box.above ? 'atas' : 'bawah'} ${box.gap} panah ${n}`;
};

/* 1. The new arrow: opened and closed many times, on a page that is scrolled */
for (const calm of [false, true]) {
  const out = { putaran: 0, panah: {} };
  await own({ reducedMotion: calm ? 'reduce' : 'no-preference' }, async p => {
    await limit(p.setContent(`<!doctype html><style>${tokens}${button}${tooltip} body{margin:0;height:4000px}</style>${tip('left:130px;top:1180px')}${tip('left:0;top:1002px')}${tip('right:0;top:1330px', 'av-tooltip--bottom')}${tip('left:120px;top:1100px', '', 'Pindah ke folder Arsip, dan bisa dibuka lagi kapan saja dari menu samping.')}`), 5000, 'isi');
    await p.evaluate(() => scrollTo(0, 1000)); await sleep(150);
    const spots = [[170, 200], [40, 20], [320, 350], [160, 120]];
    for (let i = 0; i < 16; i++) {
      const [x, y] = spots[i % 4];
      await limit(p.mouse.move(x, y), 4000, `masuk ${i}`); await sleep(i < 4 ? 900 : [700, 90, 450][i % 3]);
      if (i < 4) out.panah[i] = await arrow(p, i);
      if (i === 5) { await limit(p.evaluate(() => scrollTo(0, 1060)), 4000, 'geser'); await sleep(200); await limit(p.evaluate(() => scrollTo(0, 1000)), 4000, 'geser'); }
      if (i % 4 === 3) { await limit(p.mouse.move(5, 395), 4000, 'keluar'); await sleep(40); await limit(p.mouse.move(x, y), 4000, 'balik'); await sleep(300); }
      await limit(p.mouse.move(5, 300), 4000, `keluar ${i}`); await sleep([10, 200, 60][i % 3]);
      await limit(p.keyboard.press('Tab'), 4000, `tab ${i}`); await sleep([20, 300, 150][i % 3]);
      out.putaran = i + 1;
    }
    // Opened, and then the page moves until there is no room above it any more.
    await limit(p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 1000); }), 4000, 'lepas'); await sleep(200);
    await limit(p.evaluate(() => document.querySelectorAll('button')[0].focus()), 4000, 'fokus'); await limit(p.keyboard.press('Shift'), 4000); await sleep(400);
    out.sebelumGeser = await arrow(p, 0); await limit(p.evaluate(() => scrollTo(0, 1160)), 4000, 'geser jauh'); await sleep(400); out.sesudahGeser = await arrow(p, 0);
  }).catch(error => (out.GAGAL = error.message.split('\n')[0].slice(0, 140)));
  log(`tooltip di halaman tergeser${calm ? ', tanpa animasi' : ''}`, out);
}

/* 2. Open a group, then pick a page in there */
const rows = `<nav class="av-nav" style="width:240px"><a href="#1">Beranda</a><a href="#2" aria-current="page">Pesanan</a><details class="av-nav__group"><summary>Katalog</summary><a href="#3">Teh</a><a href="#4">Teko</a></details><a href="#5">Pelanggan</a></nav>`;
const noCalc = swap(nav, ['top: calc(anchor(top) + var(--av-space-2));', 'top: anchor(top);'], ['bottom: calc(anchor(bottom) + var(--av-space-2));', 'bottom: anchor(bottom); margin-block: var(--av-space-2);']);
const after = nav.replaceAll('.av-nav::before', '.av-nav::after').replace("&::before {\n        content: none;", "&::after {\n        content: none;");
const calmRows = `${nav} .av-nav a, .av-nav summary { transition: none !important }`;
for (const [name, css] of Object.entries({ sekarang: nav, 'tanpa calc': noCalc, '::after': after, 'baris tanpa transisi': calmRows })) for (const [speed, dur] of [['biasa', '200ms'], ['lambat', '3s']]) for (const how of ['judul lalu klik', 'judul, tunggu, lalu klik', 'klik saja']) {
  const out = await own({}, async p => {
    await p.setContent(`<!doctype html><style>${tokens}${css} body{margin:40px}</style>${how === 'klik saja' ? rows.replace('__group">', '__group" open>') : rows}`);
    await p.evaluate(() => {
      window.seen = []; window.runs = []; let last = '', t0 = 0;
      for (const t of ['transitionrun', 'transitioncancel', 'transitionend']) document.addEventListener(t, e => e.pseudoElement && e.target.matches('nav') && t0 && runs.push(`${t.slice(10)}:${e.propertyName}`));
      document.addEventListener('click', e => { const link = e.target.closest('a'); if (!link) return; e.preventDefault(); t0 = performance.now(); document.querySelector('[aria-current]').removeAttribute('aria-current'); link.setAttribute('aria-current', 'page'); });
      const look = () => { const n = document.querySelector('nav'), s = ['::before', '::after'].map(x => getComputedStyle(n, x)).find(x => x.content !== 'none' && x.content !== 'normal'), now = s ? `${parseFloat(s.top).toFixed(0)}+${parseFloat(s.height).toFixed(0)}` : '-'; if (now !== last && t0) seen.push(`${Math.round(performance.now() - t0)}ms ${now}`); last = now; requestAnimationFrame(look); };
      look();
    });
    await sleep(200);
    if (how !== 'klik saja') { await p.locator('summary').click(); await sleep(how.includes('tunggu') ? 1200 : 300); }
    await p.addStyleTag({ content: `:root{--av-dur-base:${dur}}` });
    await p.locator('[href="#4"]').hover(); await sleep(how.includes('tunggu') ? 600 : 60); await p.mouse.down(); await sleep(60); await p.mouse.up(); await sleep(speed === 'lambat' ? 700 : 450);
    return p.evaluate(() => ({ seen: seen.slice(0, 14).join(' | '), runs: runs.join(' '), fokus: document.activeElement.tagName }));
  }).catch(error => error.message.slice(0, 140));
  log(`garis ${name}, ${speed}, ${how}`, out);
}

/* 3. The docs, far down the page */
const server = spawn('npx', ['vite', 'preview', '--port', '4999', '--strictPort'], { stdio: 'ignore', detached: true });
await sleep(2500);
await own({ viewport: { width: 900, height: 800 } }, async p => {
  await p.goto('http://localhost:4999/#tooltip'); await sleep(1500);
  const view = p.locator('#tooltip .view');
  await picture(view, 'docs-atas', { scale: 'css' });
  await p.locator('#tooltip').getByLabel('Bawah', { exact: true }).evaluate(el => el.click()); await p.locator('#tooltip [name=x]').fill('0'); await sleep(400);
  await picture(view, 'docs-bawah', { scale: 'css' });
  await p.locator('#tooltip').getByLabel('Atas', { exact: true }).evaluate(el => el.click()); await p.locator('#tooltip [name=y]').fill('0'); await p.locator('#tooltip').getByLabel('Teks panjang').evaluate(el => el.click()); await sleep(400);
  await picture(view, 'docs-pindah', { scale: 'css' });
  log('docs', 'selesai');
}).catch(error => log('docs', error.message.slice(0, 200)));
try { process.kill(-server.pid); } catch {}
process.exit(0);
