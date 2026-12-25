import type { Section } from '..';
import { code } from '../../copy';
import { choice, find, guide, icon, live, toggle } from '../../page';
import { onTheme, token } from '../../theme';

export const order = 1;

export const section: Section = {
  id: 'button',
  title: 'Button',
  note: 'Cahayanya dari atas: gradient tipis, highlight di dalam, border yang lebih gelap, lalu shadow.',
  words: 'tombol av-button cloudflare outline ghost loading disabled',
  body: `<div class="stage layers av-enter"><div class="view"><span class="av-button" aria-hidden="true">Simpan</span></div>
      <div class="tools">${toggle('sheen', 'Gradient', true)}${toggle('line', 'Highlight', true)}${toggle('edge', 'Border', true)}${toggle('drop', 'Shadow', true)}</div></div>
    <div class="stage playground av-enter"><div class="view"></div>
      <div class="tools">${choice('variant', 'Variant', { '': 'Primary', '--outline': 'Outline', '--ghost': 'Ghost' })}${choice('size', 'Size', { '--sm': 'Small', '': 'Medium', '--lg': 'Large' }, '')}
        ${toggle('icon', 'Icon')}${toggle('busy', 'Loading')}${toggle('off', 'Disabled')}</div></div>
    ${code('', 'Button', 'button.css')}
        ${guide(
          'Ada aksi: simpan, kirim, hapus. Satu layar cukup satu Primary, sisanya Outline atau Ghost.',
          'Cuma pindah halaman. Itu tugasnya link. Kalau harus kelihatan kayak button, pasang class ini di link-nya.',
          'Kalau semua button menonjol, nggak ada yang menonjol. Orang jadi harus baca semuanya dulu sebelum milih.',
        )}`,
  start(root) {
    const layers = find('.layers', root);
    const drawLayers = () => {
      const on = (name: string) => find<HTMLInputElement>(`[name=${name}]`, layers).checked;
      // The bright line and the drop shadow share one token. The line is the first of the two.
      const [line, drop] = token('shadow-action').split(/,\s*(?=0 )/);
      const set = (name: string, value: string) => layers.style.setProperty(`--av-${name}`, value);
      set('action-sheen', on('sheen') ? '' : 'none');
      set('action-border', on('edge') ? '' : 'transparent');
      set('shadow-action', [on('line') && line, on('drop') && drop].filter(Boolean).join(', ') || 'none');
    };
    onTheme(drawLayers);
    layers.addEventListener('change', drawLayers);

    const [playground, snippet] = [find('.playground', root), find('.code code', root)];
    live(playground, (value, has) => {
      const classes = ['', value('variant'), value('size')].filter((part, i) => part || !i).map(part => `av-button${part}`);
      const [busy, off] = [has('busy') ? ' aria-busy="true"' : '', has('off') ? ' disabled' : ''];
      const open = `<button class="${classes.join(' ')}"${busy}${off}>`;
      find('.view', playground).innerHTML = `${open}${has('icon') ? icon('plus') : ''}Simpan</button>`;
      snippet.textContent = `${open}${has('icon') ? icon('plus') : ''}Simpan</button>`;
    });
  },
};
