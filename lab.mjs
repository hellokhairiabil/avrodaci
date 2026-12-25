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


/* 1. Where is the arrow? */
const tip = (look = '') => `<span class="av-tip"><button class="av-button">Arsipkan</button><span class="av-tooltip ${look}" role="tooltip">Bisa dibuka lagi kapan saja.</span></span>`;
const HELD = `.held .av-tip{--_show:block;--_seen:1;--_tip-shift:0px} .held .av-tooltip,.held .av-tip::after{animation:none}`;
const about = p => limit(p.evaluate(() => {
  const el = document.querySelector('.av-tip'), a = getComputedStyle(el, '::after'), t = el.querySelector('.av-tooltip').getBoundingClientRect(), b = el.querySelector('button').getBoundingClientRect();
  return { panah: [a.display, a.visibility, a.opacity, a.position, a.top, a.left, a.width, a.positionAnchor].join(' '), tooltip: [t.x, t.y, t.bottom].map(Math.round).join(' '), tombol: [b.x, b.y].map(Math.round).join(' ') };
}), 4000, 'ukur');
/** How many dark points there are right under the tooltip, so whether an arrow is really drawn. */
const drawn = async p => {
  const box = await p.locator('.av-tooltip').first().boundingBox();
  const png = (await p.screenshot({ clip: { x: Math.round(box.x), y: Math.round(box.y + box.height) + 1, width: Math.round(box.width), height: 3 } })).toString('base64');
  return p.evaluate(async src => { const i = new Image(); i.src = `data:image/png;base64,${src}`; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, i.width, i.height).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] < 60) n++; return n; }, png);
};
const noArrowAnchor = swap(tooltip, ['anchor(--av-tooltip top)', 'anchor(top)'], ['anchor(--av-tooltip bottom)', 'anchor(bottom)'], ['anchor(--av-tooltip left)', 'anchor(left)'], ['anchor(--av-tooltip right)', 'anchor(right)']);
const seenAlways = swap(tooltip, ['      position-anchor: --av-tip;\n    }\n\n    .av-tooltip {', '      position-anchor: --av-tip;\n      position-visibility: always;\n    }\n\n    .av-tooltip {']);
const cases = {
  'terbuka dari awal': [tooltip, 'held', ''], 'dari awal, dalam contain': [tooltip, 'held', 'contain:layout'], 'dari awal, dalam overflow clip': [tooltip, 'held', 'overflow:clip'], 'dari awal, contain dan clip': [tooltip, 'held', 'contain:layout;overflow:clip'],
  'dibuka belakangan, dalam contain': [tooltip, '', 'contain:layout', 'later'], 'dibuka belakangan': [tooltip, '', '', 'later'], 'isi diganti waktu terbuka, dalam contain': [tooltip, 'held', 'contain:layout', 'redraw'], 'isi diganti waktu terbuka': [tooltip, 'held', '', 'redraw'],
  'dari awal, contain, selalu kelihatan': [seenAlways, 'held', 'contain:layout'], 'dari awal, selalu kelihatan': [seenAlways, 'held', ''], 'dari awal, contain, panah ke tombol': [noArrowAnchor, 'held', 'contain:layout'],
  'hover, dalam contain': [tooltip, '', 'contain:layout', 'hover'], 'hover, dalam contain dan clip': [tooltip, '', 'contain:layout;overflow:clip', 'hover'],
};
for (const [name, [css, cls, style, then]] of Object.entries(cases)) await own({}, async p => {
  await limit(p.setContent(`<!doctype html><style>${tokens}${button}${css}${HELD} body{margin:20px}</style><div id="v" class="${cls}" style="display:grid;place-items:center;height:260px;${style}">${tip()}</div>`), 5000, 'isi');
  await sleep(300);
  if (then === 'later') await p.evaluate(() => (document.querySelector('#v').className = 'held'));
  if (then === 'redraw') await p.evaluate(() => (document.querySelector('#v').innerHTML = document.querySelector('#v').innerHTML));
  if (then === 'hover') await p.locator('button').hover();
  await sleep(900);
  const out = { ...(await about(p)), titik: await drawn(p) };
  // Does it come back after any other change of style?
  await p.evaluate(() => document.body.style.setProperty('--x', '1')); await sleep(200); out.sesudahDisenggol = await drawn(p);
  await p.evaluate(() => (document.querySelector('#v').style.paddingTop = '10px')); await sleep(200); out.sesudahBergeser = await drawn(p);
  log(`panah ${name}`, out);
}).catch(error => log(`panah ${name}`, error.message.slice(0, 160)));

/* 2. A tap somewhere else: who lets go of the button? */
for (const [name, css] of [['kosong', ''], ['badan penuh', 'body{min-height:100vh}']]) await own({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 600 } }, async p => {
  await p.setContent(`<!doctype html><meta name="viewport" content="width=device-width"><style>${tokens}${button}${tooltip} body{margin:0} ${css}</style><div style="position:absolute;left:130px;top:180px">${tip()}</div><p style="position:absolute;top:400px;left:20px">teks biasa</p><a href="#x" style="position:absolute;top:450px;left:20px">link</a>`);
  const state = () => p.evaluate(() => ({ fokus: document.activeElement.tagName, hover: document.querySelector('.av-tip').matches(':hover'), terbuka: getComputedStyle(document.querySelector('.av-tooltip')).display }));
  const out = {};
  for (const [where, x, y] of [['html', 10, 10], ['teks', 40, 418], ['link', 30, 460]]) {
    await limit(p.locator('button').tap(), 5000, 'ketuk'); await sleep(300); const before = await state();
    await p.mouse.move(5, 5); await sleep(200); const moved = await state();
    await limit(p.touchscreen.tap(x, y), 4000, where); await sleep(400);
    out[where] = [before, moved, await state()].map(s => `${s.fokus} ${s.hover ? 'hover' : '-'} ${s.terbuka}`).join(' > ');
  }
  log(`ketuk lain, ${name}`, out);
}).catch(error => log(`ketuk lain ${name}`, error.message.slice(0, 160)));

/* 3. The docs again, with the numbers of the arrow */
const server = spawn('npx', ['vite', 'preview', '--port', '4999', '--strictPort'], { stdio: 'ignore', detached: true });
await sleep(2500);
await own({ viewport: { width: 1280, height: 800 } }, async p => {
  await p.goto('http://localhost:4999/#tooltip'); await sleep(1500);
  log('docs, awal', await about(p));
  await p.locator('#tooltip').getByLabel('Bawah', { exact: true }).check({ force: true }); await sleep(400);
  log('docs, bawah', await about(p));
  await picture(p.locator('#tooltip .view'), 'docs-bawah', { scale: 'css' });
}).catch(error => log('docs', error.message.slice(0, 200)));
try { process.kill(-server.pid); } catch {}
process.exit(0);
