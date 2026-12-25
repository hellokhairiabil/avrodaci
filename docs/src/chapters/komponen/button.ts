import type { Section } from '..';
import { code } from '../../copy';
import { choice, find, guide, icon, live, toggle } from '../../page';
import { onTheme, token } from '../../theme';

export const order = 1;

export const section: Section = {
  id: 'button',
  title: 'Button',
  note: 'Cahayanya datang dari atas: gradasi tipis, garis terang di dalam, tepi yang lebih gelap, lalu bayangan.',
  words: 'tombol av-button cloudflare outline ghost loading disabled',
  body: `<div class="stage layers av-enter"><div class="view"><span class="av-button" aria-hidden="true">Simpan</span></div>
      <div class="tools">${toggle('sheen', 'Gradasi', true)}${toggle('line', 'Garis terang', true)}${toggle('edge', 'Tepi', true)}${toggle('drop', 'Bayangan', true)}</div></div>
    <div class="stage playground av-enter"><div class="view"></div>
      <div class="tools">${choice('variant', 'Varian', { '': 'Utama', '--outline': 'Outline', '--ghost': 'Ghost' })}${choice('size', 'Ukuran', { '--sm': 'Kecil', '': 'Biasa', '--lg': 'Besar' }, '')}
        ${toggle('icon', 'Ikon')}${toggle('busy', 'Memuat')}${toggle('off', 'Mati')}</div></div>
    ${code('', 'kode Button', 'button.css')}
        ${guide(
          'Orangnya melakukan sesuatu: menyimpan, mengirim, menghapus. Satu layar cukup punya satu tombol Utama, sisanya Outline atau Ghost.',
          'Cuma pindah halaman. Itu tugas link. Kalau tampilannya harus seperti tombol, pasang kelas ini di link-nya.',
          'Kalau semua tombol menonjol, nggak ada yang menonjol. Orang jadi harus membaca semuanya dulu sebelum menekan satu.',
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
