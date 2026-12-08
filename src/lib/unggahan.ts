import { mkdir, readFile, unlink, writeFile } from 'fs/promises';
import path from 'path';
import { FOLDER_DASAR } from './penyimpanan';

/** Folder gambar soal: folder dasar unggahan (`UPLOAD_DIR`, default `data/uploads`). */
export const FOLDER_UNGGAHAN = FOLDER_DASAR;

/** Foto/PDF lembar hitungan siswa: terpisah dari gambar soal dan hanya disajikan lewat /api/hitungan/[id]. */
export const FOLDER_HITUNGAN = path.join(process.cwd(), 'data', 'hitungan');

export function namaAman(nama: string) {
  const base = path.basename(nama);
  return /^[a-zA-Z0-9._-]+$/.test(base) ? base : null;
}

// Penyimpanan lampiran hitungan lewat tiga fungsi ini saja, supaya pindah ke penyimpanan lain (mis. Supabase Storage)
// cukup mengubah modul ini (docs/PEMBAGIAN-TUGAS.md, Raka). Nama file dibuat server, tetap disaring namaAman().

function jalurHitungan(nama: string) {
  const aman = namaAman(nama);
  if (!aman || aman !== nama) throw new Error(`Nama file lampiran tidak sah: ${nama}`);
  return path.join(FOLDER_HITUNGAN, aman);
}

export async function simpanBerkasHitungan(nama: string, isi: Uint8Array) {
  await mkdir(FOLDER_HITUNGAN, { recursive: true });
  await writeFile(jalurHitungan(nama), isi);
}

export async function bacaBerkasHitungan(nama: string) {
  return readFile(jalurHitungan(nama));
}

/** Hapus file lampiran; file yang sudah tidak ada dianggap berhasil. */
export async function hapusBerkasHitungan(nama: string) {
  await unlink(jalurHitungan(nama)).catch((e: NodeJS.ErrnoException) => {
    if (e.code !== 'ENOENT') throw e;
  });
}
