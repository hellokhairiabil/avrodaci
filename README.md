# AVRODACI

Design system umum: token, komponen, dan aturan pakainya. Nggak terikat framework, jadi bisa dipakai di HTML polos, React, atau Stencil.

**Status: 0.1.0-alpha.2.** Nama token masih bisa berubah sampai 0.1.0.

Paling enak dilihat di situs docs-nya: jalankan `npm install`, lalu `npm run docs`.

## Pakai

Copy `dist/tokens.css`, folder `fonts/`, dan komponen yang kamu butuhkan dari `src/components/`.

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

Yang sudah ada: Badge, Button, Card, Input (termasuk pencarian), Meter, Nav, Pagination, dan Tooltip. Varian, ukuran, dan keadaan lainnya ditulis di awal tiap file komponen.

### Gerakan

Ada dua: konten yang masuk waktu kelihatan di layar, dan tampilan baru yang tumbuh dari titik yang ditekan. Copy `src/motion.css` dan `src/motion.js`.

```html
<link rel="stylesheet" href="motion.css" />

<h2 class="av-enter">Judul</h2>
<p class="av-enter">Keterangan</p>

<script type="module">
  import { enter, grow } from './motion.js';

  enter();

  const button = document.querySelector('#tema');
  button.addEventListener('click', event =>
    grow(() => document.documentElement.setAttribute('data-av-theme', 'tactile'), event),
  );
</script>
```

Kalau JavaScript-nya gagal dimuat, isinya tetap muncul. Yang tertulis di halaman nggak pernah tersembunyi gara-gara animasi.

Semua gayanya ada di dalam `@layer`, jadi CSS proyekmu yang di luar `@layer` selalu menang. Kalau tombolnya kelihatan polos, biasanya ada reset CSS yang ikut menang.

Tema bawaannya Matcha Dew. Buat ganti tema, pasang satu atribut di `<html>` atau di bagian mana pun:

```html
<html data-av-theme="tactile">
```

## Aturan

1. **Pakai nama perannya, bukan warnanya.** Tulis `--av-action-bg`, bukan "jade". Warna mentah nggak ikut keluar ke CSS, jadi nggak bisa salah ambil.
2. **Tiap warna teks punya daftar latar yang boleh.** Daftarnya di `on`, dan kontrasnya dites di semua tema.
3. **Tiap token punya alasan.** Build berhenti kalau `why` kosong.

Kalau orangnya mematikan animasi di perangkatnya, semua token durasi otomatis jadi 0.

## Isi repo

| Tempat | Isinya |
|---|---|
| `tokens/semantic.json` | Semua token yang boleh dipakai: buat apa, kenapa, dan boleh di atas warna apa |
| `tokens/primitive.json` | Warna mentah. Yang nggak ada di palet aslinya ditandai `derived`, lengkap dengan alasannya |
| `src/components/` | Satu file CSS per komponen, tanpa JavaScript |
| `src/motion.css`, `src/motion.js` | Dua gerakan tadi |
| `logo/` | Logo AVRODACI, enam versi |
| `docs/` | Situs docs. Isinya dibaca langsung dari folder lain di tabel ini |
| `themes/` | Satu file per tema, isinya memasangkan peran ke warna |
| `fonts/` | Mona Sans dan Archivo, dengan lisensinya |
| `dist/` | Hasil build. Jangan diedit langsung |

## Nambah tema

1. Taruh warnanya di `tokens/primitive.json`.
2. Copy `themes/matcha.json`, lalu ganti isinya.
3. Jalankan `npm run build`, lalu `npm test`.

Kalau ada token yang lupa diisi atau salah ketik, build berhenti dan menyebut tempatnya. Kalau teksnya susah dibaca, tesnya gagal.

## Menjalankan

```bash
npm install
npx playwright install chromium webkit   # sekali saja, buat tes di browser
npm run docs                             # buka situs docs-nya
npm run build                            # tokens/ dan themes/ jadi dist/
npm test                                 # atau npm run test:unit, tanpa browser
```

## Lisensi font

[Mona Sans](https://github.com/github/mona-sans) dan [Archivo](https://github.com/Omnibus-Type/Archivo) memakai SIL Open Font License 1.1.

File Mona Sans di sini asli dari GitHub (v2.0.27), 137KB. Lisensinya melarang nama "Mona" dipakai di versi yang diubah, jadi filenya nggak dipangkas. Archivo nggak punya aturan itu, jadi yang dipakai versi huruf Latin saja dari Fontsource 5.3.1, 35KB.
