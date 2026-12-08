import { randomBytes } from 'crypto';
import { NextResponse } from 'next/server';
import { alasanTolakBerkas, alasanTolakUnggah, EKSTENSI_LAMPIRAN, kenaliLampiran, MAKS_LAMPIRAN, MAKS_UKURAN_LAMPIRAN } from '@/lib/aturanHitungan';
import { prisma } from '@/lib/db';
import { adaSoalHitungan, keTampil } from '@/lib/lampiranHitungan';
import { catatLog, konteksDari } from '@/lib/log';
import { hapusBerkasHitungan, simpanBerkasHitungan } from '@/lib/unggahan';
import { GalatUjian, jawabGalat, konteksUjian } from '@/lib/ujianSiswa';

/** Ruang untuk pembatas multipart di atas ukuran berkas maksimal. */
const SISA_MULTIPART = 64 * 1024;

/**
 * Unggah satu foto/PDF lembar hitungan setelah kumpul (docs/PEMBAGIAN-TUGAS.md Jo #2). Form: `berkas`.
 * Syarat waktu di alasanTolakUnggah(); jenis berkas dikenali dari isinya (kenaliLampiran), bukan dari nama file.
 */
export async function POST(req: Request, { params }: { params: Promise<{ sesiId: string }> }) {
  try {
    const { sesiId } = await params;
    const k = await konteksUjian(Number(sesiId));
    const alasan = alasanTolakUnggah({
      adaHitungan: await adaSoalHitungan(k.sesi.paketId),
      jamMasuk: k.peserta.jamMasuk,
      jamKumpul: k.peserta.jamKumpul,
      menit: k.t.menitUnggahHitungan,
      now: k.now,
    });
    if (alasan) throw new GalatUjian(409, alasan);
    if (Number(req.headers.get('content-length') ?? 0) > MAKS_UKURAN_LAMPIRAN + SISA_MULTIPART) throw new GalatUjian(400, 'Ukuran berkas maksimal 5 MB.');

    const form = await req.formData().catch(() => null);
    const berkas = form?.get('berkas');
    if (!(berkas instanceof File) || berkas.size === 0) throw new GalatUjian(400, 'Berkas tidak ditemukan.');
    const isi = Buffer.from(await berkas.arrayBuffer());
    const tipe = kenaliLampiran(isi);
    const sudah = await prisma.lampiranHitungan.count({ where: { pesertaId: k.peserta.id } });
    const tolak = alasanTolakBerkas({ jumlahSudah: sudah, ukuran: isi.length, tipe });
    if (tolak || !tipe) throw new GalatUjian(400, tolak ?? 'Format berkas harus JPG, PNG, atau PDF.');

    const nama = `${k.peserta.id}-${Date.now()}-${randomBytes(4).toString('hex')}${EKSTENSI_LAMPIRAN[tipe]}`;
    await simpanBerkasHitungan(nama, isi);
    let baru;
    try {
      // Jumlah dicek ulang di dalam transaksi agar dua unggahan bersamaan tidak melewati batas.
      baru = await prisma.$transaction(async (tx) => {
        if ((await tx.lampiranHitungan.count({ where: { pesertaId: k.peserta.id } })) >= MAKS_LAMPIRAN) {
          throw new GalatUjian(400, `Maksimal ${MAKS_LAMPIRAN} berkas. Hapus salah satu bila ingin menggantinya.`);
        }
        return tx.lampiranHitungan.create({ data: { pesertaId: k.peserta.id, namaFile: nama, tipe, ukuran: isi.length } });
      });
    } catch (e) {
      await hapusBerkasHitungan(nama);
      throw e;
    }
    await catatLog({
      kode: 'HITUNGAN_DIUNGGAH',
      aktorTipe: 'SISWA',
      aktorId: k.login.siswa.id,
      pesertaId: k.peserta.id,
      sesiId: k.sesi.id,
      data: { tipe, ukuran: isi.length },
      ctx: konteksDari(req),
    });
    return NextResponse.json({ lampiran: keTampil(baru) });
  } catch (e) {
    return jawabGalat(e);
  }
}
