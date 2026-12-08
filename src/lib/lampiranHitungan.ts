// Lampiran foto/PDF lembar hitungan: hak akses dan data untuk halaman. Aturan unggahnya di aturanHitungan.ts.
import { adminLogin, guruLogin, siswaLogin } from './auth';
import { prisma } from './db';

/** Data lampiran yang dikirim ke komponen (tanpa nama file di disk). */
export type LampiranTampil = { id: number; tipe: string; ukuran: number; createdAt: string };

export function keTampil(l: { id: number; tipe: string; ukuran: number; createdAt: Date }): LampiranTampil {
  return { id: l.id, tipe: l.tipe, ukuran: l.ukuran, createdAt: l.createdAt.toISOString() };
}

export async function adaSoalHitungan(paketId: number) {
  return (await prisma.soal.count({ where: { paketId, hitungan: true } })) > 0;
}

/** Lampiran beberapa peserta sekaligus, urut waktu unggah: Map pesertaId → daftar. */
export async function lampiranPeserta(pesertaIds: number[]) {
  const baris = await prisma.lampiranHitungan.findMany({ where: { pesertaId: { in: pesertaIds } }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
  const peta = new Map<number, LampiranTampil[]>();
  for (const l of baris) peta.set(l.pesertaId, [...(peta.get(l.pesertaId) ?? []), keTampil(l)]);
  return peta;
}

/** Jumlah lampiran per peserta: Map pesertaId → jumlah (peserta tanpa lampiran tidak ada di Map). */
export async function jumlahLampiran(pesertaIds: number[]) {
  const g = await prisma.lampiranHitungan.groupBy({ by: ['pesertaId'], where: { pesertaId: { in: pesertaIds } }, _count: { _all: true } });
  return new Map(g.map((x) => [x.pesertaId, x._count._all]));
}

/**
 * Lampiran hanya boleh dibuka oleh:
 * 1. siswa pemiliknya;
 * 2. guru pengampu, yaitu guru yang mengajar mapel paket itu di kelas siswa (sama dengan hak koreksi dan log);
 * 3. admin yang grupnya mencakup kelas siswa (Admin Utama: semua).
 * Mengembalikan lampiran bila boleh, null bila tidak ada atau tidak berhak.
 */
export async function lampiranBolehDilihat(id: number) {
  const l = await prisma.lampiranHitungan.findUnique({
    where: { id },
    include: { peserta: { include: { siswa: { include: { kelas: true } }, sesi: { include: { paket: true } } } } },
  });
  if (!l) return null;
  const { siswa, sesi } = l.peserta;

  const s = await siswaLogin();
  if (s && s.siswa.id === siswa.id) return l;

  const g = await guruLogin();
  if (g && g.guru.penugasan.some((t) => t.kelasId === siswa.kelasId && t.mapelId === sesi.paket.mapelId)) return l;

  const a = await adminLogin();
  if (a && (a.admin.peran === 'UTAMA' || a.grupIds.includes(siswa.kelas.grupId))) return l;

  return null;
}
