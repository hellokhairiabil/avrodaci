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




const tip = place => `<div style="position:absolute;${place}"><span class="av-tip"><button class="av-button">Arsipkan</button><span class="av-tooltip" role="tooltip">Bisa dibuka lagi kapan saja.</span></span></div>`;

/* 1. The very first hover on a fresh page: when does it show, and when is it done? */
for (const [i, scrolled] of [0, 1000].entries()) await own({}, async p => {
  await p.setContent(`<!doctype html><style>${tokens}${button}${tooltip} body{margin:0;height:4000px}</style>${tip(`left:130px;top:${scrolled + 180}px`)}`);
  await p.evaluate(y => scrollTo(0, y), scrolled); await sleep(150);
  await p.evaluate(() => {
    window.seen = {}; window.frames = 0; const tipEl = document.querySelector('.av-tip'), t = document.querySelector('.av-tooltip'); let t0 = 0;
    tipEl.addEventListener('mouseenter', () => (t0 = performance.now()));
    const look = () => { frames++; if (t0) { const s = getComputedStyle(t), b = tipEl.getBoundingClientRect().top - t.getBoundingClientRect().bottom, now = Math.round(performance.now() - t0); if (s.display !== 'none' && s.visibility === 'visible') seen.muncul ??= now; if (+s.opacity === 1 && s.visibility === 'visible' && Math.abs(b - 10) < 0.1) seen.selesai ??= now; } requestAnimationFrame(look); };
    look();
  });
  await p.mouse.move(170, 200); await sleep(1500);
  log(`hover pertama ${i}, tergeser ${scrolled}`, await p.evaluate(() => ({ ...seen, frames })));
}).catch(error => log(`hover pertama ${i}`, error.message.slice(0, 160)));

/* 2. The arrow the way it was, tied to the place of the tooltip, on a page that is scrolled */
const a = tooltip.indexOf('    /* The arrow only asks the tooltip'), z = tooltip.lastIndexOf('  }\n}');
const before = `${tooltip.slice(0, a)}    .av-tip::after { position-area: none; position-try-fallbacks: none; top: clamp(anchor(--av-tooltip top), anchor(center), anchor(--av-tooltip bottom)); left: anchor(center); translate: -50% -50%; }\n${tooltip.slice(z)}`;
for (const [name, css] of Object.entries({ sekarang: tooltip, dulu: before })) for (const [how, box] of [['dibuka sesudah digeser', ''], ['terbuka, lalu digeser', ''], ['terbuka, digeser, gaya lain berubah', ''], ['terbuka, digeser, gaya berubah, dalam contain', 'contain:layout']]) await own({}, async p => {
  await p.setContent(`<!doctype html><style>${tokens}${button}${css} body{margin:0;height:4000px} .held .av-tip{--_show:block;--_seen:1;--_tip-shift:0px} .held .av-tooltip,.held .av-tip::after{animation:none}</style><div id="v" style="position:absolute;top:1080px;left:0;width:360px;height:300px;${box}">${tip('left:130px;top:100px')}</div>`);
  const open = () => p.evaluate(() => (document.querySelector('#v').className = 'held'));
  if (!how.startsWith('dibuka')) await open(); await sleep(150);
  await p.evaluate(() => scrollTo(0, 1000)); await sleep(150);
  if (how.startsWith('dibuka')) await open();
  if (how.includes('berubah')) await p.evaluate(() => (document.querySelector('#v').style.paddingLeft = '1px'));
  await sleep(300);
  const out = await p.evaluate(() => { const el = document.querySelector('.av-tip'), s = getComputedStyle(el, '::after'); return { top: s.top, tooltip: el.querySelector('.av-tooltip').getBoundingClientRect().bottom }; });
  const png = (await p.screenshot({ clip: { x: 171, y: Math.round(out.tooltip) + 1, width: 12, height: 3 }, scale: 'css' })).toString('base64');
  out.titik = await p.evaluate(async src => { const im = new Image(); im.src = `data:image/png;base64,${src}`; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, im.width, im.height).data; let k = 0; for (let j = 0; j < d.length; j += 4) if (d[j] < 60) k++; return k; }, png);
  log(`panah ${name}, ${how}`, out);
}).catch(error => log(`panah ${name}, ${how}`, error.message.slice(0, 160)));

/* 3. Is it true that another :has() on the menu stops the bar? */
const rows = `<nav class="av-nav" style="width:240px"><a href="#1">Beranda</a><a href="#2" aria-current="page">Pesanan</a><a href="#3">Teh</a><a href="#4">Teko</a></nav>`;
for (const [name, extra] of Object.entries({ sekarang: '', 'ada :has lain di menu': ".av-nav:has([aria-current='page']){--x:1}", 'nama di dalam anchor()': '.av-nav::before{top:calc(anchor(--av-nav-now top) + 8px)!important;bottom:calc(anchor(--av-nav-now bottom) + 8px)!important;left:anchor(--av-nav-now left)!important}' })) await own({}, async p => {
  await p.setContent(`<!doctype html><style>${tokens}${nav}${extra} body{margin:40px}</style>${rows}`); await sleep(200);
  await p.evaluate(() => { window.seen = []; const look = () => { const now = parseFloat(getComputedStyle(document.querySelector('nav'), '::before').top).toFixed(0); if (now !== seen.at(-1)) seen.push(now); requestAnimationFrame(look); }; look(); document.querySelector('[aria-current]').removeAttribute('aria-current'); document.querySelector('[href="#4"]').setAttribute('aria-current', 'page'); });
  await sleep(500); log(`garis ${name}`, await p.evaluate(() => seen.join(' ')));
}).catch(error => log(`garis ${name}`, error.message.slice(0, 160)));
process.exit(0);
