'use client';

import { Camera, FileText, ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { MAKS_UKURAN_LAMPIRAN } from '@/lib/aturanHitungan';
import { jam, ukuranBerkas } from '@/lib/format';
import { formatSisa, jamServerSekarang } from '@/lib/jamServer';
import type { InfoUnggah, LampiranSiswa } from './tipe';

/** Sisi terpanjang foto setelah dikecilkan. Tulisan tangan satu halaman tetap terbaca, ukurannya jadi ratusan KB. */
const SISI_MAKS = 2000;
const MUTU_JPEG = 0.82;

/**
 * Kecilkan foto kamera (3–8 MB) di perangkat sebelum dikirim, supaya unggahan ratusan siswa tidak membebani jaringan.
 * Arah foto dari EXIF sudah diterapkan browser saat menggambar. PDF, dan foto yang gagal dibaca browser, dikirim apa adanya;
 * server tetap memeriksa jenisnya dari isi berkas.
 */
async function kecilkanFoto(berkas: File): Promise<Blob> {
  if (!berkas.type.startsWith('image/')) return berkas;
  const url = URL.createObjectURL(berkas);
  try {
    const img = await new Promise<HTMLImageElement>((ok, gagal) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = gagal;
      i.src = url;
    });
    const skala = Math.min(1, SISI_MAKS / Math.max(img.naturalWidth, img.naturalHeight));
    const kanvas = document.createElement('canvas');
    kanvas.width = Math.round(img.naturalWidth * skala);
    kanvas.height = Math.round(img.naturalHeight * skala);
    const ctx = kanvas.getContext('2d');
    if (!ctx) return berkas;
    ctx.fillStyle = '#fff'; // PNG transparan diberi latar putih
    ctx.fillRect(0, 0, kanvas.width, kanvas.height);
    ctx.drawImage(img, 0, 0, kanvas.width, kanvas.height);
    const hasil = await new Promise<Blob | null>((ok) => kanvas.toBlob(ok, 'image/jpeg', MUTU_JPEG));
    return hasil && hasil.size < berkas.size ? hasil : berkas;
  } catch {
    return berkas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Panel di layar "Jawaban telah terkirim": unggah foto/PDF lembar hitungan selama jendela unggah masih terbuka. */
export function UnggahHitungan({ sesiId, info }: { sesiId: number; info: InfoUnggah }) {
  const [lampiran, setLampiran] = useState<LampiranSiswa[]>(info.lampiran);
  const [now, setNow] = useState(() => jamServerSekarang());
  const [proses, setProses] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [konfirmasiHapus, setKonfirmasiHapus] = useState<number | null>(null);
  const kamera = useRef<HTMLInputElement>(null);
  const pilihBerkas = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(jamServerSekarang()), 1000);
    return () => clearInterval(id);
  }, []);

  const sisa = info.batas ? Date.parse(info.batas) - now : 0;
  const buka = sisa > 0;
  const sisaSlot = info.maks - lampiran.length;

  async function unggah(daftar: File[]) {
    if (!daftar.length) return;
    setGalat(null);
    const dipakai = daftar.slice(0, Math.max(0, sisaSlot));
    const catatan: string[] = daftar.length > dipakai.length ? [`Hanya ${dipakai.length} berkas pertama yang diunggah (maksimal ${info.maks}).`] : [];
    for (const [i, berkas] of dipakai.entries()) {
      setProses(dipakai.length > 1 ? `Mengunggah ${i + 1} dari ${dipakai.length}…` : 'Mengunggah…');
      const isi = await kecilkanFoto(berkas);
      if (isi.size > MAKS_UKURAN_LAMPIRAN) {
        catatan.push(`${berkas.name}: ukuran maksimal 5 MB.`);
        continue;
      }
      const form = new FormData();
      form.append('berkas', isi, berkas.name);
      try {
        const r = await fetch(`/api/ujian/${sesiId}/hitungan`, { method: 'POST', body: form });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) {
          catatan.push(j.pesan ?? 'Gagal mengunggah berkas.');
          if (r.status === 409 || r.status === 401) break; // waktu habis atau login berakhir: berkas berikutnya pasti ditolak juga
          continue;
        }
        setLampiran((l) => [...l, j.lampiran as LampiranSiswa]);
      } catch {
        catatan.push('Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.');
        break;
      }
    }
    setProses(null);
    if (catatan.length) setGalat(catatan.join(' '));
  }

  async function hapus(id: number) {
    setKonfirmasiHapus(null);
    setGalat(null);
    setProses('Menghapus…');
    try {
      const r = await fetch(`/api/ujian/${sesiId}/hitungan/${id}`, { method: 'DELETE' });
      const j = await r.json().catch(() => ({}));
      if (r.ok) setLampiran((l) => l.filter((x) => x.id !== id));
      else setGalat(j.pesan ?? 'Gagal menghapus berkas.');
    } catch {
      setGalat('Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.');
    } finally {
      setProses(null);
    }
  }

  const pilih = (e: React.ChangeEvent<HTMLInputElement>) => {
    const daftar = Array.from(e.target.files ?? []);
    e.target.value = ''; // agar memilih berkas yang sama lagi tetap memicu onChange
    void unggah(daftar);
  };

  return (
    <section className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-left" aria-label="Unggah foto lembar hitungan">
      <h2 className="flex items-center gap-2 font-heading text-base font-bold text-amber-950">
        <Camera className="h-5 w-5" /> Foto lembar hitungan
      </h2>
      {buka ? (
        <p className="mt-1 text-sm leading-relaxed text-amber-950">
          Potret kertas coretan soal hitungan, lalu unggah sebelum pukul <strong>{jam(info.batas)} WIB</strong> (sisa{' '}
          <strong className="angka font-mono">{formatSisa(sisa)}</strong>). Pastikan tulisan terbaca dan nomor soal di kertas sama dengan nomor di layar Anda.
          Setelah itu serahkan kertasnya kepada pengawas.
        </p>
      ) : (
        <p className="mt-1 text-sm text-amber-950">
          {info.batas ? `Waktu unggah berakhir pukul ${jam(info.batas)} WIB.` : 'Unggah foto hitungan sedang tidak diaktifkan.'}{' '}
          {lampiran.length ? `${lampiran.length} berkas sudah terkirim ke guru.` : 'Tidak ada berkas yang diunggah.'}
        </p>
      )}

      {lampiran.length > 0 && (
        <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
          {lampiran.map((l, i) => (
            <li key={l.id} className="overflow-hidden rounded-lg border border-amber-200 bg-white">
              <a href={`/api/hitungan/${l.id}`} target="_blank" rel="noopener noreferrer" className="block aspect-[3/4]" aria-label={`Buka berkas ${i + 1}`}>
                {l.tipe === 'application/pdf' ? (
                  <span className="flex h-full flex-col items-center justify-center gap-1 text-rose-700">
                    <FileText className="h-7 w-7" />
                    <span className="text-xs font-bold">PDF</span>
                  </span>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/hitungan/${l.id}`} alt={`Foto hitungan ${i + 1}`} className="h-full w-full object-cover" />
                )}
              </a>
              <div className="flex items-center justify-between gap-1 px-1.5 py-1 text-[11px] text-slate-500">
                <span className="angka">{ukuranBerkas(l.ukuran)}</span>
                {buka &&
                  (konfirmasiHapus === l.id ? (
                    <button type="button" className="font-semibold text-rose-700" onClick={() => hapus(l.id)} disabled={!!proses}>
                      Yakin hapus?
                    </button>
                  ) : (
                    <button type="button" className="text-slate-500 hover:text-rose-700" onClick={() => setKonfirmasiHapus(l.id)} disabled={!!proses} aria-label={`Hapus berkas ${i + 1}`}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ))}
              </div>
            </li>
          ))}
        </ul>
      )}

      {buka && (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" className="btn-primer" onClick={() => kamera.current?.click()} disabled={!!proses || sisaSlot <= 0}>
              <Camera className="h-4 w-4" /> Ambil foto
            </button>
            <button type="button" className="btn-garis" onClick={() => pilihBerkas.current?.click()} disabled={!!proses || sisaSlot <= 0}>
              <ImagePlus className="h-4 w-4" /> Pilih berkas
            </button>
          </div>
          {/* capture membuka kamera belakang langsung di HP; di laptop tetap berupa pemilih berkas biasa. */}
          <input ref={kamera} type="file" accept="image/*" capture="environment" className="hidden" onChange={pilih} />
          <input ref={pilihBerkas} type="file" accept="image/jpeg,image/png,application/pdf" multiple className="hidden" onChange={pilih} />
          <p className="mt-2 text-xs text-amber-900">
            {lampiran.length} dari {info.maks} berkas · JPG, PNG, atau PDF, maksimal 5 MB per berkas. Foto dikecilkan otomatis sebelum dikirim.
          </p>
        </>
      )}

      {proses && (
        <p className="mt-2 flex items-center gap-2 text-sm text-amber-950">
          <Loader2 className="h-4 w-4 animate-spin" /> {proses}
        </p>
      )}
      {galat && (
        <p role="alert" className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {galat}
        </p>
      )}
    </section>
  );
}
