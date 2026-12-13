import { pilihPesertaPerSiswa } from './aturanNilai';
import { prisma } from './db';
import { poinEsaiDariJson } from './kolomJson';
import { idInduk } from './kunciNilai';
import { hitungNilai, parseIsi } from './penilaian';

/**
 * REKAP-01: kumpulkan nilai per kelas per mapel (sesi reguler + susulan dengan paket mapel/jenis/tingkat yang sama).
 * Siswa yang ikut susulan memakai baris susulan (SUS-04).
 * P3-47: query setelah sesi dijalankan bersamaan, dan pencarian baris memakai Map, bukan filter/find bersarang.
 */
export async function rekapKelas(sesiId: number, kelasId: number) {
  const sesi = await prisma.sesiUjian.findUniqueOrThrow({ where: { id: sesiId }, include: { paket: { include: { mapel: true, guru: true } } } });
  const keluarga = { OR: [{ id: idInduk(sesi) }, { sesiIndukId: idInduk(sesi) }] };
  const [semuaSesi, kelas, siswa, peserta, penugasan] = await Promise.all([
    prisma.sesiUjian.findMany({
      where: keluarga,
      include: { paket: { include: { soal: { include: { opsi: true }, orderBy: { nomor: 'asc' } } } } },
      orderBy: { mulai: 'asc' },
    }),
    prisma.kelas.findUniqueOrThrow({ where: { id: kelasId } }),
    prisma.siswa.findMany({ where: { kelasId }, orderBy: { noUrut: 'asc' } }),
    // Diurutkan supaya baris yang dipilih pilihPesertaPerSiswa() pasti, tidak bergantung urutan fisik tabel.
    prisma.pesertaSesi.findMany({ where: { sesi: keluarga, siswa: { kelasId } }, include: { jawaban: true, nilai: true }, orderBy: { id: 'asc' } }),
    prisma.penugasan.findFirst({ where: { kelasId, mapelId: sesi.paket.mapelId }, include: { guru: true } }),
  ]);
  const sesiPerId = new Map(semuaSesi.map((s) => [s.id, s]));

  const baris = pilihPesertaPerSiswa(siswa, peserta, new Map(semuaSesi.map((s) => [s.id, s.tipe]))).map(({ siswa: s, peserta: p }) => {
    const ss = sesiPerId.get(p.sesiId)!;
    const jawaban = new Map(p.jawaban.map((j) => [j.soalId, parseIsi(j.isi)]));
    const poinEsai = poinEsaiDariJson(p.nilai?.poinEsai);
    const h = hitungNilai(ss.paket.soal, jawaban, poinEsai, ss.paket);
    return {
      pesertaId: p.id,
      sesiId: p.sesiId,
      siswa: s,
      tipeSesi: ss.tipe,
      kehadiran: p.kehadiran,
      jamMasuk: p.jamMasuk,
      jamKumpul: p.jamKumpul,
      caraKumpul: p.caraKumpul,
      dijawab: h.dijawab,
      totalSoal: ss.paket.soal.length,
      skorObjektif: h.skorObjektif,
      totalObjektif: h.totalObjektif,
      nilaiSaran: p.jamMasuk ? h.nilaiSaran : null,
      nilaiAkhir: p.nilai?.nilaiAkhir ?? null,
      sudahDikoreksi: p.nilai?.nilaiAkhir != null,
      pelanggaran: p.pelanggaran,
      durasiKeluarDetik: p.durasiKeluarDetik,
      sirine: p.sirine,
      catatan: p.nilai?.catatan ?? null,
    };
  });

  return { sesi, semuaSesi, kelas, baris, guruPengampu: penugasan?.guru.nama ?? sesi.paket.guru.nama };
}
