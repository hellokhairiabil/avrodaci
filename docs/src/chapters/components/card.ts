import type { Section } from '..';
import { code } from '../../copy';
import { find, guide, live, toggle } from '../../page';
import '../../../../src/components/card.css';
import './card.css';

export const order = 3;

// A cup of tea, seen from above. In the colours of the theme, so it needs no file.
const CUP = `
  <svg class="av-card__media" viewBox="0 0 320 180" aria-hidden="true">
    <rect width="320" height="180" fill="var(--av-highlight-bg)"/>
    <rect x="200" y="78" width="54" height="24" rx="12" fill="var(--av-surface)"/>
    <circle cx="160" cy="90" r="62" fill="var(--av-surface)"/>
    <circle cx="160" cy="90" r="50" fill="var(--av-action-bg)"/>
  </svg>`;

export const section: Section = {
  id: 'card',
  title: 'Card',
  note: 'Satu card buat satu hal. Kalau judulnya link, seluruh card-nya bisa ditekan.',
  words: 'av-card kartu kotak link gambar hover naik',
  body: `<div class="stage playground av-enter"><div class="view"></div>
      <div class="tools">${toggle('media', 'Image', true)}${toggle('link', 'Clickable', true)}${toggle('button', 'Button inside')}<output></output></div></div>
    ${code('', 'Card', 'card.css')}
    ${guide(
      'Ada beberapa hal sejenis yang mau dijajarkan, misalnya menu teh atau list project. Satu card cukup satu judul dan satu tujuan.',
      'Isinya cuma satu paragraf. Heading dan spacing sudah cukup buat memisahkannya.',
      'Card yang clickable naik waktu di-hover, card biasa diam. Jadi bedanya kelihatan sebelum ditekan. Screen reader cukup menyebut judulnya, bukan seluruh isi card.',
    )}`,
  start(root) {
    const [playground, snippet] = [find('.playground', root), find('.code code', root)];
    const [view, answer] = [find('.view', playground), find('output', playground)];
    live(playground, (_, has) => {
      const title = has('link') ? '<a class="av-card__link" href="#card">Teh melati</a>' : 'Teh melati';
      const button = has('button') ? '\n  <div><button class="av-button av-button--outline av-button--sm">Simpan</button></div>' : '';
      const card = `<article class="av-card">${has('media') ? CUP : ''}
  <h4 class="av-card__title">${title}</h4>
  <p>Seduh tiga menit, jangan lebih. Enak hangat, enak juga pakai es.</p>${button}
</article>`;
      view.innerHTML = card;
      snippet.textContent = `${button && '<!-- Button-nya butuh button.css juga. -->\n'}${card}`;
      answer.textContent = has('link') ? 'Coba tekan card-nya.' : has('button') ? 'Cuma button-nya yang bisa ditekan.' : 'Card biasa, nggak bisa ditekan.';
    });
    view.addEventListener('click', event => {
      const target = (event.target as Element).closest('a, button');
      if (!target) return;
      event.preventDefault();
      answer.textContent = target.matches('a') ? 'Yang ditekan card-nya.' : 'Yang ditekan button-nya, card-nya nggak ikut.';
    });
  },
};
