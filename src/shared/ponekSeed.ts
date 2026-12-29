import {
  PONEK_INITIAL_BEDS,
  PONEK_INITIAL_REFERENCES,
  type PonekStateBundle,
} from './ponek';

/**
 * Kondisi awal SIM-PONEK & VK ("Rumah Sakit Baru"):
 * - Mempertahankan 100% daftar bed PONEK & VK (status READY) beserta master dokter, bidan, faskes perujuk, ICD-10, dan target mutu.
 * - Seluruh transaksi IGD PONEK, persalinan VK, checklist alat/SKP, log SDM/kendala, dan asuhan kebidanan kosong (0).
 */
export function createInitialPonekSeed(): PonekStateBundle {
  return {
    beds: PONEK_INITIAL_BEDS.map((b) => ({
      ...b,
      statusBed: 'READY',
      idTransaksiAktif: '',
    })),
    ponekTrx: [],
    vkTrx: [],
    alatSkp: [],
    sdmKendala: [],
    asuhanKebidanan: [],
    kinerjaTargets: {},
    ref: {
      dpjpObgyn: PONEK_INITIAL_REFERENCES.dpjpObgyn.map((x) => ({ ...x })),
      dpjpAnak: PONEK_INITIAL_REFERENCES.dpjpAnak.map((x) => ({ ...x })),
      dpjpAnestesi: PONEK_INITIAL_REFERENCES.dpjpAnestesi.map((x) => ({ ...x })),
      dokterJaga: PONEK_INITIAL_REFERENCES.dokterJaga.map((x) => ({ ...x })),
      perawatPonek: PONEK_INITIAL_REFERENCES.perawatPonek.map((x) => ({ ...x })),
      bidanVk: PONEK_INITIAL_REFERENCES.bidanVk.map((x) => ({ ...x })),
      faskesPerujuk: PONEK_INITIAL_REFERENCES.faskesPerujuk.map((x) => ({ ...x })),
      jaminan: [...PONEK_INITIAL_REFERENCES.jaminan],
      icd10: PONEK_INITIAL_REFERENCES.icd10.map((x) => ({ ...x })),
      targets: { ...PONEK_INITIAL_REFERENCES.targets },
    },
  };
}
