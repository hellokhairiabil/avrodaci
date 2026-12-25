import '../../../src/components/input.css';
import '../../../src/components/meter.css';
import type { Chapter } from '.';
import { each, icon } from '../page';

interface Rule {
  rule: string;
  why: string;
  yes: string;
  no: string;
}

const button = (label: string, look = '') => `<span class="av-button ${look}">${label}</span>`;
const meter = (look = '') => `<span class="av-meter ${look}" style="--av-meter: 92%"></span>`;
const field = (label: string, value: string, note = '', wrong = false) =>
  `<span class="av-field">${label ? `<span class="label">${label}</span>` : ''}<span class="av-input"${wrong ? ' data-wrong' : ''}>${value}</span>${note ? `<span class="note"${wrong ? ' data-wrong' : ''}>${note}</span>` : ''}</span>`;

const PRINCIPLES: Rule[] = [
  {
    rule: 'Pakai nama role, bukan nama warna',
    why: 'Ganti tema jadi cukup dari satu file. Kalau di code-nya tertulis hex, warnanya nyangkut di situ selamanya.',
    yes: '<code>var(--av-action-bg)</code>',
    no: '<code>#4fc098</code>',
  },
  {
    rule: 'Cahayanya selalu dari atas',
    why: 'Semua elemen jadi kelihatan ada di ruangan yang sama. Satu shadow yang arahnya beda langsung terasa aneh.',
    yes: '<i class="box"></i>',
    no: '<i class="box upside"></i>',
  },
  {
    rule: 'Pakai spacing yang sudah ada',
    why: 'Delapan step sudah cukup. Kalau tiap layar punya angkanya sendiri, nggak ada dua layar yang kelihatan konsisten.',
    yes: '<code>var(--av-space-4)</code>',
    no: '<code>margin: 17px</code>',
  },
];

const EVERYONE: Rule[] = [
  {
    rule: 'Jangan andalkan warna aja',
    why: 'Sebagian orang susah membedakan merah dan hijau. Selalu kasih tanda kedua: border, teks, atau icon.',
    yes: meter('av-meter--danger'),
    no: `<span class="plain">${meter()}</span>`,
  },
  {
    rule: 'Kontras teks minimal 4,5, border penting minimal 3',
    why: 'Di bawah itu, teksnya hilang begitu layar HP-nya kena matahari.',
    yes: '<span style="color: var(--av-text-muted)">Dikirim besok</span>',
    no: '<span style="color: var(--av-border-control); opacity: 0.55">Dikirim besok</span>',
  },
  {
    rule: 'Tap target minimal 44px',
    why: 'Ujung jari jauh lebih besar dari kursor. Button-nya boleh kelihatan lebih kecil, asal tap area-nya tetap segitu.',
    yes: `<span class="zone">${button('Simpan', 'av-button--sm')}</span>`,
    no: `<span class="zone tight">${button('Simpan', 'av-button--sm')}</span>`,
  },
  {
    rule: 'Focus ring harus selalu kelihatan',
    why: 'Buat orang yang pakai keyboard, cuma itu petunjuk mereka lagi ada di mana.',
    yes: button('Simpan', 'av-button--outline ringed'),
    no: button('Simpan', 'av-button--outline'),
  },
];

const WORDS: Rule[] = [
  {
    rule: 'Button menyebut hasilnya',
    why: 'Banyak orang cuma baca button-nya, bukan teks di atasnya.',
    yes: button('Hapus foto'),
    no: button('OK'),
  },
  {
    rule: 'Error message bilang cara membetulkannya',
    why: 'Kalau ada yang salah, orang sudah lihat sendiri. Yang mereka butuhkan langkah berikutnya.',
    yes: field('Nomor HP', '0812 3456', 'Kurang 3 angka lagi.', true),
    no: field('Nomor HP', '0812 3456', 'Input tidak valid.', true),
  },
  {
    rule: 'Label di atas field, bukan di dalamnya',
    why: 'Placeholder hilang begitu orang mulai ngetik, dan mereka lupa field itu buat apa.',
    yes: field('Nama toko', 'Kedai Embun'),
    no: field('', '<span style="color: var(--av-text-muted)">Nama toko</span>'),
  },
  {
    rule: 'Validasi sesudah orang selesai ngetik',
    why: 'Email selalu salah sebelum huruf terakhirnya. Ditegur di tengah jalan cuma bikin orang berhenti.',
    yes: field('Email', 'sari@kedai'),
    no: field('Email', 'sari@kedai', 'Emailnya belum lengkap.', true),
  },
];

/** The examples are pictures of an interface. Nobody can press them, and the sentence next to them says it all. */
const list = (rules: Rule[]) => `<ul class="rules">${each(
  rules,
  ({ rule, why, yes, no }) => `<li class="av-enter"><div><h4>${rule}</h4><p>${why}</p></div>
    <div class="examples" aria-hidden="true"><div>${yes}<b>${icon('check')}Do</b></div><div data-no>${no}<b>${icon('cross')}Don't</b></div></div></li>`,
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
      body: list(PRINCIPLES),
    },
    {
      id: 'accessibility',
      title: 'Accessibility',
      note: 'Bukan tambahan di akhir. Kebanyakan sudah di-handle token-nya, sisanya tinggal jangan dirusak.',
      words: 'aksesibilitas accessibility a11y kontras fokus keyboard sentuh buta warna',
      body: list(EVERYONE),
    },
    {
      id: 'ux-writing',
      title: 'UX writing',
      note: 'Teks juga bagian dari design. Pendek, jelas, dan langsung bisa ditindaklanjuti.',
      words: 'copywriting tulisan label error validasi formulir tombol kata-kata',
      body: list(WORDS),
    },
  ],
};
