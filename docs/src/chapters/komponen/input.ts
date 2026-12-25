import type { Section } from '..';
import '../../../../src/components/input.css';
import { code } from '../../copy';
import { choice, find, guide, icon, live, toggle } from '../../page';
import './input.css';

export const order = 5;

type State = '' | 'invalid' | 'readonly' | 'disabled';
type Example = { text?: string; note: string };

const LONG = 'Tehnya jangan terlalu manis, esnya dipisah, sama minta sedotan dua karena diminum berdua.';

/** An error says how to fix it. The other notes say what the field is for, or why it is closed. */
const FIELDS: Record<string, { id: string; label: string; placeholder: string; states: Record<State, Example> }> = {
  input: {
    id: 'email',
    label: 'Email',
    placeholder: 'nama@kedaiteh.example',
    states: {
      '': { note: 'Dipakai buat masuk.' },
      invalid: { text: 'sari@kedaiteh', note: 'Alamatnya belum lengkap. Contohnya sari@kedaiteh.example.' },
      readonly: { text: 'sari@kedaiteh.example', note: 'Gantinya di halaman Akun. Di sini cuma bisa disalin.' },
      disabled: { note: 'Bisa diisi setelah kamu pilih kirim nota.' },
    },
  },
  textarea: {
    id: 'catatan',
    label: 'Catatan',
    placeholder: 'Gulanya dikit aja',
    states: {
      '': { note: 'Dibaca orang yang menyiapkan pesananmu.' },
      invalid: { text: LONG, note: `Maksimal 80 huruf, ini ${LONG.length}. Buang ${LONG.length - 80} huruf.` },
      readonly: { text: 'Gulanya dikit aja.', note: 'Pesananmu sudah dibuat, jadi catatannya nggak bisa diganti.' },
      disabled: { note: 'Bisa diisi setelah kamu pilih minuman.' },
    },
  },
};

const field = (kind: string, state: State) => {
  const { id, label, placeholder, states } = FIELDS[kind];
  const { text = '', note } = states[state];
  const attributes = `class="av-input" id="${id}" ${kind === 'input' ? 'type="email"' : 'rows="3"'} aria-describedby="${id}-note" placeholder="${placeholder}"${state && ` ${state === 'invalid' ? 'aria-invalid="true"' : state}`}`;
  return `<div class="av-field">
  <label for="${id}">${label}</label>
  ${kind === 'input' ? `<input ${attributes}${text && ` value="${text}"`} />` : `<textarea ${attributes}>${text}</textarea>`}
  <p class="av-field__note" id="${id}-note">${note}</p>
</div>`;
};

const search = (hint: boolean, off: boolean) => `<label class="av-search">
  ${icon('search')}
  <input class="av-input" type="search" aria-label="Cari teh" placeholder="Cari teh"${off ? ' disabled' : ''} />${hint ? '\n  <kbd>/</kbd>' : ''}
</label>`;

export const section: Section = {
  id: 'input',
  title: 'Input',
  note: 'Kotak buat mengetik, termasuk pencarian. Kalau isinya salah, tepinya menebal dan catatannya bilang harus diapakan.',
  words: 'av-input av-field av-search field textarea form kolom isian pencarian search placeholder error salah readonly disabled',
  body: `<div class="stage playground av-enter"><div class="view"></div>
      <div class="tools">${choice('field-kind', 'Jenis', { input: 'Satu baris', textarea: 'Banyak baris' })}${choice('field-state', 'Keadaan', { '': 'Biasa', invalid: 'Salah', readonly: 'Baca saja', disabled: 'Mati' })}</div></div>
    ${code('', 'kode Input', 'input.css')}
    <div class="stage playground av-enter"><div class="view"><div></div><p></p></div>
      <div class="tools">${toggle('search-hint', 'Petunjuk tombol', true)}${toggle('search-off', 'Mati')}</div></div>
    ${code('', 'kode Search', 'input.css')}
    ${guide(
      'Jawabannya harus diketik: nama, alamat, catatan. Pakai Search kalau yang diketik buat mencari sesuatu.',
      'Pilihannya cuma beberapa. Tampilkan saja semuanya, jadi orang tinggal menekan. Contoh isian juga jangan dijadikan label, karena hilang begitu orang mulai mengetik.',
      'Merah saja nggak cukup, karena nggak semua orang bisa membedakannya. Jadi tepinya ikut menebal, ada ikonnya, dan catatannya bilang cara membetulkannya.',
    )}`,
  start(root) {
    const [fields, searches] = root.querySelectorAll<HTMLElement>('.stage');
    const [fieldCode, searchCode] = root.querySelectorAll('.code code');
    // Only the controls are watched, not the example. Otherwise it would start over at every letter people type in it.
    live(find('.tools', fields), value => {
      fieldCode.textContent = find('.view', fields).innerHTML = field(value('field-kind'), value('field-state') as State);
    });
    live(find('.tools', searches), (_, has) => {
      const off = has('search-off');
      searchCode.textContent = find('.view > div', searches).innerHTML = search(has('search-hint'), off);
      find('.view > p', searches).textContent = off ? 'Selama mati, petunjuknya ikut hilang.' : 'Ketik sesuatu. Tombol hapusnya baru muncul setelah ada isinya.';
    });

    // The hint has to be true. The key only counts while the search is on screen, and not while people type somewhere else.
    document.addEventListener('keydown', event => {
      const input = root.querySelector<HTMLInputElement>('.av-search:has(kbd) input:enabled');
      const typing = (event.target as Element).closest('input:not([type=radio], [type=checkbox], [type=range]), textarea, [contenteditable]');
      if (event.key !== '/' || typing || !input) return;
      const { top, bottom } = input.getBoundingClientRect();
      if (top < 0 || bottom > innerHeight) return;
      event.preventDefault();
      input.focus();
    });
  },
};
