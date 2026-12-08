// Pengacakan deterministik per siswa: opsi (SOAL-10) dan urutan soal per jenis. Urutan sama setiap kali dimuat ulang.

function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function acakDeterministik<T>(items: T[], seed: number, salt: number): T[] {
  const rnd = mulberry32((seed ^ Math.imul(salt + 1, 2654435761)) >>> 0);
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Urutan kelompok jenis soal bila urutan soal diacak. */
export const URUTAN_JENIS = ['PG', 'PGK', 'BS', 'ESAI'];

/**
 * Urutan soal untuk satu siswa. `soal` sudah urut menurut nomor guru.
 * - `acak` mati: urutan guru dipertahankan.
 * - `acak` hidup: soal dikelompokkan PG → PGK → BS → ESAI, lalu diacak hanya di dalam kelompoknya.
 *   Deterministik per `seed` (peserta.seed), jadi urutan tetap sama setelah reload. Tiap kelompok punya salt sendiri
 *   (-1..-4, negatif agar tidak pernah sama dengan salt opsi = id soal), sehingga menambah soal esai tidak mengubah urutan PG.
 *   Jenis di luar daftar (seharusnya tidak ada) ditaruh paling akhir tanpa diacak, supaya tidak ada soal yang hilang.
 * Belum ada kode PRD untuk aturan ini; rujukannya docs/PEMBAGIAN-TUGAS.md (Jo #1, Gusti #4).
 */
export function urutkanSoal<T extends { tipe: string }>(soal: T[], seed: number, acak: boolean): T[] {
  if (!acak) return [...soal];
  const terurut = URUTAN_JENIS.flatMap((tipe, i) => acakDeterministik(soal.filter((s) => s.tipe === tipe), seed, -(i + 1)));
  return [...terurut, ...soal.filter((s) => !URUTAN_JENIS.includes(s.tipe))];
}

/**
 * Nomor yang dilihat siswa (posisi 1..n dalam urutannya) untuk tiap soal: Map id soal → nomor di layar.
 * Dipakai halaman koreksi agar guru bisa mencocokkan nomor yang ditulis siswa di kertas/foto hitungan. `soal` urut menurut nomor guru.
 */
export function nomorLayarSiswa<T extends { id: number; tipe: string }>(soal: T[], seed: number, acak: boolean) {
  return new Map(urutkanSoal(soal, seed, acak).map((s, i) => [s.id, i + 1]));
}

export function seedAcak() {
  return Math.floor(Math.random() * 2 ** 31);
}

/**
 * Acak urutan soal per siswa, hanya di dalam kelompok tipe yang sama (Jo #1).
 * Posisi setiap tipe tidak berubah: posisi yang tadinya PG tetap diisi soal PG, dan seterusnya,
 * sehingga tidak ada soal yang pindah kelompok dan susunan kelompok tetap seperti yang disusun guru.
 * Deterministik per seed, jadi urutannya sama setelah reload.
 */
export function acakPerTipe<T extends { tipe: string }>(soal: T[], seed: number): T[] {
  const perTipe = new Map<string, T[]>();
  for (const s of soal) perTipe.set(s.tipe, [...(perTipe.get(s.tipe) ?? []), s]);
  // Salt negatif agar tidak sama dengan salt pengacakan opsi (memakai id soal yang selalu positif).
  const teracak = new Map([...perTipe].map(([tipe, daftar], i) => [tipe, acakDeterministik(daftar, seed, -(i + 1))]));
  return soal.map((s) => teracak.get(s.tipe)!.shift()!);
}
