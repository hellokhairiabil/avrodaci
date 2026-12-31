<!-- Dibuat otomatis. Jangan diedit di sini: ubah src/guides.json, lalu npm run build. -->
# AVRODACI, aturan buat AI agent

Baca semua sebelum nulis HTML. Markup, variant, dan state tiap component ada di komentar paling atas file CSS-nya di `src/components/`.

## Pasang

1. CSS: `fonts/fonts.css`, `dist/tokens.css`, `src/motion.css`, lalu component yang dipakai.
2. `body`: `background: var(--av-canvas)`, `color: var(--av-text)`, `font-family: var(--av-font-body)`.
3. Konten masuk pakai class `av-enter`, lalu panggil `enter()` dari `src/motion.js`.

Semua style component ada di dalam `@layer`, jadi CSS-mu yang di luar `@layer` selalu menang. Jangan pakai reset kayak `* { padding: 0 }`, dan jangan atur `button`, `a`, atau `input` secara umum: component-nya ikut ketimpa.

## Aturan

### Principles

- **Pakai nama role, bukan nama warna.** Ganti tema jadi cukup dari satu file. Kalau di code-nya tertulis hex, warnanya nyangkut di situ selamanya.
- **Cahayanya selalu dari atas.** Semua elemen jadi kelihatan ada di ruangan yang sama. Satu shadow yang arahnya beda langsung terasa aneh.
- **Pakai spacing yang sudah ada.** Delapan step sudah cukup. Kalau tiap layar pakai angkanya sendiri, hasilnya nggak bakal kelihatan konsisten.

### Accessibility

- **Jangan andalkan warna aja.** Sebagian orang susah membedakan merah dan hijau. Selalu kasih tanda kedua: border, teks, atau icon.
- **Kontras teks minimal 4,5, border penting minimal 3.** Di bawah itu, teksnya hilang begitu layar HP-nya kena matahari.
- **Tap target minimal 44px.** Ujung jari jauh lebih besar dari kursor. Button-nya boleh kelihatan lebih kecil, asal tap area-nya tetap segitu. Link yang berdiri sendiri juga: kasih `display: inline-flex` dan `min-height: var(--av-tap-min)`.
- **Focus ring harus selalu kelihatan.** Buat orang yang pakai keyboard, cuma itu petunjuk mereka lagi ada di mana.

### UX writing

- **Button menyebut hasilnya.** Banyak orang cuma baca button-nya, bukan teks di atasnya.
- **Error message bilang cara membetulkannya.** Kalau ada yang salah, orang sudah lihat sendiri. Yang mereka butuhkan langkah berikutnya.
- **Label di atas field, bukan di dalamnya.** Placeholder hilang begitu orang mulai ngetik, dan mereka lupa field itu buat apa.
- **Validasi sesudah orang selesai ngetik.** Email selalu salah sebelum huruf terakhirnya. Ditegur di tengah jalan cuma bikin orang berhenti.

## Component

### Badge

- **Pakai kalau:** Orang perlu lihat status atau count sekilas: order yang masih draft, tiga pesan baru di menu.
- **Jangan kalau:** Harus bisa ditekan. Badge kelihatan pasif, jadi nggak ada yang bakal coba menekannya. Pakai Button. Buat tag atau daftar teknologi juga jangan, karena itu bukan status. Teks biasa aja cukup.
- **Kenapa:** Statusnya dibaca dari teksnya, warna cuma membantu. Angka merah sendirian nggak menjelaskan apa-apa, jadi tulis "3 gagal".

### Button

- **Pakai kalau:** Ada aksi: simpan, kirim, hapus. Satu layar cukup satu Primary, sisanya Outline atau Ghost.
- **Jangan kalau:** Cuma pindah halaman. Itu tugasnya link. Kalau harus kelihatan kayak button, pasang class ini di link-nya.
- **Kenapa:** Kalau semua button menonjol, nggak ada yang menonjol. Orang jadi harus baca semuanya dulu sebelum milih.

### Card

- **Pakai kalau:** Ada beberapa hal sejenis yang mau dijajarkan, misalnya menu teh atau list project. Satu card cukup satu judul dan satu tujuan.
- **Jangan kalau:** Isinya cuma satu paragraf. Heading dan spacing sudah cukup buat memisahkannya.
- **Kenapa:** Card yang clickable naik waktu di-hover, card biasa diam. Jadi bedanya kelihatan sebelum ditekan. Screen reader cukup menyebut judulnya, bukan seluruh isi card.

### Input

- **Pakai kalau:** Jawabannya harus diketik: nama, alamat, catatan. Pakai Search kalau yang diketik buat mencari sesuatu.
- **Jangan kalau:** Pilihannya cuma beberapa. Tampilkan aja semuanya, jadi orang tinggal pilih. Placeholder juga jangan dijadikan label, karena hilang begitu orang mulai ngetik.
- **Kenapa:** Merah aja nggak cukup, karena nggak semua orang bisa membedakannya. Jadi border-nya ikut menebal, ada icon, dan note-nya bilang cara membetulkannya.

### Meter

- **Pakai kalau:** Jumlah dan limit-nya sudah pasti: storage, kuota bulan ini, kursi yang sudah terisi.
- **Jangan kalau:** Prosesnya masih jalan, misalnya upload foto. Itu tugasnya progress bar.
- **Kenapa:** Merah aja gampang kelewat, jadi waktu hampir penuh fill-nya juga bergaris. Angkanya tetap ditulis, karena panjang bar cuma bisa dikira-kira.

### Nav

- **Pakai kalau:** Orang bolak-balik di antara banyak halaman, dan perlu tahu lagi ada di mana.
- **Jangan kalau:** Isinya action seperti Simpan atau Hapus. Itu tugasnya button. Kalau halamannya cuma dua atau tiga, link biasa di atas halaman sudah cukup.
- **Kenapa:** Halaman yang aktif punya tiga tanda: warna, bold, dan bar di kiri. Jadi tetap kelihatan buat orang yang susah membedakan warna.

### Pagination

- **Pakai kalau:** Isinya panjang dan orang perlu balik ke tempat yang sama, misalnya list resep atau order history. Tiap halaman punya URL sendiri.
- **Jangan kalau:** Isinya cukup satu halaman. Kalau panjang tapi urutannya nggak penting, satu button Load more lebih simpel.
- **Kenapa:** Orang menekan Next sambil lihat isinya, bukan button-nya. Kalau button-nya geser, klik kedua bisa kena yang lain.

### Tooltip

- **Pakai kalau:** Button-nya butuh sedikit keterangan, misalnya apa akibatnya. Tanpa membacanya pun, orang tetap bisa lanjut.
- **Jangan kalau:** Isinya penting, atau ada link di dalamnya. Tulis aja langsung di halaman. Di HP, orang baru melihatnya setelah button-nya ditekan.
- **Kenapa:** Kalau kursornya cuma lewat, tooltip-nya nggak ikut muncul. Dari keyboard langsung muncul, karena orangnya memang berhenti di button itu.

Escape butuh script ini:

```js
// Escape closes the tooltip. It can only come back once the pointer and the focus have both left.
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const open = document.querySelectorAll('.av-tip:is(:hover, :focus-within)');
  open.forEach(tip => tip.setAttribute('data-av-closed', ''));
});

for (const left of ['pointerout', 'focusout']) {
  document.addEventListener(left, () => {
    const alone = document.querySelectorAll('[data-av-closed]:not(:hover, :focus-within)');
    alone.forEach(tip => tip.removeAttribute('data-av-closed'));
  });
}
```

## Token

Cuma token yang boleh dipakai buat warna, spacing, font, radius, shadow, dan durasi. Kegunaan tiap token, alasannya, dan background yang boleh (`on`) ada di `dist/tokens.json`, bagian `rules`.

## Belum ada aturannya

Pilih sendiri, tetap pakai token, dan bilang di akhir bahwa itu pilihanmu.

- Lebar container, grid, breakpoint, dan jarak antar-section.
- Ukuran heading tiap level.
- Navigasi horizontal di atas halaman (`av-nav` itu sidebar).
- Tag atau chip.
- State sukses di form, dan tanda field wajib.
- Font tema tactile (Plus Jakarta Sans). File-nya nggak ikut di `fonts/`.
