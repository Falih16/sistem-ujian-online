import { NextResponse } from 'next/server';
import { alasanTolakUnggah } from '@/lib/aturanHitungan';
import { prisma } from '@/lib/db';
import { adaSoalHitungan } from '@/lib/lampiranHitungan';
import { catatLog, konteksDari } from '@/lib/log';
import { hapusBerkasHitungan } from '@/lib/unggahan';
import { GalatUjian, jawabGalat, konteksUjian } from '@/lib/ujianSiswa';

/** Siswa menghapus lampiran hitungannya sendiri, hanya selama jendela unggah masih terbuka (mis. foto buram, mau diganti). */
export async function DELETE(req: Request, { params }: { params: Promise<{ sesiId: string; id: string }> }) {
  try {
    const { sesiId, id } = await params;
    const k = await konteksUjian(Number(sesiId));
    const lampiranId = Number(id);
    const l = Number.isSafeInteger(lampiranId) ? await prisma.lampiranHitungan.findFirst({ where: { id: lampiranId, pesertaId: k.peserta.id } }) : null;
    if (!l) throw new GalatUjian(404, 'Berkas tidak ditemukan.');
    const alasan = alasanTolakUnggah({
      adaHitungan: await adaSoalHitungan(k.sesi.paketId),
      jamMasuk: k.peserta.jamMasuk,
      jamKumpul: k.peserta.jamKumpul,
      menit: k.t.menitUnggahHitungan,
      now: k.now,
    });
    if (alasan) throw new GalatUjian(409, alasan);
    await prisma.lampiranHitungan.delete({ where: { id: l.id } });
    await hapusBerkasHitungan(l.namaFile);
    await catatLog({
      kode: 'HITUNGAN_DIHAPUS',
      aktorTipe: 'SISWA',
      aktorId: k.login.siswa.id,
      pesertaId: k.peserta.id,
      sesiId: k.sesi.id,
      data: { tipe: l.tipe, ukuran: l.ukuran },
      ctx: konteksDari(req),
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return jawabGalat(e);
  }
}
