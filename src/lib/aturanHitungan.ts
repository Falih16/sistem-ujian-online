// Aturan unggah foto/PDF lembar hitungan oleh siswa setelah kumpul (fungsi murni, tanpa akses database).
// Belum ada kode PRD untuk aturan ini; rujukannya docs/PEMBAGIAN-TUGAS.md (Jo #2, Gusti #6, Raka #15).

/** Jumlah berkas per siswa per sesi. */
export const MAKS_LAMPIRAN = 5;
/** Ukuran per berkas. Foto dikecilkan dulu di perangkat siswa, jadi biasanya hanya ratusan KB. */
export const MAKS_UKURAN_LAMPIRAN = 5 * 1024 * 1024;
/** Batas atas jendela unggah yang boleh diatur admin (menit). 0 = fitur nonaktif. */
export const MAKS_MENIT_UNGGAH = 60;

export type TipeLampiran = 'image/png' | 'image/jpeg' | 'application/pdf';
export const EKSTENSI_LAMPIRAN: Record<TipeLampiran, string> = { 'image/png': '.png', 'image/jpeg': '.jpg', 'application/pdf': '.pdf' };

const TANDA_PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const TANDA_JPG = [0xff, 0xd8, 0xff];
const TANDA_PDF = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"

/** Jenis berkas dari tanda tangan isinya, bukan dari nama atau Content-Type kiriman klien. */
export function kenaliLampiran(isi: Uint8Array): TipeLampiran | null {
  const diawali = (tanda: number[]) => isi.length >= tanda.length && tanda.every((b, i) => isi[i] === b);
  if (diawali(TANDA_PNG)) return 'image/png';
  if (diawali(TANDA_JPG)) return 'image/jpeg';
  if (diawali(TANDA_PDF)) return 'application/pdf';
  return null;
}

/** Batas akhir unggah = jamKumpul + menit. null bila belum kumpul atau fitur nonaktif (menit 0). */
export function batasUnggah(jamKumpul: Date | null, menit: number): Date | null {
  if (!jamKumpul || !(menit > 0)) return null;
  return new Date(jamKumpul.getTime() + menit * 60_000);
}

/**
 * Alasan siswa tidak boleh menambah atau menghapus lampiran saat ini; null bila boleh.
 * Syarat: paket berisi soal hitungan, fitur aktif, siswa sudah masuk dan sudah kumpul (manual, otomatis, atau paksa admin),
 * dan jam server belum melewati batas (batasnya masih boleh).
 */
export function alasanTolakUnggah(a: { adaHitungan: boolean; jamMasuk: Date | null; jamKumpul: Date | null; menit: number; now: Date }): string | null {
  if (!a.adaHitungan) return 'Ujian ini tidak memiliki soal hitungan.';
  if (!(a.menit > 0)) return 'Unggah foto hitungan sedang tidak diaktifkan.';
  const batas = batasUnggah(a.jamMasuk ? a.jamKumpul : null, a.menit);
  if (!batas) return 'Foto hitungan baru bisa diunggah setelah jawaban dikumpulkan.';
  if (a.now.getTime() > batas.getTime()) return 'Waktu unggah foto hitungan sudah berakhir.';
  return null;
}

/** Alasan sebuah berkas ditolak (jumlah, ukuran, format); null bila diterima. */
export function alasanTolakBerkas(a: { jumlahSudah: number; ukuran: number; tipe: TipeLampiran | null }): string | null {
  if (a.jumlahSudah >= MAKS_LAMPIRAN) return `Maksimal ${MAKS_LAMPIRAN} berkas. Hapus salah satu bila ingin menggantinya.`;
  if (a.ukuran > MAKS_UKURAN_LAMPIRAN) return 'Ukuran berkas maksimal 5 MB.';
  if (!a.tipe) return 'Format berkas harus JPG, PNG, atau PDF.';
  return null;
}

/** Isian admin untuk lama jendela unggah: bilangan bulat 0–60 menit (0 = nonaktif). */
export function validasiMenitUnggah(x: unknown): { ok: true; menit: number } | { ok: false; pesan: string } {
  const n = typeof x === 'number' ? x : typeof x === 'string' && x.trim() !== '' ? Number(x) : NaN;
  if (!Number.isInteger(n) || n < 0 || n > MAKS_MENIT_UNGGAH) {
    return { ok: false, pesan: `Jendela unggah foto hitungan harus bilangan bulat 0–${MAKS_MENIT_UNGGAH} menit (0 = nonaktif).` };
  }
  return { ok: true, menit: n };
}
