import '../../../../src/components/nav.css';
import './nav.css';
import type { Section } from '..';
import { code } from '../../copy';
import { find, guide, live, slider, toggle } from '../../page';

export const order = 8;

// Drawn with the same pen as the icons in page.ts.
const ICONS = {
  home: '<path d="m2.5 7 5.5-4.5L13.5 7v5.5a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1z"/><path d="M6.5 13.5v-4h3v4"/>',
  bag: '<path d="M3 5.5h10l.5 7a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1z"/><path d="M5.5 7.5v-3a2.5 2.5 0 0 1 5 0v3"/>',
  cup: '<path d="M2.5 6H11v3.5a4 4 0 0 1-4 4h-.5a4 4 0 0 1-4-4z"/><path d="M11 7h.8a1.7 1.7 0 0 1 0 3.4H11M5.2 2.2v1.4m3.1-1.4v1.4"/>',
  people: '<circle cx="8" cy="5.3" r="2.8"/><path d="M2.8 13.5a5.3 5.3 0 0 1 10.4 0"/>',
  dials: '<path d="M2.5 5h6.2m3 0h1.8M2.5 11h1.8m3 0h6.2"/><circle cx="10.2" cy="5" r="1.5"/><circle cx="5.8" cy="11" r="1.5"/>',
};
type Icon = keyof typeof ICONS;

const drawn = (name: Icon) => `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

interface Menu {
  here: string;
  open: boolean;
  icons: boolean;
  counts: boolean;
  long: boolean;
}

function menu({ here, open, icons, counts, long }: Menu) {
  const front = (icon?: Icon) => (icons && icon ? drawn(icon) : '');
  const link = (to: string, label: string, icon?: Icon, count = '') =>
    `<a href="${to}"${to === here ? ' aria-current="page"' : ''}>${front(icon)}${label}${counts && count ? ` <span class="av-nav__count">${count}</span>` : ''}</a>`;
  return `<nav class="av-nav" aria-label="Utama">
  ${link('/', 'Beranda', 'home')}
  ${link('/pesanan', long ? 'Pesanan yang belum dikirim' : 'Pesanan', 'bag', '12')}
  <details class="av-nav__group"${open ? ' open' : ''}>
    <summary>${front('cup')}Katalog</summary>
    ${link('/teh', long ? 'Teh hijau, melati, dan oolong' : 'Teh', undefined, '48')}
    ${link('/cangkir', 'Cangkir')}
    ${link('/paket', 'Paket hadiah')}
  </details>
  ${link('/pelanggan', 'Pelanggan', 'people')}
  ${link('/pengaturan', 'Pengaturan', 'dials')}
</nav>`;
}

export const section: Section = {
  id: 'nav',
  title: 'Nav',
  note: 'Menu samping. Klik salah satu: garisnya pindah ke sana, hurufnya menebal, dan teks lainnya diam di tempat.',
  words: 'av-nav menu samping sidebar navigasi navigation grup details aria-current',
  body: `<div class="stage playground av-enter"><div class="view"></div>
      <div class="tools">${toggle('icons', 'Ikon', true)}${toggle('counts', 'Angka', true)}${toggle('long', 'Label panjang')}${slider('width', 'Lebar', 160, 320, 4, 240)}</div></div>
    ${code('', 'kode Nav', 'nav.css')}
    ${guide(
      'Orang bolak-balik di antara banyak halaman, dan perlu tahu lagi ada di mana.',
      'Isinya perintah seperti Simpan atau Hapus. Itu tugas tombol. Kalau halamannya cuma dua atau tiga, link biasa di atas halaman sudah cukup.',
      'Halaman yang terbuka punya tiga tanda: warna, huruf tebal, dan garis di kiri. Jadi tetap kelihatan buat orang yang susah membedakan warna.',
    )}`,
  start(root) {
    const [playground, view, snippet] = [find('.playground', root), find('.view', root), find('.code code', root)];
    const now: Menu = { here: '/pesanan', open: true, icons: true, counts: true, long: false };
    const write = () => (snippet.textContent = menu(now));

    live(playground, (value, has) => {
      Object.assign(now, { icons: has('icons'), counts: has('counts'), long: has('long') });
      view.style.setProperty('--width', `${value('width')}px`);
      find('output', playground).textContent = `${value('width')}px`;
      view.innerHTML = menu(now);
      write();
    });

    // Only the mark moves. Drawing the menu again would leave the bar nothing to slide from.
    view.addEventListener('click', event => {
      const link = (event.target as Element).closest('a');
      if (!link) return;
      event.preventDefault();
      find('[aria-current]', view).removeAttribute('aria-current');
      link.setAttribute('aria-current', 'page');
      now.here = link.getAttribute('href')!;
      write();
    });

    // This event does not bubble, but it can be caught on its way in.
    view.addEventListener(
      'toggle',
      event => {
        now.open = (event.target as HTMLDetailsElement).open;
        write();
      },
      true,
    );
  },
};
