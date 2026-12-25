import '../../../../src/components/tooltip.css';
import './tooltip.css';
import './tooltip-escape.js';
import escape from './tooltip-escape.js?raw';
import type { Section } from '..';
import { code } from '../../copy';
import { choice, find, guide, live, slider, toggle } from '../../page';

export const order = 7;

export const section: Section = {
  id: 'tooltip',
  title: 'Tooltip',
  note: 'Keterangan singkat di dekat tombol. Coba geser tombolnya ke pinggir: tooltip-nya menyingkir sendiri, dan panahnya tetap menunjuk tombol.',
  words: 'av-tooltip av-tip keterangan petunjuk bantuan hint hover balon escape',
  body: `<div class="stage playground av-enter"><div class="view"></div>
      <div class="tools">${choice('side', 'Letak', { '': 'Atas', '--bottom': 'Bawah' })}${toggle('long', 'Teks panjang')}${toggle('held', 'Tahan terbuka', true)}
        ${slider('x', 'Geser ke samping', 0, 100, 1, 50)}${slider('y', 'Geser ke bawah', 0, 100, 1, 60)}</div></div>
    ${code('', 'kode Tooltip', 'tooltip.css')}
    <p class="av-enter">Escape juga harus bisa menutupnya. Pasang skrip ini sekali di halamanmu.</p>
    ${code(escape.trim(), 'skrip Escape')}
    ${guide(
      'Tombolnya butuh sedikit keterangan, misalnya apa akibatnya. Tanpa membacanya pun, orang tetap bisa lanjut.',
      'Isinya penting, atau ada link di dalamnya. Tulis saja langsung di halaman. Di HP, orang baru melihatnya setelah tombolnya ditekan.',
      'Kalau kursornya cuma lewat, tooltip-nya nggak ikut muncul. Dari keyboard langsung muncul, karena orangnya memang berhenti di tombol itu.',
    )}`,
  start(root) {
    const [playground, view, snippet] = [find('.playground', root), find('.view', root), find('.code code', root)];
    live(playground, (value, has) => {
      const [x, y] = ['x', 'y'].map(name => Number(value(name)));
      view.style.gridTemplate = `${y}fr auto ${100 - y}fr / ${x}fr auto ${100 - x}fr`;
      view.classList.toggle('held', has('held'));
      playground.querySelectorAll('output').forEach((output, i) => (output.textContent = `${[x, y][i]}%`));

      const look = ['av-tooltip', value('side') && `av-tooltip${value('side')}`].filter(Boolean).join(' ');
      const text = has('long') ? 'Pindah ke folder Arsip. Bisa dibuka lagi kapan saja dari menu samping.' : 'Bisa dibuka lagi kapan saja.';
      view.innerHTML = snippet.textContent = `<span class="av-tip">
  <button class="av-button" aria-describedby="tip-arsip">Arsipkan</button>
  <span class="${look}" role="tooltip" id="tip-arsip">${text}</span>
</span>`;
    });
  },
};
