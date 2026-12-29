import type { PmkpStateBundle } from './pmkp';

/**
 * Kondisi awal Komite Mutu & Keselamatan Pasien (PMKP) ("Rumah Sakit Baru"):
 * - Katalog 29 indikator mutu & kuesioner AHRQ tetap utuh pada konfigurasi master.
 * - Seluruh entri capaian bulanan, laporan IKP, dan respons survei budaya keselamatan kosong (0).
 */
export function createInitialPmkpSeed(): PmkpStateBundle {
  return {
    entries: {},
    ikpReports: [],
    cultureSurveys: [],
  };
}
