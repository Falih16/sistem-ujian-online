import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { GalatApi, jawabGalatApi } from '@/lib/guruApi';
import { catatLog, konteksDari } from '@/lib/log';
import { aksesSesiPengawas } from '@/lib/pengawas';

/**
 * Tindakan guru pengawas. Hanya reset login siswa (mis. pindah perangkat);
 * paksa kumpul dan perubahan token tetap wewenang admin.
 */
export async function POST(req: Request, { params }: { params: Promise<{ sesiId: string }> }) {
  try {
    const { guru, sesi } = await aksesSesiPengawas(Number((await params).sesiId));
    const b = await req.json();
    if (b.aksi !== 'RESET_LOGIN') throw new GalatApi(403, 'Tindakan ini hanya dapat dilakukan admin.');
    const p = await prisma.pesertaSesi.findFirst({ where: { id: Number(b.pesertaId), sesiId: sesi.id }, include: { siswa: true } });
    if (!p) throw new GalatApi(404, 'Peserta tidak ditemukan.');
    await prisma.sesiLogin.updateMany({ where: { akunTipe: 'SISWA', akunId: p.siswaId, aktif: true }, data: { aktif: false } });
    await catatLog({
      kode: 'RESET_LOGIN',
      aktorTipe: 'GURU',
      aktorId: guru.id,
      sesiId: sesi.id,
      pesertaId: p.id,
      data: { pengawas: guru.nama, siswa: p.siswa.nama },
      ctx: konteksDari(req),
    });
    return NextResponse.json({ ok: true, pesan: `Login ${p.siswa.nama} direset. Siswa dapat login di perangkat lain dan melanjutkan jawabannya.` });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
