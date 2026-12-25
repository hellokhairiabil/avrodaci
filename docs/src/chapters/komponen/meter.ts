import type { Section } from '..';
import { code } from '../../copy';
import { find, guide, live, slider, toggle } from '../../page';
import '../../../../src/components/meter.css';
import './meter.css';

export const order = 4;

const LIMIT = 10;
const number = (value: number) => `${value}`.replace('.', ',');

function draw(used: number, withText: boolean) {
  const share = Math.round((used / LIMIT) * 100);
  const amount = `${number(used)} dari ${LIMIT} GB${share > 100 ? ', kelebihan' : share >= 90 ? ', hampir penuh' : ''}`;
  const bar = `<div class="av-meter${share >= 90 ? ' av-meter--danger' : ''}" role="meter" ${withText ? 'aria-labelledby="ruang"' : 'aria-label="Penyimpanan"'}
  aria-valuemin="0" aria-valuemax="${LIMIT}" aria-valuenow="${Math.min(used, LIMIT)}" aria-valuetext="${amount}"
  style="--av-meter: ${share}%"></div>`;
  if (!withText) return bar;
  return `<div class="av-meter-group">
  <span class="av-meter__label" id="ruang">Penyimpanan</span>
  <span class="av-meter__value">${amount}</span>
  ${bar.replaceAll('\n', '\n  ')}
</div>`;
}

/** Puts new values into what is already on screen. A new bar would start over instead of moving. */
function update(view: HTMLElement, html: string) {
  const next = document.createElement('div');
  next.innerHTML = html;
  const [old, fresh] = [view, next].map(element => [...element.querySelectorAll('*')]);
  if (old.length !== fresh.length) view.innerHTML = html;
  else
    fresh.forEach((element, i) => {
      for (const { name, value } of element.attributes) old[i].setAttribute(name, value);
      if (!element.childElementCount) old[i].textContent = element.textContent;
    });
}

export const section: Section = {
  id: 'meter',
  title: 'Meter',
  note: 'Seberapa penuh sesuatu yang ada batasnya. Isinya dari bahan yang sama dengan tombol utama.',
  words: 'av-meter bar kuota penyimpanan batas penuh persen danger',
  body: `<div class="stage playground av-enter"><div class="view"></div>
      <div class="tools">${toggle('text', 'Label dan angka', true)}${slider('used', 'Terpakai', 0, 12, 0.1, 6.4)}</div></div>
    ${code('', 'kode Meter', 'meter.css')}
    ${guide(
      'Jumlah dan batasnya sudah pasti: penyimpanan, kuota bulan ini, kursi yang sudah terisi.',
      'Ada yang masih berjalan, misalnya foto yang sedang diunggah. Meter buat jumlah yang diam, bukan buat menunggu.',
      'Merah saja gampang terlewat, jadi waktu hampir penuh isinya juga bergaris. Angkanya tetap ditulis, karena panjang batang cuma bisa dikira-kira.',
    )}`,
  start(root) {
    const [playground, snippet] = [find('.playground', root), find('.code code', root)];
    live(playground, (value, has) => {
      const html = draw(Number(value('used')), has('text'));
      update(find('.view', playground), html);
      snippet.textContent = html;
      find('output', playground).textContent = `${number(Number(value('used')))} GB`;
    });
  },
};
