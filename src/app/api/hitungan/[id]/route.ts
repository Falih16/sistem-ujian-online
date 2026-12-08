import { EKSTENSI_LAMPIRAN, type TipeLampiran } from '@/lib/aturanHitungan';
import { lampiranBolehDilihat } from '@/lib/lampiranHitungan';
import { bacaBerkasHitungan } from '@/lib/unggahan';

/**
 * Foto/PDF lembar hitungan siswa, hanya untuk yang berhak (lampiranBolehDilihat): siswa pemilik, guru pengampu, admin grupnya.
 * Tanpa hak dijawab 404, bukan 403, agar keberadaan berkas tidak terbongkar (sama seperti /api/gambar).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const l = Number.isSafeInteger(id) && id > 0 ? await lampiranBolehDilihat(id) : null;
  if (!l) return new Response('Tidak ditemukan', { status: 404 });
  try {
    const isi = await bacaBerkasHitungan(l.namaFile);
    const pdf = l.tipe === 'application/pdf';
    return new Response(new Uint8Array(isi), {
      headers: {
        'Content-Type': l.tipe,
        'Content-Disposition': `inline; filename="hitungan-${l.id}${EKSTENSI_LAMPIRAN[l.tipe as TipeLampiran] ?? ''}"`,
        'Cache-Control': 'private, max-age=600',
        'X-Content-Type-Options': 'nosniff',
        // Gambar disajikan tanpa izin skrip apa pun. PDF tidak diberi CSP ini karena memblokir penampil PDF bawaan browser.
        ...(pdf ? {} : { 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'" }),
      },
    });
  } catch {
    return new Response('Tidak ditemukan', { status: 404 });
  }
}
