import type { Chapter } from '.';
import { growLayer } from '../motion';
import { choice, comma, each, find, icon, middleOf, swatches } from '../page';
import { changeTheme, contrast, onTheme, palette, readable, rules, themeId, themeIds, themes, token, type ThemeId } from '../theme';

const GROUPS: Record<string, string[]> = {
  latar: ['canvas', 'surface', 'surface-hover', 'highlight-bg', 'inverse-bg', 'disabled-bg', 'glow'],
  teks: ['text', 'text-muted', 'text-accent', 'danger', 'highlight-text', 'inverse-text', 'disabled-text'],
  tombol: ['action-bg', 'action-bg-hover', 'action-bg-active', 'action-text', 'action-border', 'action-sheen'],
  garis: ['border', 'border-control', 'focus-ring'],
};

/** Copies on press, the same as every copy button. */
const chip = (name: string, hex: string) => `<button type="button" class="chip copy" data-copy="${hex}" aria-label="Salin ${name}, ${hex}"><b>${name}</b><span>${hex}</span>${icon('copy')}${icon('check')}</button>`;

const verdict = (label: string, passes: boolean) =>
  `<li data-ok="${passes}">${icon(passes ? 'check' : 'cross')}<span>${label}</span><b>${passes ? 'Kebaca' : 'Susah dibaca'}</b></li>`;

export const colour: Chapter = {
  id: 'warna',
  title: 'Warna',
  note: 'Empat warna dari satu gambar matcha. Sisanya turunan, dan tiap turunan ada alasannya.',
  look: 'leaf',
  sections: [
    {
      id: 'palet',
      title: 'Palet',
      note: 'Warna mentahnya. Nama-nama ini nggak ikut keluar ke CSS, jadi yang dipakai selalu nama perannya.',
      words: 'hex kode matcha dew jade mint lime',
      body: '<div class="palette"></div>',
      start(root) {
        const box = find('.palette', root);
        let first = 'av-enter';
        onTheme(() => {
          const [own, derived] = [palette().filter(colour => !colour.derived), palette().filter(colour => colour.derived)];
          const paint = ({ name, value }: { name: string; value: string }) => `style="--c: ${value}; --on: ${readable(value)}">${chip(name, value)}`;
          box.innerHTML = `<ul class="own" data-count="${own.length}">${each(own, colour => `<li class="${first}" ${paint(colour)}</li>`)}</ul>
            <h4 class="${first}">Turunannya</h4>
            <ul class="derived">${each(derived, colour => `<li class="${first}" ${paint(colour)}<p>${colour.derived}</p></li>`)}</ul>`;
          first = '';
        });
      },
    },
    {
      id: 'peran',
      title: 'Peran',
      note: 'Pilih warna dari tugasnya. Nama yang sama jalan di semua tema, dan kontras tiap pasangannya dites.',
      words: 'token css variable canvas surface teks tombol garis border action highlight inverse danger',
      body: `<div class="av-enter">${choice('role-group', 'Kelompok', { latar: 'Latar', teks: 'Teks', tombol: 'Tombol', garis: 'Garis' })}</div><ul class="roles"></ul>`,
      start(root) {
        const list = find('.roles', root);
        const draw = () => {
          const { value } = find<HTMLInputElement>('[name=role-group]:checked', root);
          list.innerHTML = each(GROUPS[value], (name, i) => {
            const css = `var(--av-${name})`;
            return `<li class="av-enter" style="--av-order: ${i}"><button type="button" class="copy" data-copy="${css}">
              <i style="background: ${css}"></i><b>--av-${name}</b><span>${rules[name].use}</span><small>${rules[name].why}</small>${icon('copy')}${icon('check')}</button></li>`;
          });
        };
        draw();
        root.addEventListener('change', draw);
      },
    },
    {
      id: 'cek-pasangan',
      title: 'Cek pasangan',
      note: 'Pilih latar dan teksnya. Rumus kontrasnya sama persis dengan yang dipakai di tes.',
      words: 'kontras contrast wcag aksesibilitas checker pairing',
      body: `<div class="stage pair av-enter"><div class="view"></div><div class="tools">
          <div class="pickers"></div>
          <button type="button" class="av-button av-button--outline" data-swap>${icon('swap')}Tukar warnanya</button>
          <div class="score" role="status"><strong></strong><ul></ul></div></div></div>`,
      start(root) {
        const [view, pickers, score] = [find('.view', root), find('.pickers', root), find('.score', root)];
        const colours = () => Object.fromEntries(palette().map(({ name, value }) => [name, value]));
        const nameOf = (hex: string) => palette().find(({ value }) => value === hex)!.name;
        let pair = { bg: '', text: '' };

        const draw = (from?: Element) => {
          const [bg, text] = [colours()[pair.bg], colours()[pair.text]];
          const layer = document.createElement('div');
          layer.className = 'layer';
          layer.style.cssText = `background: ${bg}; color: ${text}`;
          layer.innerHTML = '<p>Matcha dingin, gula sedikit.</p><p>Kalimat panjang ini buat mengecek apakah teksnya nyaman dibaca di layar HP, bukan cuma di judul.</p>';
          if (from) growLayer(view, layer, middleOf(from));
          else view.replaceChildren(layer);

          const ratio = contrast(bg, text);
          find('strong', score).textContent = comma(Math.floor(ratio * 100) / 100, 2);
          find('ul', score).innerHTML = verdict('Teks isi, butuh 4,5', ratio >= 4.5) + verdict('Judul besar, butuh 3', ratio >= 3);
        };
        const drawPickers = () => {
          pickers.innerHTML = swatches('pair-bg', 'Latar', colours(), pair.bg) + swatches('pair-text', 'Teks', colours(), pair.text);
        };

        onTheme(() => {
          pair = { bg: nameOf(token('inverse-bg')), text: nameOf(token('highlight-bg')) };
          drawPickers();
          draw();
        });
        pickers.addEventListener('change', event => {
          const input = event.target as HTMLInputElement;
          pair[input.name === 'pair-bg' ? 'bg' : 'text'] = input.value;
          pickers.querySelectorAll('output').forEach((output, i) => (output.textContent = [pair.bg, pair.text][i]));
          draw(input);
        });
        find('[data-swap]', root).addEventListener('click', event => {
          pair = { bg: pair.text, text: pair.bg };
          drawPickers();
          draw(event.currentTarget as Element);
        });
      },
    },
    {
      id: 'tema',
      title: 'Tema',
      note: 'Satu atribut, dan semua token ikut berganti. Bisa dipasang di seluruh halaman atau di satu kotak saja.',
      words: 'theme matcha tactile data-av-theme ganti',
      body: `<ul class="themes">${each(
        themeIds,
        id => `<li class="av-enter"><article class="stage" data-av-theme="${id}">
          <h4>${themes[id].label}</h4><p>${themes[id].note}</p>
          <div class="row"><span class="av-button" aria-hidden="true">Simpan</span><span class="av-button av-button--outline" aria-hidden="true">Batal</span><mark>Aktif</mark></div>
          <button type="button" class="av-button av-button--outline" data-theme-pick="${id}">Pakai di halaman ini</button></article></li>`,
      )}</ul>`,
      start(root) {
        const buttons = root.querySelectorAll<HTMLButtonElement>('[data-theme-pick]');
        onTheme(() =>
          buttons.forEach(button => {
            const on = button.dataset.themePick === themeId();
            button.setAttribute('aria-pressed', `${on}`);
            button.textContent = on ? 'Sedang dipakai' : 'Pakai di halaman ini';
          }),
        );
        buttons.forEach(button => button.addEventListener('click', event => changeTheme(button.dataset.themePick as ThemeId, event)));
      },
    },
  ],
};
