import type { Chapter } from '.';
import { choice, each, find, live, slider } from '../page';
import { fontName, onTheme, rules, token } from '../theme';

const FONTS = ['font-ui', 'font-body', 'font-mono'];
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!?&@%+(){}';
const SIZES = ['2xl', 'xl', 'lg', 'md', 'sm', 'xs'];
const WEIGHTS: Record<string, string> = { 200: 'Extra Light', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semi Bold', 700: 'Bold', 800: 'Extra Bold', 900: 'Black' };
const BOTH = { 'font-ui': '', 'font-body': '' };

/** The names on the choices follow the theme, like the letters do. A theme with one font for everything has nothing to choose. */
const nameFonts = (root: HTMLElement) =>
  onTheme(() => {
    root.querySelectorAll<HTMLInputElement>('input[value^=font-]').forEach(input => (input.nextElementSibling!.textContent = fontName(input.value)));
    find('.choice', root).hidden = fontName('font-ui') === fontName('font-body');
  });

export const type: Chapter = {
  id: 'typography',
  title: 'Typography',
  note: 'Satu font buat heading dan UI, satu lagi buat yang dibaca lama.',
  look: 'type',
  sections: [
    {
      id: 'typefaces',
      title: 'Typefaces',
      note: 'Tiga font, tiga tugas. Di Matcha Dew, Mona Sans dipakai dari heading besar sampai label kecil, karena punya optical size.',
      words: 'mona sans archivo mono typeface huruf font',
      body: `<ul class="fonts">${each(
        FONTS,
        name => `<li class="stage av-enter" data-font="${name}" style="font-family: var(--av-${name})"><span aria-hidden="true">Aa</span>
          <h4></h4><p>${rules[name].use}</p></li>`,
      )}</ul>`,
      start(root) {
        const names = root.querySelectorAll<HTMLElement>('[data-font]');
        onTheme(() => names.forEach(item => (find('h4', item).textContent = item.dataset.font === 'font-mono' ? 'System mono' : fontName(item.dataset.font!))));
      },
    },
    {
      id: 'glyphs',
      title: 'Glyphs',
      note: 'Hover, atau tap satu huruf. Garisnya nunjukin cap height, x-height, dan baseline.',
      words: 'glyph karakter angka alfabet huruf',
      body: `<div class="stage glyphs av-enter"><div class="view"><span aria-hidden="true"></span></div>
        <div class="tools">${choice('glyph-font', 'Font', BOTH)}
          <fieldset class="letters"><legend class="unseen">Glyph</legend>${each(
            [...LETTERS],
            letter => `<label><input type="radio" name="glyph" value="${letter}"${letter === 'a' ? ' checked' : ''} /><span>${letter.replace('&', '&amp;')}</span></label>`,
          )}</fieldset></div></div>`,
      start(root) {
        const [big, letters] = [find('.view span', root), find('.letters', root)];
        const show = (letter: string) => (big.textContent = letter);
        nameFonts(root);
        live(root, value => {
          root.style.setProperty('--font', `var(--av-${value('glyph-font')})`);
          show(value('glyph'));
        });
        // Looking is enough with a mouse. Leaving the grid goes back to the one that was picked.
        letters.addEventListener('pointerover', event => {
          const input = (event.target as Element).closest('label')?.querySelector('input');
          if (input && event.pointerType === 'mouse') show(input.value);
        });
        letters.addEventListener('pointerleave', () => show(find<HTMLInputElement>('[name=glyph]:checked', root).value));
      },
    },
    {
      id: 'type-scale',
      title: 'Type scale',
      note: 'Enam ukuran. Pakai rem, jadi ikut membesar kalau orangnya zoom teks di browser.',
      words: 'font-size skala rem ukuran',
      body: `<ul class="sizes">${each(
        SIZES,
        size => `<li class="av-enter"><code>font-size-${size}</code><span style="font-size: var(--av-font-size-${size})">Embun di atas matcha</span><small>${parseFloat(token(`font-size-${size}`)) * 16}px</small></li>`,
      )}</ul>`,
    },
    {
      id: 'type-tester',
      title: 'Type tester',
      note: 'Tap kalimatnya, lalu ganti sesukamu.',
      words: 'type tester ketebalan weight bold coba ketik',
      body: `<div class="stage tester av-enter"><div class="view"><p contenteditable="plaintext-only" role="textbox" aria-multiline="true" aria-label="Sample text" spellcheck="false">Pelan-pelan, yang penting jadi.</p></div>
        <div class="tools">${choice('type-font', 'Font', BOTH)}${slider('type-weight', 'Weight', 200, 900, 100, 600)}${slider('type-size', 'Size', 16, 160, 4, 72)}</div></div>`,
      start(root) {
        nameFonts(root);
        const text = find('[contenteditable]', root);
        // Older browsers don't know plaintext-only, and would leave the text locked.
        if (!text.isContentEditable) text.contentEditable = 'true';
        const [weight, size] = root.querySelectorAll('output');
        live(root, value => {
          text.style.cssText = `font: ${value('type-weight')} ${Number(value('type-size')) / 16}rem/1.05 var(--av-${value('type-font')})`;
          weight.textContent = WEIGHTS[value('type-weight')];
          size.textContent = `${value('type-size')}px`;
        });
      },
    },
  ],
};
