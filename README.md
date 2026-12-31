# AVRODACI

Design system umum: token, component, dan guidelines-nya. Nggak terikat framework, jadi bisa dipakai di HTML polos, React, atau Stencil.

**Docs:** [avrodaci.hello-khairiabil.workers.dev](https://avrodaci.hello-khairiabil.workers.dev)

[![Landing page situs docs AVRODACI](.github/cover.webp)](https://avrodaci.hello-khairiabil.workers.dev)

**Version 0.1.0-alpha.2.** Nama token masih bisa berubah sampai 0.1.0.

## Quick start

Copy `dist/tokens.css`, folder `fonts/`, dan component yang kamu butuhkan dari `src/components/`.

```html
<link rel="stylesheet" href="fonts/fonts.css" />
<link rel="stylesheet" href="tokens.css" />
<link rel="stylesheet" href="button.css" />

<style>
  body {
    background: var(--av-canvas);
    color: var(--av-text);
    font-family: var(--av-font-body);
  }
</style>

<button class="av-button">Simpan</button>
<button class="av-button av-button--outline">Batal</button>
```

**Pakai AI agent?** Suruh dia baca [`dist/AGENTS.md`](dist/AGENTS.md) dulu. Isinya aturan pakai yang sama kayak di docs.

Yang sudah ada: Badge, Button, Card, Input (termasuk Search), Meter, Nav, Pagination, dan Tooltip. Variant, size, dan state lainnya ditulis di awal tiap file.

Semua style-nya ada di dalam `@layer`, jadi CSS project-mu yang di luar `@layer` selalu menang. Kalau button-nya kelihatan polos, biasanya ada CSS reset yang ikut menang.

### Ganti tema

Default-nya Matcha Dew. Buat ganti, pasang satu attribute di `<html>`, atau di section mana pun:

```html
<html data-av-theme="tactile">
```

### Motion

Ada dua. **Enter:** konten fade in sambil naik. **Grow:** warna baru mulai dari titik yang ditekan. Copy `src/motion.css` dan `src/motion.js`.

```html
<link rel="stylesheet" href="motion.css" />

<h2 class="av-enter">Title</h2>
<p class="av-enter">Description</p>

<script type="module">
  import { enter, grow } from './motion.js';

  enter();

  const button = document.querySelector('#theme');
  button.addEventListener('click', event =>
    grow(() => document.documentElement.setAttribute('data-av-theme', 'tactile'), event),
  );
</script>
```

Enter mulai begitu bagian atas kontennya naik 12% dari bawah layar, sekali aja. Angkanya bisa diubah di awal `motion.js`. Yang sudah ada di layar waktu halamannya dibuka langsung main. Kalau JavaScript-nya gagal dimuat, kontennya tetap muncul.

## Guidelines

1. **Pakai nama role, bukan nama warna.** Tulis `--av-action-bg`, bukan "jade". Warna mentah nggak di-export ke CSS, jadi nggak bisa salah ambil.
2. **Tiap warna teks punya daftar background yang boleh.** Daftarnya di `on`, dan kontrasnya dites di semua tema.
3. **Tiap token punya alasan.** Build berhenti kalau `why` kosong.

Kalau reduced motion aktif di device-nya, semua token durasi otomatis jadi 0. Aturan lengkapnya ada di docs dan di [`dist/AGENTS.md`](dist/AGENTS.md).

## Isi repo

| Folder | Isinya |
|---|---|
| `tokens/semantic.json` | Semua token yang boleh dipakai: buat apa, kenapa, dan boleh di atas warna apa |
| `tokens/primitive.json` | Warna mentah. Yang nggak ada di palette aslinya ditandai `derived`, lengkap dengan alasannya |
| `themes/` | Satu file per tema, isinya memasangkan role ke warna |
| `src/components/` | Satu file CSS per component. Cuma Tooltip yang butuh sedikit JavaScript, buat Escape |
| `src/motion.css`, `src/motion.js` | Enter dan grow |
| `src/guides.json` | Aturan pakai: kapan, jangan kapan, kenapa. Dibaca docs dan `dist/AGENTS.md` |
| `logo/` | Logo AVRODACI, enam versi |
| `fonts/` | Mona Sans dan Archivo, dengan lisensinya |
| `docs/` | Situs docs. Isinya dibaca langsung dari folder lain di tabel ini |
| `dist/` | Hasil build. Jangan diedit langsung |

## Nambah tema

1. Taruh warnanya di `tokens/primitive.json`.
2. Copy `themes/matcha.json`, lalu ganti isinya.
3. Jalankan `npm run build`, lalu `npm test`.

Kalau ada token yang lupa diisi atau salah ketik, build berhenti dan menyebut tempatnya. Kalau teksnya susah dibaca, test-nya gagal.

## Development

```bash
npm install
npx playwright install chromium webkit   # sekali aja, buat test di browser
npm run docs                             # buka situs docs-nya
npm run build                            # tokens/ dan themes/ jadi dist/
npm test                                 # atau npm run test:unit, tanpa browser
```

## Lisensi font

[Mona Sans](https://github.com/github/mona-sans) dan [Archivo](https://github.com/Omnibus-Type/Archivo) memakai SIL Open Font License 1.1.

File Mona Sans di sini asli dari GitHub (v2.0.27), 137KB. Lisensinya melarang nama "Mona" dipakai di versi yang diubah, jadi filenya nggak dipangkas. Archivo nggak punya aturan itu, jadi yang dipakai versi huruf Latin aja dari Fontsource 5.3.1, 35KB.
