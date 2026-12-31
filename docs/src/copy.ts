import motionCss from '../../src/motion.css?raw';
import motionJs from '../../src/motion.js?raw';
import tokensCss from '../../dist/tokens.css?raw';
import tokensJson from '../../dist/tokens.json?raw';
import agents from '../../dist/AGENTS.md?raw';
import { find, icon } from './page';

const components = import.meta.glob<string>('../../src/components/*.css', { query: '?raw', import: 'default', eager: true });
const logos = import.meta.glob<string>('../../logo/*.svg', { query: '?raw', import: 'default', eager: true });
const byName = (found: Record<string, string>) => Object.fromEntries(Object.entries(found).map(([path, text]) => [path.split('/').pop()!, text]));

/** What data-copy="tokens.css" puts on the clipboard. Anything that is not in here is copied the way it is written. */
export const files: Record<string, string> = {
  'tokens.css': tokensCss,
  'tokens.json': tokensJson,
  'motion.css': motionCss,
  'motion.js': motionJs,
  'AGENTS.md': agents,
  ...byName(components),
  ...byName(logos),
};

export const copyButton = (what: string, label = 'Copy', look = 'av-button--outline av-button--sm') =>
  `<button type="button" class="av-button ${look} copy" data-copy="${what}" aria-label="Copy ${what}">${icon('copy')}${icon('check')}<span>${label}</span></button>`;

/** For the files people keep next to their own. */
export const downloadButton = (name: string) =>
  `<button type="button" class="av-button av-button--outline av-button--sm download" data-download="${name}" aria-label="Download ${name}">${icon('down')}<span>Download</span></button>`;

/** A piece of code with a button, which always copies what the block shows right now. HTML of a component needs its CSS as well. */
export const code = (text: string, name = 'code', css = '') => `
  <figure class="code av-enter"><pre tabindex="0"><code>${text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</code></pre>
  <div><button type="button" class="av-button av-button--outline av-button--sm copy" data-copy aria-label="Copy ${css ? 'HTML, ' : ''}${name}">${icon('copy')}${icon('check')}<span>${css ? 'HTML' : 'Copy'}</span></button>${css ? copyButton(css, 'CSS') : ''}</div></figure>`;

async function write(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Some embedded pages may not use the clipboard, but may still copy a selection.
    const box = document.body.appendChild(document.createElement('textarea'));
    box.className = 'unseen';
    box.value = text;
    box.select();
    const done = document.execCommand('copy');
    box.remove();
    if (!done) throw new Error('clipboard');
  }
}

function save(name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([files[name]]));
  link.download = name;
  link.click();
  // Not right away: Safari asks people first, and only then reads it.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

export function startCopying() {
  const status = find('#status');
  document.addEventListener('click', async event => {
    const download = (event.target as Element).closest<HTMLElement>('[data-download]');
    if (download) save(download.dataset.download!);
    const button = (event.target as Element).closest<HTMLElement>('[data-copy]');
    if (!button) return;
    const what = button.dataset.copy!;
    const text = what ? (files[what] ?? what) : find('code', button.closest('.code')!).textContent!;
    try {
      await write(text);
      status.textContent = `${what || 'Code'} copied.`;
      button.classList.add('copied');
      setTimeout(() => button.classList.remove('copied'), 1600);
    } catch {
      status.textContent = 'Nggak bisa di-copy dari sini. Select teksnya, lalu copy manual.';
    }
  });
}
