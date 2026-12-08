import { describe, expect, it } from 'vitest';
import { nomorLayarSiswa, urutkanSoal } from '../src/lib/acak';
import {
  alasanTolakBerkas,
  alasanTolakUnggah,
  batasUnggah,
  kenaliLampiran,
  MAKS_LAMPIRAN,
  MAKS_UKURAN_LAMPIRAN,
  validasiMenitUnggah,
} from '../src/lib/aturanHitungan';

const bait = (...b: number[]) => new Uint8Array(b);
const teks = (s: string) => new TextEncoder().encode(s);

describe('foto lembar hitungan', () => {
  it('jenis berkas dikenali dari isinya, bukan dari nama', () => {
    expect(kenaliLampiran(bait(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00))).toBe('image/png');
    expect(kenaliLampiran(bait(0xff, 0xd8, 0xff, 0xe0, 0x00))).toBe('image/jpeg');
    expect(kenaliLampiran(teks('%PDF-1.7\n'))).toBe('application/pdf');
    // GIF, HTML yang menyamar, berkas kosong, dan PNG terpotong ditolak.
    expect(kenaliLampiran(teks('GIF89a'))).toBeNull();
    expect(kenaliLampiran(teks('<html><script>'))).toBeNull();
    expect(kenaliLampiran(bait())).toBeNull();
    expect(kenaliLampiran(bait(0x89, 0x50, 0x4e, 0x47))).toBeNull();
  });

  it('jendela unggah dihitung sejak siswa mengumpulkan; 0 menit = nonaktif', () => {
    const kumpul = new Date('2026-12-08T03:00:00Z');
    expect(batasUnggah(kumpul, 15)?.toISOString()).toBe('2026-12-08T03:15:00.000Z');
    expect(batasUnggah(kumpul, 0)).toBeNull();
    expect(batasUnggah(null, 15)).toBeNull();
  });

  it('unggah hanya setelah kumpul, sampai batasnya (inklusif), untuk paket bersoal hitungan', () => {
    const jamMasuk = new Date('2026-12-08T02:00:00Z');
    const jamKumpul = new Date('2026-12-08T03:00:00Z');
    const dasar = { adaHitungan: true, jamMasuk, jamKumpul, menit: 15 };
    expect(alasanTolakUnggah({ ...dasar, now: new Date('2026-12-08T03:00:01Z') })).toBeNull();
    expect(alasanTolakUnggah({ ...dasar, now: new Date('2026-12-08T03:15:00Z') })).toBeNull();
    expect(alasanTolakUnggah({ ...dasar, now: new Date('2026-12-08T03:15:01Z') })).toMatch(/sudah berakhir/);
    expect(alasanTolakUnggah({ ...dasar, jamKumpul: null, now: jamMasuk })).toMatch(/setelah jawaban dikumpulkan/);
    // Ditandai kumpul tanpa pernah masuk ujian: tidak ada lembar hitungan yang perlu diunggah.
    expect(alasanTolakUnggah({ ...dasar, jamMasuk: null, now: jamKumpul })).toMatch(/setelah jawaban dikumpulkan/);
    expect(alasanTolakUnggah({ ...dasar, adaHitungan: false, now: jamKumpul })).toMatch(/tidak memiliki soal hitungan/);
    expect(alasanTolakUnggah({ ...dasar, menit: 0, now: jamKumpul })).toMatch(/tidak diaktifkan/);
  });

  it('berkas dibatasi jumlah, ukuran, dan format', () => {
    expect(alasanTolakBerkas({ jumlahSudah: MAKS_LAMPIRAN - 1, ukuran: MAKS_UKURAN_LAMPIRAN, tipe: 'image/jpeg' })).toBeNull();
    expect(alasanTolakBerkas({ jumlahSudah: MAKS_LAMPIRAN, ukuran: 1000, tipe: 'image/jpeg' })).toMatch(/Maksimal 5 berkas/);
    expect(alasanTolakBerkas({ jumlahSudah: 0, ukuran: MAKS_UKURAN_LAMPIRAN + 1, tipe: 'application/pdf' })).toMatch(/5 MB/);
    expect(alasanTolakBerkas({ jumlahSudah: 0, ukuran: 1000, tipe: null })).toMatch(/JPG, PNG, atau PDF/);
  });

  it('lama jendela unggah dari admin: bilangan bulat 0–60', () => {
    expect(validasiMenitUnggah(15)).toEqual({ ok: true, menit: 15 });
    expect(validasiMenitUnggah('0')).toEqual({ ok: true, menit: 0 });
    expect(validasiMenitUnggah(60)).toEqual({ ok: true, menit: 60 });
    for (const salah of [61, -1, 2.5, '', ' ', 'abc', null, undefined]) expect(validasiMenitUnggah(salah).ok).toBe(false);
  });

  it('nomor di layar siswa mengikuti urutan acaknya, untuk dicocokkan dengan kertas hitungan', () => {
    const soal = [
      { id: 1, nomor: 1, tipe: 'PG' },
      { id: 2, nomor: 2, tipe: 'PG' },
      { id: 3, nomor: 3, tipe: 'PG' },
      { id: 4, nomor: 4, tipe: 'ESAI' },
      { id: 5, nomor: 5, tipe: 'ESAI' },
    ];
    expect([...nomorLayarSiswa(soal, 42, false)]).toEqual([[1, 1], [2, 2], [3, 3], [4, 4], [5, 5]]);
    const acak = nomorLayarSiswa(soal, 42, true);
    expect([...acak.entries()].sort((a, b) => a[1] - b[1]).map(([id]) => id)).toEqual(urutkanSoal(soal, 42, true).map((s) => s.id));
    // Esai tetap di nomor 4–5 walau urutannya diacak.
    expect([acak.get(4), acak.get(5)].sort()).toEqual([4, 5]);
  });
});
