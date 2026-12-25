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
  note: 'Keterangan singkat di dekat button. Coba geser slider Horizontal sampai ujung: tooltip-nya menyingkir sendiri, dan arrow-nya tetap menunjuk button.',
  words: 'av-tooltip av-tip keterangan petunjuk bantuan hint hover balon escape',
  body: `<div class="stage playground av-enter"><div class="view"></div>
      <div class="tools">${choice('side', 'Position', { '': 'Top', '--bottom': 'Bottom' })}${toggle('long', 'Long text')}${toggle('held', 'Keep open', true)}
        ${slider('x', 'Horizontal', 0, 100, 1, 50)}${slider('y', 'Vertical', 0, 100, 1, 60)}</div></div>
    ${code('', 'Tooltip', 'tooltip.css')}
    <p class="av-enter">Escape juga harus bisa menutupnya. Pasang script ini sekali di halamanmu.</p>
    ${code(escape.trim(), 'Escape script')}
    ${guide(
      'Button-nya butuh sedikit keterangan, misalnya apa akibatnya. Tanpa membacanya pun, orang tetap bisa lanjut.',
      'Isinya penting, atau ada link di dalamnya. Tulis aja langsung di halaman. Di HP, orang baru melihatnya setelah button-nya ditekan.',
      'Kalau kursornya cuma lewat, tooltip-nya nggak ikut muncul. Dari keyboard langsung muncul, karena orangnya memang berhenti di button itu.',
    )}`,
  start(root) {
    const [playground, view, snippet] = [find('.playground', root), find('.view', root), find('.code code', root)];
    live(playground, (value, has) => {
      const [x, y] = ['x', 'y'].map(name => Number(value(name)));
      view.style.gridTemplate = `${y}fr auto ${100 - y}fr / ${x}fr auto ${100 - x}fr`;
      view.classList.toggle('held', has('held'));
      playground.querySelectorAll('output').forEach((output, i) => (output.textContent = `${[x, y][i]}%`));

      const look = ['av-tooltip', value('side') && `av-tooltip${value('side')}`].filter(Boolean).join(' ');
      const text = has('long') ? 'Pindah ke folder Arsip. Bisa dibuka lagi kapan aja dari sidebar.' : 'Bisa dibuka lagi kapan aja.';
      view.innerHTML = snippet.textContent = `<span class="av-tip">
  <button class="av-button" aria-describedby="tip-arsip">Arsipkan</button>
  <span class="${look}" role="tooltip" id="tip-arsip">${text}</span>
</span>`;
    });
  },
};
