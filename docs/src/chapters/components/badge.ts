import type { Section } from '..';
import { code } from '../../copy';
import { choice, find, guide, icon, live, slider, toggle } from '../../page';
import '../../../../src/components/badge.css';
import './badge.css';

export const order = 2;

const BADGES = [
  ['', 'Draft', 'copy'],
  ['--highlight', 'Aktif', 'check'],
  ['--danger', 'Gagal', 'cross'],
  ['--inverse', 'Baru', 'plus'],
] as const;

export const section: Section = {
  id: 'badge',
  title: 'Badge',
  note: 'Label kecil buat status atau count. Semua angka sama lebar, jadi badge-nya nggak goyang waktu count-nya naik.',
  words: 'av-badge label status tag angka jumlah highlight danger inverse',
  body: `<div class="stage playground av-enter"><div class="view"><div class="row"></div></div>
      <div class="tools">${choice('content', 'Content', { word: 'Text', count: 'Number' })}${toggle('icon', 'Icon')}${slider('count', 'Count', 1, 120, 1, 3)}</div></div>
    ${code('', 'Badge', 'badge.css')}
    ${guide(
      'Orang perlu lihat status atau count sekilas: order yang masih draft, tiga pesan baru di menu.',
      'Harus bisa ditekan. Badge kelihatan pasif, jadi nggak ada yang bakal coba menekannya. Pakai Button.',
      'Statusnya dibaca dari teksnya, warna cuma membantu. Angka merah sendirian nggak menjelaskan apa-apa, jadi tulis "3&nbsp;gagal".',
    )}`,
  start(root) {
    const [playground, snippet] = [find('.playground', root), find('.code code', root)];
    live(playground, (value, has) => {
      const [counting, count] = [value('content') === 'count', value('count')];
      const html = BADGES.map(([variant, word, name]) => {
        const text = !counting ? word : variant === '--danger' ? `${count} gagal` : count;
        return `<span class="av-badge${variant && ` av-badge${variant}`}">${has('icon') ? icon(name) : ''}${text}</span>`;
      }).join('\n');
      find('.row', playground).innerHTML = html;
      snippet.textContent = html;
      find('.slider', playground).hidden = !counting;
      find('output', playground).textContent = count;
    });
  },
};
