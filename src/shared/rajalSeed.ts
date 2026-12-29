import { RajalStateBundle } from './types';
import { RAJAL_DEFAULT_POLIS, RAJAL_DEFAULT_REFERENCES } from './rajal';

/**
 * Kondisi awal Rawat Jalan ("Rumah Sakit Baru"):
 * - Mempertahankan 100% master 10 poliklinik & referensi dropdown (ICD-10, jaminan, dll).
 * - Seluruh kunjungan pasien, log jam buka, tutup poli, survei identifikasi, dan log kendala kosong (0).
 */
export function createInitialRajalSeed(): RajalStateBundle {
  return {
    polis: RAJAL_DEFAULT_POLIS.map((p) => ({ ...p })),
    visits: [],
    jamBuka: [],
    sensus: [],
    identifikasi: [],
    logs: [],
    references: RAJAL_DEFAULT_REFERENCES.map((r) => ({ ...r })),
  };
}
