# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Sistem Ujian Online SMAS Bina Taruna. Demo MVP selesai 28 November 2026, dan tim sekarang mengerjakan **versi full** yang akan berjalan di VPS. Rencananya ada di `docs/ROADMAP-VERSI-FULL.md` (apa yang ditambah, dioptimalkan, dan dikurangi) dan `docs/PEMBAGIAN-TUGAS.md` (siapa mengerjakan apa, keputusan pemilik proyek). Status kerja terkini dan log antar sesi ada di `CONTEXT.md` (dimuat otomatis lewat baris di bawah). Perbarui `CONTEXT.md` di akhir sesi dengan `/handoff`.

@CONTEXT.md

## Kepemilikan kode

Pekerjaan dibagi per sudut pandang pengguna (rinciannya di `docs/PEMBAGIAN-TUGAS.md`):

| Orang | Bagian | Direktori utama |
|---|---|---|
| Jo | Murid | `src/app/page.tsx`, `src/app/ujian/`, `src/app/api/ujian/`, `src/components/ujian/`, `src/lib/ujianSiswa.ts`, `src/lib/acak.ts` |
| Gusti | Guru, termasuk guru pengawas | `src/app/guru/`, `src/app/api/guru/`, `src/app/api/{unggah,gambar,rekap}`, `src/components/guru/`, `src/lib/{paket,penilaian,rekap,excel}.ts` |
| Raka | Admin & server | `src/app/admin/`, `src/app/api/admin/`, `src/app/api/auth/`, `src/lib/{auth,penutupan,pantau,settings,log}.ts`, `prisma/`, `scripts/`, `next.config.ts`, deploy, CI |

Saat mengerjakan satu bagian, jangan membaca utuh direktori bagian lain. Cari dengan `grep`, lalu baca hanya file yang relevan. Kalau tugas menyentuh bagian orang lain, pemilik tugas tetap mengerjakannya, dan pemilik bagian yang tersentuh ikut meninjau PR-nya.

## Perintah

```bash
npm install
cp .env.example .env                      # wajib sekali; .env tidak di-commit
npm run demo:reset                        # hapus data/ujian.db, prisma db push, seed. Jadwal relatif ke "sekarang"
npm run demo:reset -- --mulai 09:00       # jadwal relatif ke jam tertentu (WIB, hari ini)
npm run dev                               # http://0.0.0.0:3000, bisa dibuka dari perangkat lain di LAN
npm run typecheck                         # tsc --noEmit
npm test                                  # vitest run (semua test di tests/)
npx vitest run tests/aturan.test.ts -t "PGK"   # satu test berdasarkan nama
npm run build && npm run start:https      # HTTPS lokal :3443, butuh certs/cert.pem & certs/key.pem (mkcert)
npm run db:push                           # terapkan perubahan prisma/schema.prisma (juga menjalankan prisma generate)
```

- Tidak ada ESLint maupun Prettier. Pemeriksaan otomatisnya hanya `typecheck`, `test`, dan `build` (jalankan ketiganya lewat `/cek`). Ikuti gaya yang ada: kutip tunggal, titik koma, indentasi 2 spasi, baris panjang (~150 kolom) diperbolehkan.
- `demo:reset`, `prisma/seed.ts`, dan `start:https` adalah peninggalan demo. Semuanya akan dijadikan khusus pengembangan atau diganti (Raka #6 dan #7). Sampai saat itu, perintah di atas masih cara menjalankan aplikasi di lokal.
- Matikan server sebelum `demo:reset`, karena perintah itu menghapus file SQLite yang sedang dibuka. Semua data di DB ikut hilang.
- Belum ada migrasi Prisma. Skema diterapkan dengan `db push` ke SQLite. `demo:reset` memakai `--skip-generate`, jadi setelah mengubah skema jalankan `npm run db:push` atau `npx prisma generate` agar tipe client ikut diperbarui. Bagian ini berubah setelah pindah ke PostgreSQL (Raka #1).

## Arsitektur

Next.js 15 App Router + Prisma (SQLite, mode WAL) + Tailwind 3. Semua identifier, pesan, dan komentar memakai Bahasa Indonesia. Pertahankan konvensi ini. Komentar seperti `AUTH-06`, `UJI-09`, `WAKTU-02`, `SOAL-10`, `NILAI-05` merujuk ke kode kebutuhan di PRD Sistem Ujian Online v1.0 (lihat `docs/`). Saat menambah atau mengubah aturan, cantumkan kodenya.

### Pola halaman & API

- Halaman adalah server component yang langsung memanggil `prisma` (dari `@/lib/db`) dan memakai `export const dynamic = 'force-dynamic'`. Proyek ini tidak memakai server actions. Semua mutasi melewati route handler di `src/app/api/**` yang dipanggil `fetch` dari client component (`src/components/**`).
- `src/app/{guru,admin}/page.tsx` adalah halaman login. Halaman yang butuh login berada di route group `(app)/`, dan layout-nya memanggil `wajibGuru()`/`wajibAdmin()`. Siswa login di `/`, lalu masuk ke `/ujian` dan `/ujian/[sesiId]`.
- Otorisasi dan galat per peran:
  - Halaman: `wajibSiswa/wajibGuru/wajibAdmin()` (`src/lib/auth.ts`) melakukan redirect ke halaman login.
  - API guru/admin: `aksesPaket()` (`src/lib/guruApi.ts`), `aksesAdmin()` dan `aksesSesiAdmin()` (`src/lib/adminApi.ts`) melempar `GalatApi(status, pesan)`. Tangkap dengan `jawabGalatApi(e)`.
  - API guru pengawas: `aksesSesiPengawas()` (`src/lib/pengawas.ts`) hanya meloloskan guru yang tercatat di `PengawasSesi` untuk sesi itu. Route-nya di `src/app/api/guru/mengawas/[sesiId]/`.
  - API ujian siswa: `konteksUjian(sesiId)` (`src/lib/ujianSiswa.ts`) melempar `GalatUjian`. Tangkap dengan `jawabGalat(e)`.
- Cakupan admin: `adminLogin()` mengembalikan `grupIds`. Admin `UTAMA` mencakup semua grup, sedangkan admin `GRUP` hanya grupnya sendiri. Setiap query admin harus dibatasi oleh `grupIds` (lihat `kelasIdsAdmin`, `aksesSesiAdmin`).
- `src/components/admin/Pantau.tsx` dipakai admin (`mode="ADMIN"`) dan guru pengawas (`mode="PENGAWAS"`). Aksi khusus admin disembunyikan di mode pengawas dan juga ditolak di server.

### Login & sesi

- Cookie dibedakan per peran (`sid_siswa`, `sid_guru`, `sid_admin`) dan menunjuk ke tabel `SesiLogin`. Sesi kedaluwarsa setelah 120 menit tidak aktif. Login wajib lolos captcha buatan server (`src/lib/captcha.ts`, tabel `Captcha`).
- Siswa hanya boleh punya **satu sesi aktif** (login kedua ditolak 409 sampai admin atau pengawas menekan Reset). Untuk guru/admin, login terbaru menonaktifkan sesi sebelumnya.
- Token ujian terikat ke sesi login: `PesertaSesi.tokenLoginId === sesiLogin.id`. Setelah login ulang, siswa harus memasukkan token lagi.

### Aturan waktu (inti sistem)

- `src/lib/waktu.ts` menentukan fase sesi dari jam server: `BELUM_MULAI → BERLANGSUNG → TOLERANSI_EDIT → TOLERANSI_KUMPUL → DITUTUP`. `bolehUbahJawaban()` dan `bolehKumpul()` adalah satu-satunya sumber keputusan, dan setiap route wajib memeriksanya di server.
- `konteksUjian()` menghitung `Langkah` siswa (`BELUM_MULAI | TOKEN | KONFIRMASI | KERJAKAN | SELESAI | TERTUTUP | BELUM_FINAL`). Halaman ujian (`AlurUjian` → `LayarUjian`) hanya menampilkan langkah yang dikirim server.
- Penjadwal: `src/instrumentation.ts` memanggil `mulaiPenjadwal()` (`src/lib/penutupan.ts`), yang menjalankan `sapuSesi()` setiap 5 detik di runtime Node. Penjadwal ini memaksa kumpul (`OTOMATIS`), menandai `TIDAK_HADIR`, dan menutup sesi setelah batas kumpul. Penjadwal dijaga lewat `globalThis` agar tidak terduplikasi saat HMR, dan diasumsikan hanya ada **satu proses server**.
- Toleransi disimpan di tabel `Pengaturan` (`getPengaturan()` di `src/lib/settings.ts`). `TOLERANSI_*_MENIT` di `.env` **hanya dibaca oleh seed**. Mengubah `.env` baru berpengaruh setelah `demo:reset`, atau ubah lewat menu Pengaturan Admin Utama.
- Input jam di form sesi ditafsirkan sebagai WIB (`+07:00` di `src/app/api/admin/sesi/route.ts`), dan tampilan memakai zona `Asia/Jakarta` (`src/lib/format.ts`).

### Klien ujian

- `src/components/ujian/pengelolaSimpan.ts` (kelas `PengelolaSimpan`): antrean jawaban dan peristiwa anti-kecurangan, disalin ke `localStorage` (`ujian-antrean-<pesertaId>`), dikirim dengan debounce dan dicoba ulang saat offline, plus heartbeat ke `/api/ujian/[sesiId]/detak`.
- `src/lib/jamServer.ts`: jam di perangkat memakai `performance.now()` yang disinkronkan dari `serverNow` di respons API, jadi mengubah jam HP tidak berpengaruh.
- Endpoint siswa ada di `src/app/api/ujian/[sesiId]/`: `GET` (state), `token`, `mulai`, `jawaban` (PUT, satu item atau `{items: [...]}` dari antrean offline), `peristiwa`, `detak`, `kumpul`.
- Kunci jawaban tidak pernah dikirim ke perangkat siswa (`soalUntukSiswa()`). Opsi PG/PGK diacak secara deterministik dengan `acakDeterministik(opsi, peserta.seed, soal.id)`, sehingga urutannya tetap sama setelah reload.

### Model data (`prisma/schema.prisma`)

- SQLite tidak punya enum atau tipe Json. Status disimpan sebagai `String`, dengan daftar nilainya di komentar skema (mis. `kehadiran: BELUM | HADIR | TERLAMBAT | TIDAK_HADIR`). Kolom JSON disimpan sebagai string: `Soal.gambar`, `Jawaban.isi` (opsiId, array opsiId, atau teks esai), `Nilai.poinEsai`, `LogAktivitas.data`, `BeritaAcara.rekap`. Baca `Jawaban.isi` dengan `parseIsi()` dan `BeritaAcara.rekap` dengan `parseRekap()`.
- `PesertaSesi` adalah pusat ujian per siswa: kehadiran, jam masuk/kumpul, `seed` pengacakan, jumlah pelanggaran, dan status sirine.
- Paket soal: `DRAF` → `FINAL`. Soal hanya bisa diubah saat Draf (409 bila Final), dan paket terkunci permanen setelah sesi pertama yang memakainya dimulai (`paketTerkunci()`). Validasi sebelum finalisasi ada di `validasiPaket()` (`src/lib/paket.ts`).
- Pengawas: `PengawasSesi` (guru ↔ sesi, diatur admin). `BeritaAcara` satu per sesi, `DRAF` → `FINAL`. Finalisasi hanya setelah sesi ditutup, lalu terkunci (`alasanTolakFinal()` di `src/lib/beritaAcara.ts`).
- Penilaian (`src/lib/penilaian.ts`): `hitungNilai()` menghasilkan nilai saran, dan `validasiNilaiAkhir()` hanya menerima bilangan bulat 0–100. Ekspor Excel ada di `src/lib/excel.ts`, dengan sheet sesuai Lampiran A PRD.

### Log aktivitas

Setiap aksi penting memanggil `catatLog({ kode, aktorTipe, ... })` (`src/lib/log.ts`). Kode log baru **harus** ditambahkan ke `LABEL_LOG` (dipakai lini masa dan Excel). Jika kode itu termasuk pelanggaran, tambahkan juga ke `KODE_PELANGGARAN`.

### Berkas & tampilan

- Gambar soal disimpan di `data/uploads/` (di-gitignore) dan disajikan oleh `/api/gambar/[nama]`. Nama file divalidasi dengan `namaAman()`. Seed menyalin aset contoh dari `prisma/aset/`.
- Aset dipasang lokal (font lewat `@fontsource`), tanpa CDN. Dengan server di VPS aturan ini tidak lagi wajib secara teknis, tetapi tetap dipertahankan agar halaman ujian tidak bergantung pada layanan pihak ketiga. Pustaka baru (mis. editor rumus) juga harus bisa dipasang lokal.
- Warna Tailwind `navy`/`emas`, dan kelas bersama (`kartu`, `btn`, `btn-primer`, `input`, `tabel`, `lencana`, `mode-ujian`) didefinisikan di `src/app/globals.css`.

## Aturan kerja tim

- **Skema database dipegang Raka.** Siapa pun yang butuh tabel atau kolom baru mengajukannya ke Raka, supaya tidak ada perubahan skema yang bentrok.
- Satu PR untuk satu tugas kecil, ditinjau minimal satu orang lain. Sebelum PR, jalankan `/cek`.
- Upgrade versi mayor (Next 16, Prisma 7, Tailwind 4, TypeScript 7) dan perbaikan `npm audit` boleh dikerjakan setelah demo, tetapi satu per satu di PR tersendiri, dengan `/cek` di setiap langkah. Jangan jalankan `npm audit fix --force` sekaligus.

## Git

- `origin` adalah fork `rakaspecsyai/sistem-ujian-online`. `upstream` adalah repo tim `NelHativa/sistem-ujian-online`.
- Nama branch mengikuti bagian: `jo/murid-...`, `gusti/guru-...`, `raka/admin-...`. Titik cabang dan branch tujuan PR ada di `CONTEXT.md` (bagian Pertanyaan terbuka, sampai disepakati).
- Pesan commit memakai Bahasa Indonesia, kalimat perintah (mis. "Tambah fitur ..."), dengan butir rincian bila perlu.
