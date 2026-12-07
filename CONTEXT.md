# CONTEXT.md

Catatan kerja yang hidup untuk melanjutkan proyek antar sesi Claude Code dan antar anggota tim. Panduan teknis ada di `CLAUDE.md`. Rencana versi full ada di `docs/ROADMAP-VERSI-FULL.md` dan `docs/PEMBAGIAN-TUGAS.md`. Catatan persiapan demo November (mkcert, firewall WSL, checklist) sudah diarsipkan di `docs/arsip/demo-2026-11.md`. Perbarui file ini di akhir setiap sesi dengan `/handoff`.

## Fokus saat ini

**Versi full, server di VPS** (diputuskan 7 Des 2026). Urutan pengerjaan dari `docs/PEMBAGIAN-TUGAS.md`: Raka menyelesaikan fondasi #1 (PostgreSQL + migrasi Prisma) dan #2 (skema banyak file) lebih dulu. Sambil menunggu, Jo dan Gusti mengerjakan tugas yang tidak mengubah skema.

## Status terkini

_Terakhir diperbarui: 2026-12-07_

**Git**
- Branch aktif `god-is-good` di `56daeeb` (commit dokumen agen oleh Raka), melacak `upstream/god-is-good`. Branch ini memuat fitur guru pengawas + berita acara serta `docs/PEMBAGIAN-TUGAS.md`.
- **Ada perubahan besar yang belum di-commit**: hasil fondasi Raka #1–#8 dan #19 dari subagen (lihat log 7 Des, sesi kedua). Pengguna memilih tanpa commit, dan ditinjau dulu sebelum di-commit.
- `upstream/main` di `477091a` (roadmap versi full). `main` lokal di `a3cbee7` dan melacak `origin/main`, bukan `upstream/main`.
- Tag `v0.9.1` yang disebut `PEMBAGIAN-TUGAS.md` belum ada di lokal maupun upstream. Yang ada hanya `v1.1-demo` (`09e164a`).
- Branch `kolaborasi-natan` hanya ada di `origin`, tidak ada branch lokalnya.

**Lingkungan lokal (laptop WSL)**
- Kode sekarang memakai PostgreSQL, tetapi **belum pernah diuji dengan database sungguhan**. Docker Desktop ada di Windows, tetapi integrasi WSL belum aktif (Settings → Resources → WSL integration → Ubuntu-26.04).
- `.env` lokal masih `DATABASE_URL="file:../data/ujian.db"` (SQLite) dan belum diubah. Pengguna belum menjawab apakah Claude boleh mengubahnya. Selama itu, perintah dijalankan dengan `DATABASE_URL="postgresql://ujian:ujian@localhost:5432/ujian?schema=public"` secara inline.
- `data/ujian.db*` dan `.next/` adalah sisa demo 26 Nov dan tidak dipakai lagi.

## Status per bagian

Setiap orang memperbarui bagiannya sendiri. Nomor tugas mengikuti `docs/PEMBAGIAN-TUGAS.md`.

### Raka: admin & server

Dianalisis 7 Des 2026 dari kode di branch `god-is-good`.

| # | Tugas | Status |
|---|---|---|
| 1–2 | PostgreSQL + migrasi, skema banyak file | Kode selesai dan ditinjau (`prisma/schema/`, migrasi awal, `docker-compose.yml`, `src/lib/kolomJson.ts`). Kolom untuk fitur #9–#17 sudah ada di skema. Migrasi dan seed belum diuji di DB |
| 3 | Transaksi penutupan sesi | Kode selesai dan ditinjau (`tutupSesi`, `kumpulkanPeserta` di `src/lib/penutupan.ts`; kumpul siswa dan paksa kumpul bersyarat). Balapan nyata belum diuji di DB |
| 4 | Penjadwal terpisah | Kode selesai dan ditinjau (`scripts/penjadwal.ts`, `PENJADWAL_TERPISAH`, detak di `StatusLayanan`) |
| 5 | WIB | Selesai dan ditinjau (zona eksplisit, `TZ=Asia/Jakarta` di script, `tests/waktuWib.test.ts`) |
| 6 | Hapus jalur demo | **Dikerjakan subagen yang dihentikan, belum ditinjau**: `dev:reset`/`seed:dev` + penjaga produksi (`scripts/reset-dev.ts`, `scripts/penjaga-dev.ts`), `scripts/setup-produksi.ts` (`npm run setup`), README ditulis ulang |
| 7 | Reverse proxy + Let's Encrypt | **Belum ditinjau**: `deploy/Caddyfile`, `deploy/systemd/`, `docs/DEPLOY-VPS.md`; `scripts/https-server.ts` dihapus |
| 8 | CI | **Belum ditinjau**: `.github/workflows/`. Kerangka test integrasi belum dibuat |
| 9 | Data master (CRUD, import Excel) | Belum (halaman hanya-lihat) |
| 10 | Atur jam / perpanjang waktu | Belum |
| 11 | Edit/hapus sesi, jadwal massal | Belum (`api/admin/sesi` hanya `POST`) |
| 12 | Ruang & pengawas | Sebagian: penugasan pengawas dan baca berita acara sudah ada. Ruang yang ditetapkan admin belum ada (sekarang diisi pengawas di berita acara) |
| 13–14 | Backup, halaman kesehatan | Belum |
| 15 | Pengaturan baru (sirine, jendela unggah) | Belum |
| 16 | Keamanan login | Belum (hanya captcha, cookie tanpa `secure`) |
| 17 | Pantau lebih ringan | Belum |
| 18 | Log admin mengikuti log minimal | Belum |
| 19 | Hapus teks "demo" | **Belum ditinjau**: teks di `data/page.tsx`, `FormPengaturan.tsx`, `LoginShell.tsx`, `app/layout.tsx` sudah diganti oleh subagen yang dihentikan |
| 20 | Test hak akses admin, penutupan sesi | Belum |

Temuan terbuka di kode admin:
1. `ATUR_PENGAWAS` tidak memeriksa status berita acara (`src/app/api/admin/sesi/[id]/aksi/route.ts`). Cetakan berita acara membaca daftar pengawas secara langsung (`src/lib/pengawas.ts`), jadi berita acara yang sudah Final bisa berubah nama pengawasnya.
2. `POST /api/admin/sesi` menerima jam mulai di masa lalu. Penjadwal langsung menutup sesi itu dan menandai semua siswa `TIDAK_HADIR`, padahal belum ada edit/hapus sesi.
3. ~~Paksa kumpul semua dan `tutupSesi()` menimpa kumpul `MANUAL`.~~ Sudah diperbaiki bersama tugas #3, tetapi belum diuji di DB.
4. `kelasIds` yang tidak ada dan tanggal mustahil (mis. `2026-02-31`) lolos validasi di `POST /api/admin/sesi`, lalu gagal sebagai galat 500.
5. Reset password tidak menonaktifkan `SesiLogin` yang masih aktif.
6. Sesi yang mencakup kelas lintas grup memberi Admin Grup akses ke seluruh pesertanya (`aksesSesiAdmin()` memakai `.some()`).

### Jo: murid

Belum dicatat di file ini. Lihat `docs/PEMBAGIAN-TUGAS.md`.

### Gusti: guru

Belum dicatat di file ini. Lihat `docs/PEMBAGIAN-TUGAS.md`.

## Keputusan & batasan

Keputusan pemilik proyek lengkapnya ada di `docs/PEMBAGIAN-TUGAS.md`. Ringkasnya:
- Server di **VPS**, diakses lewat internet. Database PostgreSQL, di VPS yang sama atau Supabase (belum diputuskan; rekomendasinya VPS).
- Satu database, dengan definisi akun di file skema tersendiri (`prisma/schema/akun.prisma`).
- Login tetap memakai sistem sendiri (bcrypt + `SesiLogin`).
- Pengawas adalah guru yang ditugaskan per sesi, bukan jenis akun baru.
- Versi full: hanya pindah tab yang dihitung pelanggaran. Log siswa dibuat minimal (login, mulai, kumpul, pindah tab).
- Claude tidak bisa mengunduh atau memasang binary sendiri, karena ditolak sistem izin. Pemasangan alat dan perintah yang butuh hak Administrator Windows dijalankan pengguna, misalnya lewat `! <perintah>`.

## Pertanyaan terbuka

- Titik cabang untuk branch `raka/admin-...` dan kawan-kawan: tag `v0.9.1` belum ada. Perlu disepakati apakah memakai `upstream/god-is-good`, `upstream/main`, atau tag baru, dan ke branch mana PR diarahkan.
- Database di VPS atau Supabase, penyedia VPS, domain, dan siapa yang mengelola server.
- Apakah sesi lintas grup (temuan no. 6) memang boleh dibuat?
- File PRD v1.0 belum ada di `docs/`, jadi kode kebutuhan baru belum bisa diberikan.

## Glosarium

| Istilah di kode | Arti |
|---|---|
| Paket soal (`PaketSoal`) | Kumpulan soal satu mapel/tingkat, dibuat guru. Status `DRAF` atau `FINAL` |
| Tipe soal `PG`/`PGK`/`BS`/`ESAI` | Pilihan ganda, pilihan ganda kompleks (lebih dari satu kunci), Benar/Salah, esai |
| Bobot, hitungan | Poin soal; `hitungan` menandai soal yang langkahnya dikerjakan siswa di kertas, sementara jawaban akhirnya ditulis di sistem |
| Sesi ujian (`SesiUjian`) | Jadwal pelaksanaan satu paket untuk satu atau beberapa kelas, dengan token 6 digit. Tipe `REGULER` atau `SUSULAN` |
| Susulan | Sesi ulang untuk siswa yang Tidak hadir, memakai paket yang sama (`sesiIndukId`) |
| Peserta (`PesertaSesi`) | Satu siswa dalam satu sesi |
| Kehadiran | `BELUM`, `HADIR`, `TERLAMBAT` (masuk lewat `batasTerlambatMenit`), `TIDAK_HADIR` |
| Kumpul, `caraKumpul` | Submit jawaban: `MANUAL` (siswa), `OTOMATIS` (penjadwal server), `PAKSA_ADMIN` |
| Toleransi edit / kumpul | Jeda setelah jam selesai: jawaban masih bisa diubah (edit), lalu hanya bisa dikumpulkan (kumpul) |
| Ragu | Tanda "ragu-ragu" pada jawaban. Tidak dicatat di log |
| Pelanggaran, sirine | Di kode saat ini: keluar tab, PrintScreen, keluar layar penuh. Pelanggaran ke-3 membunyikan sirine dan memberi notifikasi di dashboard. Versi full: hanya pindah tab |
| Grup kelas / angkatan | Pengelompokan kelas (mis. Angkatan XI) yang menjadi cakupan Admin Grup |
| Admin Utama / Admin Grup | `UTAMA` mengelola semua grup dan Pengaturan; `GRUP` hanya grupnya |
| Penugasan | Relasi guru, mapel, dan kelas yang diajarnya |
| Pantau | Dashboard pemantauan sesi untuk admin (polling 5 detik); dipakai juga guru pengawas dalam mode `PENGAWAS` |
| Pengawas (`PengawasSesi`) | Guru yang ditugaskan admin mengawasi sesi. Hanya pantau, lihat token, reset login, dan isi berita acara; tanpa akses soal |
| Berita acara (`BeritaAcara`) | Laporan pelaksanaan ujian, satu per sesi. `DRAF` → `FINAL` (hanya setelah sesi ditutup, lalu terkunci) |
| `Galat*`, `wajib*`, `akses*`, `sapu*` | Error, guard halaman (redirect), guard API, penyapuan terjadwal |

## Log sesi

Entri terbaru di atas. Isi setiap entri: apa yang dikerjakan, apa yang belum selesai, dan langkah berikutnya.

### 2026-12-07 (sesi kedua): Fondasi Raka lewat subagen (dihentikan pengguna)

- **Cara kerja yang dipilih pengguna:** subagen Haiku effort xhigh, berurutan, langsung di working tree tanpa commit. Fondasi dulu, lalu ditinjau sebelum masuk ke fitur.
- **Dikerjakan:**
  - Subagen 1 (#1–#2) dan subagen 2 (#3–#5) selesai. Claude meninjau kodenya dan menjalankan ulang verifikasi: `prisma validate`, typecheck, test 17/17 (dengan `TZ=UTC` maupun `TZ=Asia/Jakarta`), dan build semuanya lolos.
  - Claude mengembalikan baris `data/*.db*` di `.gitignore` yang sempat terhapus.
- **Belum selesai:**
  - Subagen 3 (#6, #7, #8, #19) dihentikan atas permintaan pengguna saat hampir selesai. Typecheck lolos, tetapi `npm test`, build, dan tinjauan kode belum dilakukan. Ada file tambahan di luar instruksi: `scripts/penjaga-dev.ts`.
  - Belum ada uji dengan PostgreSQL sungguhan (menunggu Docker untuk WSL).
- **Berikutnya:**
  1. Tinjau hasil subagen 3, lalu jalankan `/cek` (dengan `DATABASE_URL` PostgreSQL inline).
  2. Setelah Docker aktif: `npm run db:up`, `npm run db:deploy`, `npm run dev:reset`, lalu uji login, ujian, penjadwal, dan Excel.
  3. Pengguna meninjau dan meng-commit fondasi. Sepakati dulu branch-nya (lihat Pertanyaan terbuka).
  4. Baru setelah itu masuk ke fitur: data master, atur waktu, edit/hapus sesi, pengawas, backup, kesehatan, keamanan login, dan Pantau ringan.

### 2026-12-07: Analisis bagian admin & penyusunan ulang dokumen agen (Raka)

- **Dikerjakan:**
  - Mengambil branch `upstream/god-is-good` ke lokal.
  - Menganalisis kode admin & server: hasilnya tabel status tugas Raka dan temuan terbuka di atas.
  - Menulis ulang `CLAUDE.md` dan `CONTEXT.md` untuk versi full + VPS, memindahkan catatan demo ke `docs/arsip/demo-2026-11.md`, dan menyesuaikan `docs/README.md` serta `/handoff`.
- **Belum selesai:** perubahan dokumen belum di-commit. Titik cabang dan branch tujuan PR belum disepakati (lihat Pertanyaan terbuka).
- **Berikutnya:** sepakati titik cabang, lalu perbaiki temuan kecil (no. 1, 2, 4, 5) dan tugas #19, atau langsung masuk fondasi #1–#2.

### Ringkasan sebelumnya (26 Nov 2026, persiapan demo)

Orientasi proyek, pembuatan dokumentasi agen (`CLAUDE.md`, `CONTEXT.md`, `/cek`, `/handoff`), serta HTTPS lokal dengan mkcert dan firewall WSL untuk akses dari HP. Rinciannya di `docs/arsip/demo-2026-11.md`.
