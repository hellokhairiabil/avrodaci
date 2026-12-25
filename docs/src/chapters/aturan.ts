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
    rule: 'Panggil tugasnya, bukan warnanya',
    why: 'Temanya bisa diganti cukup dari satu file. Kalau di kodenya tertulis "jade", warnanya nyangkut di situ selamanya.',
    yes: '<code>var(--av-action-bg)</code>',
    no: '<code>#4fc098</code>',
  },
  {
    rule: 'Cahayanya selalu dari atas',
    why: 'Semua benda jadi kelihatan ada di ruangan yang sama. Satu bayangan yang arahnya beda langsung terasa aneh.',
    yes: '<i class="box"></i>',
    no: '<i class="box upside"></i>',
  },
  {
    rule: 'Pilih dari yang ada, jangan bikin ukuran baru',
    why: 'Delapan jarak sudah cukup. Kalau tiap layar punya angkanya sendiri, nggak ada dua layar yang kelihatan sekeluarga.',
    yes: '<code>var(--av-space-4)</code>',
    no: '<code>margin: 17px</code>',
  },
];

const EVERYONE: Rule[] = [
  {
    rule: 'Warna nggak pernah kerja sendirian',
    why: 'Sebagian orang susah membedakan merah dan hijau. Selalu ada tanda kedua: garis, teks, atau ikon.',
    yes: meter('av-meter--danger'),
    no: `<span class="plain">${meter()}</span>`,
  },
  {
    rule: 'Teks minimal 4,5, tepi yang penting minimal 3',
    why: 'Itu angka kontras. Di bawah itu, teksnya hilang begitu layar HP-nya kena matahari.',
    yes: '<span style="color: var(--av-text-muted)">Dikirim besok</span>',
    no: '<span style="color: var(--av-border-control); opacity: 0.55">Dikirim besok</span>',
  },
  {
    rule: 'Yang ditekan jari minimal 44px',
    why: 'Jari jauh lebih besar dari kursor. Tombolnya boleh kelihatan lebih kecil, asal area tekannya tetap segitu.',
    yes: `<span class="zone">${button('Simpan', 'av-button--sm')}</span>`,
    no: `<span class="zone tight">${button('Simpan', 'av-button--sm')}</span>`,
  },
  {
    rule: 'Yang sedang dipilih keyboard harus kelihatan',
    why: 'Buat orang yang nggak pakai mouse, cincin itu satu-satunya petunjuk mereka lagi ada di mana.',
    yes: button('Simpan', 'av-button--outline ringed'),
    no: button('Simpan', 'av-button--outline'),
  },
];

const WORDS: Rule[] = [
  {
    rule: 'Tombol menyebut apa yang terjadi',
    why: 'Banyak orang cuma membaca tombolnya, bukan teks di atasnya.',
    yes: button('Hapus foto'),
    no: button('OK'),
  },
  {
    rule: 'Pesan salah bilang cara membetulkannya',
    why: 'Bahwa ada yang salah, orang sudah lihat sendiri. Yang mereka butuhkan langkah berikutnya.',
    yes: field('Nomor HP', '0812 3456', 'Kurang 3 angka lagi.', true),
    no: field('Nomor HP', '0812 3456', 'Input tidak valid.', true),
  },
  {
    rule: 'Labelnya di atas kotak, bukan di dalamnya',
    why: 'Teks di dalam kotak hilang begitu orang mulai mengetik, dan mereka lupa kotak itu buat apa.',
    yes: field('Nama toko', 'Kedai Embun'),
    no: field('', '<span style="color: var(--av-text-muted)">Nama toko</span>'),
  },
  {
    rule: 'Bilang salah sesudah selesai mengetik',
    why: 'Email selalu salah sebelum huruf terakhirnya. Menegur di tengah jalan cuma bikin orang berhenti.',
    yes: field('Email', 'sari@kedai'),
    no: field('Email', 'sari@kedai', 'Emailnya belum lengkap.', true),
  },
];

/** The examples are pictures of an interface. Nobody can press them, and the sentence next to them says it all. */
const list = (rules: Rule[]) => `<ul class="rules">${each(
  rules,
  ({ rule, why, yes, no }) => `<li class="av-enter"><div><h4>${rule}</h4><p>${why}</p></div>
    <div class="examples" aria-hidden="true"><div>${yes}<b>${icon('check')}Begini</b></div><div data-no>${no}<b>${icon('cross')}Jangan</b></div></div></li>`,
)}</ul>`;

export const guidelines: Chapter = {
  id: 'aturan',
  title: 'Aturan',
  note: 'Token dan komponen saja belum cukup. Ini kebiasaan yang bikin hasilnya tetap satu keluarga, dan alasannya.',
  look: 'rules',
  sections: [
    {
      id: 'prinsip',
      title: 'Prinsip',
      note: 'Tiga kebiasaan yang dipakai di semua bagian sebelum ini.',
      words: 'guidelines principles token semantik cahaya konsisten',
      body: list(PRINCIPLES),
    },
    {
      id: 'buat-semua-orang',
      title: 'Buat semua orang',
      note: 'Bukan tambahan di akhir. Kebanyakan sudah diurus tokennya, sisanya tinggal jangan dirusak.',
      words: 'aksesibilitas accessibility a11y kontras fokus keyboard sentuh buta warna',
      body: list(EVERYONE),
    },
    {
      id: 'kata-kata',
      title: 'Kata-kata',
      note: 'Teks juga bagian dari desainnya. Pendek, jelas, dan langsung bisa ditindaklanjuti.',
      words: 'copywriting tulisan label error validasi formulir tombol',
      body: list(WORDS),
    },
  ],
};
