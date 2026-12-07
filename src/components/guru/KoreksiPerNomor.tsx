'use client';

import { Calculator, Check, Loader2, Pencil } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { srcGambar } from '@/components/ujian/TampilanSoal';
import { angkaDesimal } from '@/lib/format';

type Baris = {
  pesertaId: number;
  nama: string;
  noUrut: number;
  susulan: boolean;
  jawaban: string | null;
  poin: number | null;
  /** Alasan baris belum bisa dinilai (mis. sesi susulan belum ditutup); null bila bisa. */
  terkunci: string | null;
  hrefSiswa: string;
};

type Props = {
  soal: { id: number; nomor: number; teks: string; gambar: string[]; bobot: number; hitungan: boolean; pedoman: string | null };
  baris: Baris[];
};

/** Isian poin guru → angka (koma atau titik desimal); kosong = belum dinilai. */
function bacaPoin(teks: string, bobot: number): { ok: true; poin: number | null } | { ok: false; pesan: string } {
  const t = teks.trim().replace(',', '.');
  if (t === '') return { ok: true, poin: null };
  if (!/^\d+(\.\d+)?$/.test(t) || Number(t) > bobot) return { ok: false, pesan: `Isi angka 0–${bobot}.` };
  return { ok: true, poin: Number(t) };
}

/**
 * Koreksi esai per nomor: satu soal, jawaban semua siswa sekelas. Poin tiap siswa disimpan sendiri-sendiri
 * (saat kolom ditinggalkan atau Enter) lewat PUT /api/guru/nilai/[pesertaId]/esai/[soalId], tanpa menyentuh soal lain.
 */
export function KoreksiPerNomor({ soal, baris }: Props) {
  const [isian, setIsian] = useState<Record<number, string>>(() => Object.fromEntries(baris.map((b) => [b.pesertaId, b.poin == null ? '' : angkaDesimal(b.poin)])));
  const [tersimpan, setTersimpan] = useState<Record<number, number | null>>(() => Object.fromEntries(baris.map((b) => [b.pesertaId, b.poin])));
  const [menyimpan, setMenyimpan] = useState<Record<number, boolean>>({});
  const [galat, setGalat] = useState<Record<number, string | null>>({});
  const [samarkan, setSamarkan] = useState(false);
  const bisaDinilai = baris.filter((b) => !b.terkunci);
  const sudah = bisaDinilai.filter((b) => tersimpan[b.pesertaId] != null).length;

  async function simpan(pesertaId: number) {
    const v = bacaPoin(isian[pesertaId] ?? '', soal.bobot);
    if (!v.ok) return setGalat((g) => ({ ...g, [pesertaId]: v.pesan }));
    const poin = v.poin;
    setGalat((g) => ({ ...g, [pesertaId]: null }));
    if (poin === tersimpan[pesertaId]) return;
    setMenyimpan((m) => ({ ...m, [pesertaId]: true }));
    const r = await fetch(`/api/guru/nilai/${pesertaId}/esai/${soal.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ poin }),
    }).catch(() => null);
    const j = await r?.json().catch(() => null);
    setMenyimpan((m) => ({ ...m, [pesertaId]: false }));
    if (!r?.ok) return setGalat((g) => ({ ...g, [pesertaId]: j?.pesan ?? 'Gagal menyimpan. Periksa koneksi lalu coba lagi.' }));
    setTersimpan((t) => ({ ...t, [pesertaId]: poin }));
  }

  /** Enter: pindah ke kolom siswa berikutnya; berpindah fokus memicu simpan lewat onBlur. */
  function lanjut(pesertaId: number, el: HTMLInputElement) {
    const berikut = bisaDinilai[bisaDinilai.findIndex((b) => b.pesertaId === pesertaId) + 1];
    if (berikut) document.getElementById(`poin-${berikut.pesertaId}`)?.focus();
    else el.blur();
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px] lg:items-start">
      <aside className="kartu p-4 lg:sticky lg:top-4 lg:order-last">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy font-heading text-sm font-bold text-white">{soal.nomor}</span>
          <span className="lencana bg-slate-100 text-slate-700">Esai</span>
          <span className="lencana bg-slate-100 text-slate-700">Bobot {soal.bobot}</span>
          {soal.hitungan && (
            <span className="lencana bg-amber-100 text-amber-800">
              <Calculator className="h-3 w-3" /> Hitungan · cek kertas
            </span>
          )}
        </div>
        <p className="mt-3 whitespace-pre-wrap text-[15px]">{soal.teks}</p>
        {soal.gambar.map((g) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={g} src={srcGambar(g)} alt="" className="mt-2 max-h-48 rounded-lg border border-slate-200 bg-white" />
        ))}
        {soal.pedoman && (
          <p className="mt-3 rounded-lg bg-slate-50 p-2.5 text-sm text-slate-600">
            <strong className="text-slate-800">Pedoman:</strong> {soal.pedoman}
          </p>
        )}
        <div className="mt-4 rounded-xl bg-navy-light p-3">
          <div className="text-xs text-navy">Sudah dinilai</div>
          <div className="angka font-heading text-2xl font-bold text-navy">
            {sudah}/{bisaDinilai.length}
          </div>
        </div>
        <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-navy" checked={samarkan} onChange={(e) => setSamarkan(e.target.checked)} />
          Sembunyikan nama siswa saat menilai
        </label>
        <p className="mt-3 text-xs text-slate-500">
          Poin tersimpan otomatis saat kolom ditinggalkan atau Enter ditekan (Enter juga pindah ke siswa berikutnya). Kosongkan kolom untuk menandai belum dinilai. Nilai Akhir tetap
          diisi di halaman koreksi per siswa.
        </p>
      </aside>

      <section className="space-y-3">
        {baris.map((b, i) => {
          const v = bacaPoin(isian[b.pesertaId] ?? '', soal.bobot);
          const belumDisimpan = !v.ok || v.poin !== tersimpan[b.pesertaId];
          return (
            <article key={b.pesertaId} className="kartu p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="angka flex h-8 min-w-[32px] items-center justify-center rounded-lg bg-slate-100 px-2 font-heading text-sm font-bold text-slate-600">
                  {samarkan ? i + 1 : b.noUrut}
                </span>
                <span className="font-semibold">{samarkan ? `Siswa ${i + 1}` : b.nama}</span>
                {b.susulan && !samarkan && <span className="lencana bg-violet-100 text-violet-700">Susulan</span>}
                <span className="ml-auto text-xs">
                  {menyimpan[b.pesertaId] ? (
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Menyimpan…
                    </span>
                  ) : galat[b.pesertaId] ? (
                    <span className="font-medium text-rose-700">{galat[b.pesertaId]}</span>
                  ) : b.terkunci ? null : belumDisimpan ? (
                    <span className="lencana bg-amber-100 text-amber-800">Belum disimpan</span>
                  ) : tersimpan[b.pesertaId] != null ? (
                    <span className="lencana bg-emerald-100 text-emerald-700">
                      <Check className="h-3.5 w-3.5" /> Tersimpan
                    </span>
                  ) : (
                    <span className="lencana bg-slate-100 text-slate-600">Belum dinilai</span>
                  )}
                </span>
              </div>
              <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
                {b.jawaban?.trim() ? <p className="whitespace-pre-wrap">{b.jawaban}</p> : <em className="text-slate-400">Tidak dijawab</em>}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <label htmlFor={`poin-${b.pesertaId}`} className="font-medium">
                  Poin
                </label>
                <input
                  id={`poin-${b.pesertaId}`}
                  className="input w-24 min-h-[40px] text-center angka"
                  inputMode="decimal"
                  autoComplete="off"
                  value={isian[b.pesertaId] ?? ''}
                  disabled={!!b.terkunci}
                  onChange={(e) => setIsian((x) => ({ ...x, [b.pesertaId]: e.target.value.replace(/[^\d.,]/g, '') }))}
                  onBlur={() => simpan(b.pesertaId)}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter') return;
                    e.preventDefault();
                    lanjut(b.pesertaId, e.currentTarget);
                  }}
                  placeholder="—"
                />
                <span className="text-slate-500">dari {soal.bobot}</span>
                <Link href={b.hrefSiswa} className="btn-garis btn-kecil ml-auto">
                  <Pencil className="h-3.5 w-3.5" /> Koreksi siswa ini
                </Link>
              </div>
              {b.terkunci && <p className="mt-2 text-xs text-slate-500">{b.terkunci}</p>}
            </article>
          );
        })}
        {!baris.length && <div className="kartu p-10 text-center text-slate-500">Belum ada siswa di kelas ini yang mengikuti ujian.</div>}
      </section>
    </div>
  );
}
