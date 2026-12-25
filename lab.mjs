// Sixth look: the clear button sinks when pressed. If :active does not reach it in Safari, does one of these?
import { chromium, devices, webkit } from '@playwright/test';
import { readFileSync } from 'node:fs';

const read = file => readFileSync(file, 'utf8');
const css = read('src/components/input.css');
const plain = css.replace('translate: 0 1px;', '');
const X = '::-webkit-search-cancel-button';
const SHEETS = {
  kita: css,
  'field:active + tombol:hover': `${plain} @layer av.components { .av-search > .av-input:active${X}:hover { translate: 0 1px } }`,
  'lewat variabel': `${plain} @layer av.components { .av-search > .av-input:active { --_sink: 1px } .av-search > .av-input${X} { translate: 0 var(--_sink, 0px) } }`,
};
const local = process.env.LAB_CHROMIUM;
const browser = local ? await chromium.launch({ executablePath: local }) : await webkit.launch();
const { defaultBrowserType, ...laptop } = devices['Desktop Safari'];
for (const [name, sheet] of Object.entries(SHEETS)) {
  const page = await (await browser.newContext(laptop)).newPage();
  await page.setContent(`<!doctype html><html data-av-theme="matcha"><meta name="viewport" content="width=device-width"><style>${read('dist/tokens.css')} ${sheet} body{margin:20px;background:#fff}</style><label class="av-search" style="width:300px"><input class="av-input" type="search" value="melati"></label>`);
  const png = async () => (await page.locator('input').screenshot()).toString('base64');
  const top = async () => page.evaluate(async source => {
    const image = new Image();
    image.src = `data:image/png;base64,${source}`;
    await image.decode();
    const c = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d');
    c.drawImage(image, 0, 0);
    for (let y = 4; y < 80; y++) if (c.getImageData(560, y, 1, 1).data[2] < 240) return y / 2;
  }, await png());
  const box = await page.locator('input').boundingBox();
  await page.mouse.move(box.x + 280, box.y + 20);
  const hover = await top();
  await page.mouse.down();
  const pressed = await top();
  if (name === 'kita') console.log(`FOTO tekan ${await png()}`);
  await page.mouse.up();
  console.log(`LAB ${name}: ${JSON.stringify({ hover, pressed, isi: await page.locator('input').inputValue(), lepas: await top() })}`);
}
await browser.close();
