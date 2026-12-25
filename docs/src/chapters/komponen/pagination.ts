import type { Section } from '..';
import '../../../../src/components/pagination.css';
import { code } from '../../copy';
import { each, find, guide, live, slider } from '../../page';
import './pagination.css';

export const order = 6;

const STEPS = { Sebelumnya: 'm9.75 3.5-4.5 4.5 4.5 4.5', Berikutnya: 'm6.25 3.5 4.5 4.5-4.5 4.5' };
const PER_PAGE = 10;

/** Always seven places between the arrows, so next stays under the pointer. 0 is a gap. */
function places(now: number, total: number) {
  const row = (from: number, length: number) => Array.from({ length }, (_, i) => from + i);
  if (total <= 7) return row(1, total);
  if (now <= 4) return [...row(1, 5), 0, total];
  if (now > total - 4) return [1, 0, ...row(total - 4, 5)];
  return [1, 0, ...row(now - 1, 3), 0, total];
}

const step = (name: keyof typeof STEPS, to: number, total: number) =>
  `<a ${to < 1 || to > total ? 'role="link" aria-disabled="true"' : `href="?halaman=${to}"`} aria-label="${name}"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${STEPS[name]}"/></svg></a>`;

const pagination = (now: number, total: number) => `<nav class="av-pagination" aria-label="Halaman">
  ${step('Sebelumnya', now - 1, total)}${each(places(now, total), page => `\n  ${page ? `<a href="?halaman=${page}"${page === now ? ' aria-current="page"' : ''}>${page}</a>` : '<span aria-hidden="true">…</span>'}`)}
  <span class="av-pagination__count">${now} dari ${total}</span>
  ${step('Berikutnya', now + 1, total)}
</nav>`;

export const section: Section = {
  id: 'pagination',
  title: 'Pagination',
  note: 'Angkanya diam di tempat waktu halamannya ganti, jadi Berikutnya bisa ditekan berkali-kali tanpa dikejar. Kalau tempatnya sempit, semuanya diringkas jadi 5 dari 12.',
  words: 'av-pagination halaman nomor angka sebelumnya berikutnya prev next paging container query',
  body: `<div class="stage playground av-enter"><div class="view"><p role="status"></p><div class="place"></div></div>
      <div class="tools">${slider('page-total', 'Jumlah halaman', 1, 40, 1, 12)}${slider('page-width', 'Lebar tempatnya', 260, 620, 10, 620)}</div></div>
    ${code('', 'kode Pagination', 'pagination.css')}
    ${guide(
      'Isinya panjang dan orang perlu balik ke tempat yang sama, misalnya daftar resep atau riwayat pesanan. Tiap halaman punya alamat sendiri.',
      'Isinya cukup di satu halaman, atau urutannya nggak penting. Buat itu, satu tombol Muat lagi lebih gampang.',
      'Orang menekan Berikutnya sambil melihat isinya, bukan tombolnya. Kalau tombolnya bergeser, tekanan kedua bisa kena yang lain.',
    )}`,
  start(root) {
    const [stage, place, snippet] = [find('.stage', root), find('.place', root), find('.code code', root)];
    const outputs = stage.querySelectorAll('output');
    let [now, total] = [5, 12];

    const draw = () => {
      snippet.textContent = place.innerHTML = pagination(now, total);
      find('[role=status]', stage).textContent = `Resep ${(now - 1) * PER_PAGE + 1} sampai ${now * PER_PAGE} dari ${total * PER_PAGE}`;
    };

    live(find('.tools', stage), value => {
      total = Number(value('page-total'));
      now = Math.min(now, total);
      place.style.width = `${value('page-width')}px`;
      [`${total}`, `${value('page-width')}px`].forEach((text, i) => (outputs[i].textContent = text));
      draw();
    });

    place.addEventListener('click', event => {
      const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
      if (!link) return;
      event.preventDefault();
      now = Number(new URL(link.href).searchParams.get('halaman'));
      const name = link.getAttribute('aria-label');
      draw();
      // Every link is new now. The focus goes back to the same one, or else to the current page, or to the arrow that still works.
      // Ask first which of them is on screen: Safari would focus one that the container query is about to hide, and then lose it.
      [`[aria-label="${name}"][href]`, '[aria-current]', '[aria-label][href]']
        .map(same => place.querySelector<HTMLElement>(same))
        .find(same => same?.getClientRects().length)
        ?.focus();
    });
  },
};
