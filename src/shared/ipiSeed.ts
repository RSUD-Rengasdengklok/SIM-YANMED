import type {
  IpiBed,
  IpiEpisode,
  IpiLogRecord,
  IpiRefItem,
  IpiSkpLog,
} from './types';
import { IPI_DEFAULT_BEDS, IPI_DEFAULT_REFERENCES } from './ipi';

export interface IpiStateBundle {
  beds: IpiBed[];
  episodes: IpiEpisode[];
  skpLogs: IpiSkpLog[];
  logs: IpiLogRecord[];
  references: IpiRefItem[];
}

/**
 * Kondisi awal Intensif & Perinatologi ("Rumah Sakit Baru"):
 * - Mempertahankan 100% konfigurasi bed ICU/PICU/NICU/Perina/HCU (status READY) dan master referensi.
 * - Seluruh episode pasien, log 6 SKP, dan log kendala/SDM operasional kosong (0).
 */
export function createInitialIpiSeed(): IpiStateBundle {
  return {
    beds: IPI_DEFAULT_BEDS.map((b) => ({
      ...b,
      statusBed: 'READY',
      activeEpisodeId: '',
    })),
    episodes: [],
    skpLogs: [],
    logs: [],
    references: IPI_DEFAULT_REFERENCES.map((r) => ({ ...r })),
  };
}
