# Pembagian Tugas Versi Full

_Disusun: 5 Desember 2026. Sumber: `docs/ROADMAP-VERSI-FULL.md`, catatan tambahan pemilik proyek, dan jawaban pemilik proyek atas pertanyaan klarifikasi (bagian [Keputusan](#keputusan-pemilik-proyek))._

Pekerjaan dibagi per sudut pandang pengguna. Setiap orang memegang satu bagian.

| Orang | Bagian | Cakupan di kode |
|---|---|---|
| **Jo** | Murid | `src/app/page.tsx` (login siswa), `src/app/ujian/**`, `src/app/api/ujian/**`, `src/components/ujian/**`, `src/lib/ujianSiswa.ts`, `src/lib/acak.ts` |
| **Gusti** | Guru (termasuk guru sebagai pengawas) | `src/app/guru/**`, `src/app/api/guru/**`, `src/app/api/unggah`, `src/app/api/gambar`, `src/app/api/rekap`, `src/components/guru/**`, `src/components/StafShell.tsx`, `src/lib/paket.ts`, `src/lib/penilaian.ts`, `src/lib/rekap.ts`, `src/lib/excel.ts` |
| **Raka** | Admin & server | `src/app/admin/**`, `src/app/api/admin/**`, `src/app/api/auth/**`, `src/lib/auth.ts`, `src/lib/penutupan.ts`, `src/lib/pantau.ts`, `src/lib/settings.ts`, `src/lib/log.ts`, `prisma/**`, `scripts/**`, `next.config.ts`, deploy, CI |

Kalau sebuah tugas menyentuh bagian orang lain, pemilik tugas tetap mengerjakannya. Pemilik bagian yang tersentuh ikut meninjau PR-nya.

---

## Jo: Murid

Fokus: semua yang dilihat dan dialami siswa, dari login sampai selesai ujian.

### Fitur baru

1. **Acak urutan soal per jenis.** Soal diacak per siswa, tetapi hanya di dalam kelompok tipe yang sama: PG dengan PG, PGK dengan PGK, BS dengan BS, Esai dengan Esai. Urutan kelompok tidak berubah, dan tidak ada soal yang pindah ke kelompok lain. Opsi jawaban PG/PGK tetap diacak seperti sekarang. Urutannya harus deterministik per siswa (pakai `acakDeterministik` dengan `peserta.seed`) supaya tetap sama setelah reload. Nomor soal di layar mengikuti urutan baru, sedangkan log dan koreksi tetap memakai nomor asli. Sakelar aktif/nonaktif per paket dibuat Gusti.
2. **Unggah foto lembar hitungan.**
   - Muncul **setelah siswa selesai ujian** (kumpul manual, otomatis, atau paksa admin).
   - Jendela unggah **15 menit** sejak siswa selesai. Lewat dari itu, unggahan ditolak server. Simpan durasinya di Pengaturan (dibuat Raka), jangan ditulis langsung di kode.
   - Format **PNG, JPG, JPEG, PDF**. Periksa isi file (signature), bukan hanya ekstensinya, seperti di `src/app/api/unggah/route.ts`. Tentukan batas ukuran dan jumlah file.
   - Bisa dikerjakan dari HP (ambil foto langsung dari kamera).
   - Perlu tabel lampiran baru (diajukan ke Raka) dan tempat penyimpanan file (ditentukan Raka sesuai pilihan server, lihat Raka #1). Gusti menampilkannya di halaman koreksi.
3. **Zoom dan mode gelap di layar ujian.** Di sudut atas layar ujian (kiri atau kanan), tambahkan tombol **perbesar**, **perkecil**, dan sakelar **mode gelap/terang**. Pilihan siswa tersimpan di perangkat. Watermark, lapisan peringatan, dan gambar soal harus tetap terbaca di mode gelap.
4. **Aturan pelanggaran baru.** Lihat [Aturan anti-kecurangan baru](#aturan-anti-kecurangan-baru) di bawah.

### Perbaikan

5. **Log minimal dari sisi siswa.** Catat hanya **login, mulai ujian, kumpul jawaban**, serta **pindah tab beserta jumlahnya**. Hentikan log `JAWABAN_DISIMPAN`, `JAWABAN_DITOLAK_WAKTU`, `TOKEN_BENAR/SALAH`, `KONEKSI_*`, dan `WAKE_LOCK_TIDAK_TERSEDIA`. Ini sekaligus menyelesaikan masalah log isi esai yang membengkak. Raka menyesuaikan tampilan log dan Excel di sisi admin.
6. **Hapus captcha kedua di halaman token.** Gantinya, batasi jumlah percobaan token per peserta (misalnya kunci 5 menit setelah 5 kali salah).
7. **Sirine bisa dimatikan.** Layar ujian membaca sakelar sirine dari Pengaturan (dibuat Raka).
8. **Percepat simpan jawaban.** Route `jawaban` sekarang menjalankan beberapa query per item. Gabungkan dalam satu transaksi dan cache daftar soal paket.
9. **Hapus tulisan "demo"** di halaman login siswa dan layar ujian.

### Pengujian

10. Test integrasi alur siswa (login, token, mulai, simpan, kumpul, unggah foto dalam dan di luar 15 menit, penolakan setelah toleransi edit, satu sesi aktif) dan test end-to-end layar ujian, termasuk mode offline.

### Aturan anti-kecurangan baru

| Kejadian | Sekarang | Versi full |
|---|---|---|
| Pindah tab / pindah aplikasi (`visibilitychange`, `blur`) | Pelanggaran. Ke-3 membunyikan sirine | **Tetap pelanggaran**, dihitung dan dicatat |
| PrintScreen | Pelanggaran | **Bukan pelanggaran.** Layar tetap ditutup sesaat seperti sekarang, tetapi penghitung pelanggaran tidak bertambah |
| Keluar layar penuh | Pelanggaran | **Bukan pelanggaran.** Siswa diminta masuk layar penuh lagi |

Deteksi layar terbagi (split screen) **ditunda**. Lihat [Ditunda](#ditunda).

---

## Gusti: Guru

Fokus: menyusun soal, mengoreksi, mengolah nilai, dan tugas guru sebagai pengawas.

### Fitur baru

1. **Salin paket dan impor soal** dari Excel/Word dengan templat.
2. **Bank soal** per mapel dengan tag materi dan tingkat kesulitan, lalu pilih soal dari bank ke paket.
3. **Editor rumus** dan teks kaya (tebal, miring, tabel) untuk soal. Pustakanya harus bisa dipasang lokal, tanpa CDN.
4. **Pengaturan acak per paket.** Sakelar di editor paket: acak soal per jenis aktif/nonaktif. Pengacakannya sendiri dikerjakan Jo.
5. **Koreksi esai per nomor soal**: satu nomor untuk semua siswa sekaligus, selain koreksi per siswa yang sudah ada.
6. **Tampilkan foto/PDF lembar hitungan siswa** di halaman koreksi. Unggahannya dikerjakan Jo.
7. **Skor sebagian untuk PGK** sebagai opsi per paket (`cekBenar()` di `src/lib/penilaian.ts`).
8. **Analisis butir soal**: tingkat kesukaran, daya beda, dan efektivitas pengecoh.
9. **Kunci nilai**: setelah guru menyatakan selesai, nilai dikunci, dan perubahan berikutnya butuh alasan.
10. **Rekap semua mapel per kelas** (leger nilai) untuk wali kelas, dengan ekspor Excel.
11. **Guru sebagai pengawas.** Pengawas adalah guru yang ditugaskan admin ke sesi tertentu. Di aplikasi guru, tambahkan menu "Mengawas" untuk sesi yang ditugaskan kepadanya: lihat token, pantau ruangnya, reset login siswa, dan isi **berita acara**. Tidak ada jenis akun baru. Penugasan pengawas ke sesi dibuat Raka di sisi admin. Guard API-nya mengikuti pola `aksesSesiAdmin()`.

### Perbaikan

12. **Lapisan gelap tidak menutup seluruh layar** (laporan pemilik proyek: Pratinjau tampilan siswa di editor paket, ada pita putih di kiri dan kanan).
    - Dugaan penyebab: `<main data-masuk>` di `StafShell.tsx` memakai animasi `masuk` dari `globals.css` (`animation: ... both`, dengan `transform` di keyframe). Di Chrome, elemen dengan animasi `transform` yang masih "berlaku" karena `fill-mode: both` menjadi *containing block* bagi anak yang `position: fixed`. Akibatnya `fixed inset-0` di `Pratinjau.tsx` hanya selebar `main` (`max-w-7xl`), bukan selebar layar.
    - Dampaknya kemungkinan juga mengenai lapisan lain di halaman guru dan admin: `Modal.tsx` (dipakai Ganti password) dan token besar di `Pantau.tsx`.
    - Perbaikan yang disarankan: ubah `both` menjadi `backwards` pada `[data-masuk]` (animasi tetap sama, tetapi `transform` tidak tertinggal setelah selesai), atau render lapisan lewat `createPortal` ke `document.body`. Cek ulang di layar lebar (> 1280 px) setelah diperbaiki.
13. **Gambar soal hanya bisa dibuka oleh yang berhak**: guru pemilik paket, admin, dan siswa yang sedang mengerjakan sesi itu (`/api/gambar/[nama]`). Hapus juga entri `.svg` yang tidak terpakai di route itu.
14. **Hapus tulisan "demo"** di halaman guru.

### Pengujian

15. Test hak akses guru (tidak bisa membuka paket/kelas yang bukan ajarannya, tidak bisa mengekspor kelas lain, hanya bisa mengawas sesi yang ditugaskan) dan test penilaian (PGK sebagian, kunci nilai).

---

## Raka: Admin & server

Fokus: data master, sesi ujian, pemantauan, dan semua yang berjalan di server.

### Fondasi (kerjakan pertama, karena yang lain bergantung padanya)

1. **Pindah ke PostgreSQL** dan mulai memakai migrasi Prisma (`prisma migrate`). Status menjadi `enum` dan kolom JSON menjadi `Json`. **Tempat PostgreSQL-nya menunggu keputusan internet vs jaringan lokal** (lihat [Pilihan server](#pilihan-server-internet-atau-jaringan-lokal)). Bagian yang sama di kedua pilihan bisa langsung dikerjakan: migrasi Prisma, `enum`/`Json`, skema banyak file (#2), transaksi (#3). Uji di PostgreSQL lokal (misalnya Docker) dulu.
   - Login tetap memakai sistem sendiri (bcrypt + tabel `SesiLogin`), apa pun pilihannya, supaya aturan satu sesi aktif, captcha, dan login pakai NISN/NIS/NUPTK tidak perlu ditulis ulang.
   - Penyimpanan file unggahan (gambar soal, foto hitungan) dibuat lewat satu modul, supaya bisa memakai folder lokal atau Supabase Storage tanpa mengubah kode Jo dan Gusti.
2. **Pisahkan definisi akun login guru dan murid ke file skema sendiri**, di database yang sama. Prisma 6 (versi yang dipakai sekarang) mendukung skema banyak file: pindahkan `prisma/schema.prisma` menjadi folder `prisma/schema/`, misalnya `akun.prisma` (Siswa, Guru, Admin, SesiLogin, Captcha), `master.prisma` (Kelas, Grup, Mapel, Penugasan), `soal.prisma`, `ujian.prisma`, `log.prisma`. Relasi antarmodel tetap jalan karena databasenya satu. Alasan tidak dipisah ke database lain ada di [Keputusan](#keputusan-pemilik-proyek) nomor 4.
3. **Penutupan sesi dibungkus transaksi** (`tutupSesi()` di `src/lib/penutupan.ts`).
4. **Penjadwal jadi proses terpisah** atau diberi penguncian (misalnya *advisory lock* PostgreSQL), supaya aman bila server lebih dari satu.
5. **Zona waktu WIB (UTC+7)** di seluruh sistem. Tampilan sudah memakai `Asia/Jakarta`. Yang perlu dipastikan: proses server dijalankan dengan `TZ=Asia/Jakarta`, input jam di form sesi dan susulan ditafsirkan sebagai WIB, kolom waktu di database memakai `timestamptz`, dan ekspor Excel menampilkan WIB.
6. **Hapus jalur demo dari produksi**: data contoh dan `demo:reset` jadi khusus pengembangan; perintah setup produksi (buat Admin Utama pertama + Pengaturan awal); hapus `ADMIN_PASSWORD` bersama dan `TOLERANSI_*` dari `.env`.
7. **Ganti server HTTPS buatan sendiri** (`scripts/https-server.ts`) dengan hosting atau reverse proxy yang menangani TLS.
8. **CI** (GitHub Actions: typecheck, test, build) dan kerangka test integrasi yang dipakai Jo dan Gusti.

### Fitur baru

9. **Data master**: tambah/ubah siswa, guru, kelas, dan penugasan; import Excel; kenaikan kelas dan pergantian tahun ajaran; akun admin per orang; cetak kartu peserta.
10. **Atur waktu ujian secara manual**: admin bisa mengubah jam mulai dan jam selesai sesi kapan saja, termasuk saat sedang berlangsung, dan memperpanjang waktu per sesi atau per siswa. Setiap perubahan tercatat di log.
11. **Edit dan hapus sesi**, serta **jadwal massal** (banyak sesi sekaligus dari satu tabel).
12. **Ruang dan penugasan pengawas**: admin menetapkan ruang dan guru pengawas untuk setiap sesi, lalu membaca berita acara yang diisi pengawas. Tampilan pengawas di aplikasi guru dikerjakan Gusti.
13. **Backup** database dan file unggahan, dengan prosedur pemulihan yang sudah diuji. Caranya bergantung pada pilihan server.
14. **Halaman kesehatan sistem**: status penjadwal, siswa online, ukuran database, penyimpanan.
15. **Pengaturan baru**: sakelar sirine, durasi jendela unggah foto hitungan (default 15 menit), dan sakelar lain yang dibutuhkan Jo/Gusti.

### Perbaikan

16. **Keamanan login**: batas percobaan login per akun dan per IP, cookie `secure`, header keamanan, dan password awal yang tidak bisa ditebak (wajib ganti saat login pertama, atau password acak di kartu peserta).
17. **Dashboard pantau lebih ringan**: simpan jumlah soal dijawab dan aktivitas terakhir langsung di `PesertaSesi`, supaya pantau tidak memuat semua jawaban setiap 5 detik.
18. **Sesuaikan log di sisi admin** dengan log minimal dari Jo: lini masa siswa, sheet Pelanggaran di Excel, `LABEL_LOG`, dan `KODE_PELANGGARAN` (PrintScreen dan keluar layar penuh dikeluarkan dari daftar pelanggaran).
19. **Hapus tulisan "demo"** di halaman admin, dan pindahkan bagian demo di `README.md`/`CONTEXT.md` ke `docs/arsip/`.

### Pengujian

20. Test hak akses admin (Admin Grup tidak bisa mengakses grup lain), dan test penutupan sesi. Bila memakai Supabase: test bahwa tabel tidak bisa dibaca lewat API REST Supabase dengan kunci anon.

---

## Catatan beban kerja

Dengan pengawas pindah ke Gusti, bagian Raka masih paling berat karena semua pekerjaan server masuk ke admin. Opsi bila Raka tertinggal: **kerangka test dan CI (Raka #8) dipindah ke Jo**.

## Aturan kerja bersama

- **Urutan:** Raka menyelesaikan fondasi #1 dan #2 (PostgreSQL + skema banyak file) lebih dulu. Sambil menunggu, Jo dan Gusti mengerjakan tugas yang tidak mengubah skema: Gusti #12 (lapisan gelap), Jo #3 (zoom dan mode gelap), editor rumus, analisis butir.
- **Skema database dipegang Raka.** Siapa pun yang butuh tabel atau kolom baru (lampiran foto, bank soal, kunci nilai, pengaturan acak, penugasan pengawas) mengajukannya ke Raka, supaya tidak ada migrasi yang bentrok.
- **Branch:** masing-masing bercabang dari `v0.9.1`, misalnya `jo/murid-...`, `gusti/guru-...`, `raka/admin-...`. Satu PR untuk satu tugas kecil, ditinjau minimal satu orang lain.
- **Konvensi kode tetap** seperti di `CLAUDE.md`: Bahasa Indonesia, kode kebutuhan PRD di komentar, kode log baru masuk `LABEL_LOG`.
- Sebelum PR, jalankan `npm run typecheck`, `npm test`, dan `npm run build`.

## Perubahan terhadap roadmap

Catatan dan keputusan pemilik proyek mengubah beberapa poin di `ROADMAP-VERSI-FULL.md`:

- **Database:** PostgreSQL. Lokasinya (Supabase di cloud atau server di jaringan sekolah) belum diputuskan.
- **Log:** dibuat minimal (login, mulai, kumpul, pindah tab).
- **Pelanggaran:** hanya pindah tab. PrintScreen dan keluar layar penuh bukan pelanggaran.
- **Acak soal:** hanya di dalam kelompok tipe soal yang sama.
- **Pengawas:** guru yang ditugaskan, bukan jenis akun baru.
- **Tugas baru:** atur waktu manual, unggah foto hitungan, zoom dan mode gelap di layar ujian.

## Keputusan pemilik proyek

Dijawab 5 Desember 2026.

1. **Lapisan gelap:** terjadi di Pratinjau tampilan siswa (editor paket guru), ada pita putih di kiri dan kanan yang tidak tertutup. Dipegang Gusti (#12).
2. **Foto hitungan:** dikumpulkan setelah ujian selesai, jendela unggah sekitar 15 menit, format PNG/PDF/JPG/JPEG.
3. **Pelanggaran:** PrintScreen dan keluar layar penuh tidak dihitung sebagai pelanggaran. Pindah tab tetap pelanggaran. Deteksi layar terbagi sempat diusulkan, lalu ditunda karena potensi alarm palsu masih tinggi (lihat [Ditunda](#ditunda)).
4. **Pemisahan akun:** rekomendasi **satu database, file skema terpisah.** Alasannya:
   - Siswa dan guru berelasi langsung dengan peserta sesi, jawaban, paket soal, dan penugasan. Database terpisah memutus *foreign key* itu, sehingga integritas data (misalnya siswa yang dihapus padahal masih punya nilai) harus dijaga manual di kode.
   - Query yang menggabungkan akun dan data ujian (pantau, rekap, Excel) tidak bisa lagi memakai satu query.
   - Satu database berarti satu backup dan satu tempat mengatur akses, baik di Supabase maupun di server lokal.
   - Kebutuhan "mudah dimodifikasi" sudah terpenuhi dengan file `prisma/schema/akun.prisma` tersendiri. Bila nanti perlu pemisahan lebih tegas di dalam database, model akun bisa dipindah ke schema PostgreSQL `akun` di database yang sama.
5. **Zoom:** tombol perbesar/perkecil di sudut atas layar ujian, ditambah sakelar mode gelap/terang. Dipegang Jo (#3).
6. **Pengawas:** guru yang ditugaskan. Dipegang Gusti (#11), dengan penugasan dari admin oleh Raka (#12).

## Pilihan server: internet atau jaringan lokal

Belum diputuskan. Keputusan ini menentukan tugas Raka #1, #7, dan #13, jadi sebaiknya diambil sebelum Raka mulai.

Catatan istilah: "localhost" berarti satu komputer yang sama. Yang dimaksud di sini adalah **jaringan lokal (LAN)**: satu server di sekolah, dan HP siswa tersambung lewat Wi-Fi sekolah tanpa internet.

| | A. Cloud (Supabase + hosting) | B. Sepenuhnya jaringan lokal | C. Campuran |
|---|---|---|---|
| Database | Supabase | PostgreSQL di server sekolah | Lokal saat ujian, salinan ke cloud setelahnya |
| Saat ujian butuh internet | Ya | Tidak | Tidak |
| Guru menyusun soal dari rumah | Bisa | Tidak bisa, kecuali lewat VPN | Bisa, bila soal disusun di cloud lalu dikirim ke server lokal |
| Risiko utama | Internet sekolah putus atau lambat saat ratusan siswa ujian serentak | Server sekolah rusak atau mati listrik; Wi-Fi sekolah tidak kuat | Sinkronisasi dua arah rumit dan rawan konflik data |
| Backup | Bawaan Supabase (cek paketnya) | Dibuat sendiri, salinan harus dibawa keluar server | Cloud menjadi backup |
| Supabase dipakai? | Ya | **Tidak.** Supabase versi cloud butuh internet. Supabase bisa dipasang sendiri di server (self-host lewat Docker), tetapi terdiri dari banyak layanan dan berat untuk satu server sekolah. PostgreSQL biasa sudah cukup karena aplikasi ini hanya butuh database-nya | Ya, untuk sisi cloud |
| Usaha pengembangan | Sedang | Paling kecil (mirip demo sekarang, hanya ganti SQLite ke PostgreSQL) | Paling besar |

**Bila memilih B (jaringan lokal), kekhawatiran soal internet putus memang hilang, tetapi muncul kekhawatiran lain yang perlu dijawab:**

1. **Kapasitas Wi-Fi.** Ini titik lemah terbesar, lebih dari server. Satu access point rumahan biasanya kewalahan dengan puluhan HP sekaligus. Hitung jumlah siswa per ruang dan siapkan access point yang memadai. Pastikan juga Wi-Fi tidak memakai *client isolation*, supaya HP bisa menjangkau server.
2. **HTTPS di jaringan lokal.** Wake Lock (layar HP tetap menyala) hanya jalan lewat HTTPS. Cara demo (sertifikat mkcert) mengharuskan root CA dipasang di **setiap HP siswa**, dan itu tidak realistis untuk ratusan HP pribadi. Alternatif: domain sekolah sungguhan (misalnya `ujian.<domain-sekolah>`) yang diarahkan ke IP lokal server, dengan sertifikat Let's Encrypt lewat verifikasi DNS. HP tidak perlu dipasangi apa pun, tetapi pembaruan sertifikat tiap ±60 hari butuh internet sebentar.
3. **Server sebagai satu-satunya titik gagal.** Siapkan UPS, cadangan server (atau minimal laptop cadangan dengan salinan database terbaru), dan prosedur pindah server di tengah hari ujian.
4. **Backup ke luar server.** Salin database dan file unggahan ke penyimpanan lain setiap hari ujian selesai. Backup yang hanya ada di server yang sama ikut hilang bila server rusak.
5. **Akses dari luar sekolah.** Guru tidak bisa menyusun soal atau mengoreksi dari rumah, kecuali ada VPN atau jalur akses lain.
6. **Aturan "tanpa internet" di `CLAUDE.md` tetap berlaku**: tidak boleh ada CDN atau layanan eksternal, termasuk untuk editor rumus (Gusti #3).

**Bila memilih A (cloud):** pertanyaannya adalah kecepatan dan kestabilan internet sekolah untuk semua siswa serentak, rencana bila internet putus di tengah ujian, dan region Supabase (pilih Singapura). Hal khusus Supabase yang wajib dikerjakan Raka:
- Pakai URL **pooler** (Supavisor) untuk aplikasi dan URL **langsung** (`directUrl`) untuk migrasi.
- Semua tabel di schema `public` otomatis terbuka lewat API REST Supabase. Aplikasi ini mengakses database lewat Prisma di server, jadi **aktifkan RLS tanpa policy** (atau cabut akses `anon`/`authenticated`) di semua tabel. Kalau tidak, data siswa dan kunci jawaban bisa dibaca dari luar.
- File unggahan disimpan di **Supabase Storage** dengan bucket privat.
- Cek fitur backup sesuai paket Supabase (frekuensi dan point-in-time recovery berbeda per paket).

**Rekomendasi:** kalau internet sekolah belum terbukti stabil untuk semua siswa serentak, pilih **B** untuk ujian, karena paling dekat dengan demo yang sudah terbukti jalan dan paling sedikit perubahannya. Opsi C bisa dipertimbangkan nanti, setelah B stabil.

## Ditunda

- **Deteksi layar terbagi (split screen).** Ditunda 5 Desember 2026 karena potensi alarm palsu masih tinggi. Usulan awalnya: catat ukuran jendela sebelum ujian, beri peringatan dan paksa layar penuh bila ukuran atau rasio berubah drastis, maksimal 2 peringatan, terpisah dari hitungan pindah tab. Hal yang perlu dipecahkan sebelum dibahas lagi:
  - keyboard HP yang muncul saat mengetik esai mengecilkan tinggi jendela;
  - memutar HP (potret ↔ lanskap) mengubah rasio;
  - iPhone (Safari) tidak mendukung layar penuh untuk halaman biasa;
  - browser tidak mengizinkan layar penuh tanpa sentuhan siswa;
  - apa yang terjadi setelah peringatan ke-2.

## Pertanyaan tersisa

1. **Internet atau jaringan lokal?** Lihat [Pilihan server](#pilihan-server-internet-atau-jaringan-lokal).
2. **Jendela 15 menit foto hitungan** dihitung sejak siswa menekan Kumpulkan, atau sejak jam selesai sesi? Dokumen ini memakai "sejak siswa selesai".
