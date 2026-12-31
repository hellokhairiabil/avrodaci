import '../../../src/components/input.css';
import '../../../src/components/meter.css';
import type { Chapter } from '.';
import { each, icon, md } from '../page';
import guides from '../../../src/guides.json';

/** The words of each rule are in src/guides.json, so dist/AGENTS.md says the same. Here are only the pictures. */
interface Example {
  yes: string;
  no: string;
}

const button = (label: string, look = '') => `<span class="av-button ${look}">${label}</span>`;
const meter = (look = '') => `<span class="av-meter ${look}" style="--av-meter: 92%"></span>`;
const field = (label: string, value: string, note = '', wrong = false) =>
  `<span class="av-field">${label ? `<span class="label">${label}</span>` : ''}<span class="av-input"${wrong ? ' data-wrong' : ''}>${value}</span>${note ? `<span class="note"${wrong ? ' data-wrong' : ''}>${note}</span>` : ''}</span>`;

const PRINCIPLES: Record<keyof typeof guides.guidelines.principles, Example> = {
  'role-names': {
    yes: '<code>var(--av-action-bg)</code>',
    no: '<code>#4fc098</code>',
  },
  'light': {
    yes: '<i class="box"></i>',
    no: '<i class="box upside"></i>',
  },
  'spacing': {
    yes: '<code>var(--av-space-4)</code>',
    no: '<code>margin: 17px</code>',
  },
};

const EVERYONE: Record<keyof typeof guides.guidelines.accessibility, Example> = {
  'second-sign': {
    yes: meter('av-meter--danger'),
    no: `<span class="plain">${meter()}</span>`,
  },
  'contrast': {
    yes: '<span style="color: var(--av-text-muted)">Dikirim besok</span>',
    no: '<span style="color: var(--av-border-control); opacity: 0.55">Dikirim besok</span>',
  },
  'tap-target': {
    yes: `<span class="zone">${button('Simpan', 'av-button--sm')}</span>`,
    no: `<span class="zone tight">${button('Simpan', 'av-button--sm')}</span>`,
  },
  'focus': {
    yes: button('Simpan', 'av-button--outline ringed'),
    no: button('Simpan', 'av-button--outline'),
  },
};

const WORDS: Record<keyof typeof guides.guidelines['ux-writing'], Example> = {
  'button-result': {
    yes: button('Hapus foto'),
    no: button('OK'),
  },
  'error-fix': {
    yes: field('Nomor HP', '0812 3456', 'Kurang 3 angka lagi.', true),
    no: field('Nomor HP', '0812 3456', 'Input tidak valid.', true),
  },
  'label-above': {
    yes: field('Nama toko', 'Kedai Embun'),
    no: field('', '<span style="color: var(--av-text-muted)">Nama toko</span>'),
  },
  'validate-after': {
    yes: field('Email', 'sari@kedai'),
    no: field('Email', 'sari@kedai', 'Emailnya belum lengkap.', true),
  },
};

/** The examples are pictures of an interface. Nobody can press them, and the sentence next to them says it all. */
const list = (rules: Record<string, { rule: string; why: string }>, examples: Record<string, Example>) => `<ul class="rules">${each(
  Object.entries(rules),
  ([id, { rule, why }]) => `<li class="av-enter"><div><h4>${rule}</h4><p>${md(why)}</p></div>
    <div class="examples" aria-hidden="true"><div>${examples[id].yes}<b>${icon('check')}Do</b></div><div data-no>${examples[id].no}<b>${icon('cross')}Don't</b></div></div></li>`,
)}</ul>`;

export const guidelines: Chapter = {
  id: 'guidelines',
  title: 'Guidelines',
  note: 'Token dan component aja belum cukup. Ini kebiasaan yang bikin hasilnya tetap satu keluarga, lengkap sama alasannya.',
  look: 'rules',
  sections: [
    {
      id: 'principles',
      title: 'Principles',
      note: 'Tiga kebiasaan yang dipakai di semua chapter sebelum ini.',
      words: 'guidelines principles token semantik cahaya konsisten prinsip aturan',
      body: list(guides.guidelines.principles, PRINCIPLES),
    },
    {
      id: 'accessibility',
      title: 'Accessibility',
      note: 'Bukan tambahan di akhir. Kebanyakan sudah di-handle token-nya, sisanya tinggal jangan dirusak.',
      words: 'aksesibilitas accessibility a11y kontras fokus keyboard sentuh buta warna',
      body: list(guides.guidelines.accessibility, EVERYONE),
    },
    {
      id: 'ux-writing',
      title: 'UX writing',
      note: 'Teks juga bagian dari design. Pendek, jelas, dan langsung bisa ditindaklanjuti.',
      words: 'copywriting tulisan label error validasi formulir tombol kata-kata',
      body: list(guides.guidelines['ux-writing'], WORDS),
    },
  ],
};
