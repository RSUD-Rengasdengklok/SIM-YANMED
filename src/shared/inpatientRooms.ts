import { ModalityMasterItem } from './types';

export interface InpatientZoneDefinition {
  zona: string;
  lantai: string;
  peruntukan: string;
  rooms: Array<{ kamar: string; beds: number; kelas: string }>;
}

export interface InpatientBedItem {
  kode: string;
  zona: string;
  lantai: string;
  peruntukan: string;
  kamar: string;
  bed: string;
  kelas: string;
  nama: string;
  ruangan: string;
}

export const INPATIENT_ZONES: InpatientZoneDefinition[] = [
  {
    zona: 'Zona Fatmawati',
    lantai: 'Lantai 3',
    peruntukan: 'KIA (Kebidanan & Kandungan)',
    rooms: [
      { kamar: 'ISOLASI-1', beds: 1, kelas: 'ISO' },
      { kamar: 'ISOLASI-2', beds: 2, kelas: 'ISO' },
      { kamar: '301', beds: 4, kelas: 'Kelas 3' },
      { kamar: '302', beds: 4, kelas: 'Kelas 3' },
      { kamar: '303', beds: 4, kelas: 'Kelas 3' },
      { kamar: '304', beds: 2, kelas: 'Kelas 2' },
    ],
  },
  {
    zona: 'Zona Soekarni',
    lantai: 'Lantai 4',
    peruntukan: 'Dewasa Laki-laki (Bedah & Penyakit Dalam)',
    rooms: [
      { kamar: 'ISOLASI-1', beds: 1, kelas: 'ISO' },
      { kamar: 'ISOLASI-2', beds: 2, kelas: 'ISO' },
      { kamar: '401', beds: 2, kelas: 'Kelas 2' },
      { kamar: '402', beds: 4, kelas: 'Kelas 3' },
      { kamar: '403', beds: 4, kelas: 'Kelas 3' },
      { kamar: '404', beds: 4, kelas: 'Kelas 3' },
    ],
  },
  {
    zona: 'Zona Sutan Syahrir',
    lantai: 'Lantai 5',
    peruntukan: 'Anak (Pediatri)',
    rooms: [
      { kamar: 'ISOLASI-1', beds: 1, kelas: 'ISO' },
      { kamar: 'ISOLASI-2', beds: 1, kelas: 'ISO' },
      { kamar: '501', beds: 2, kelas: 'Kelas 2' },
      { kamar: '502', beds: 4, kelas: 'Kelas 3' },
      { kamar: '503', beds: 4, kelas: 'Kelas 3' },
      { kamar: '504', beds: 4, kelas: 'Kelas 3' },
      { kamar: '505', beds: 4, kelas: 'Kelas 3' },
      { kamar: '506', beds: 4, kelas: 'Kelas 3' },
      { kamar: '507', beds: 4, kelas: 'Kelas 3' },
      { kamar: '508', beds: 4, kelas: 'Kelas 3' },
    ],
  },
  {
    zona: 'Zona Soekarno',
    lantai: 'Lantai 6',
    peruntukan: 'Bebas (VVIP, VIP, Kelas 1)',
    rooms: [
      { kamar: 'VVIP-1', beds: 1, kelas: 'VVIP' },
      { kamar: 'VVIP-2', beds: 1, kelas: 'VVIP' },
      { kamar: 'VIP-1', beds: 1, kelas: 'VIP' },
      { kamar: 'VIP-2', beds: 1, kelas: 'VIP' },
      { kamar: 'VIP-3', beds: 1, kelas: 'VIP' },
      { kamar: 'VIP-4', beds: 1, kelas: 'VIP' },
      { kamar: '601', beds: 2, kelas: 'Kelas 1' },
      { kamar: '602', beds: 2, kelas: 'Kelas 1' },
      { kamar: '603', beds: 2, kelas: 'Kelas 1' },
      { kamar: '604', beds: 2, kelas: 'Kelas 1' },
      { kamar: '605', beds: 2, kelas: 'Kelas 1' },
      { kamar: '606', beds: 2, kelas: 'Kelas 1' },
      { kamar: '607', beds: 2, kelas: 'Kelas 1' },
      { kamar: '608', beds: 2, kelas: 'Kelas 1' },
      { kamar: '609', beds: 2, kelas: 'Kelas 1' },
      { kamar: '610', beds: 2, kelas: 'Kelas 1' },
    ],
  },
  {
    zona: 'Zona M. Hatta',
    lantai: 'Lantai 5',
    peruntukan: 'Dewasa Perempuan (Bedah & Penyakit Dalam)',
    rooms: [
      { kamar: 'ISOLASI-1', beds: 1, kelas: 'ISO' },
      { kamar: 'ISOLASI-2', beds: 4, kelas: 'ISO' },
      { kamar: '510', beds: 4, kelas: 'Kelas 3' },
      { kamar: '511', beds: 4, kelas: 'Kelas 3' },
      { kamar: '512', beds: 4, kelas: 'Kelas 3' },
      { kamar: '513', beds: 4, kelas: 'Kelas 3' },
      { kamar: '514', beds: 4, kelas: 'Kelas 3' },
      { kamar: '515', beds: 4, kelas: 'Kelas 3' },
      { kamar: '516', beds: 2, kelas: 'Kelas 2' },
    ],
  },
];

export const INPATIENT_BEDS: InpatientBedItem[] = (() => {
  const list: InpatientBedItem[] = [];
  let seq = 1;
  for (const z of INPATIENT_ZONES) {
    for (const r of z.rooms) {
      for (let b = 1; b <= r.beds; b += 1) {
        const bed = `Bed ${b}`;
        list.push({
          kode: `RI-BED-${String(seq).padStart(3, '0')}`,
          zona: z.zona,
          lantai: z.lantai,
          peruntukan: z.peruntukan,
          kamar: r.kamar,
          bed,
          kelas: r.kelas,
          nama: `${z.zona} · ${r.kamar} · ${bed} (${r.kelas})`,
          ruangan: `${z.zona} · ${z.lantai} (${z.peruntukan})`,
        });
        seq += 1;
      }
    }
  }
  return list;
})();

export const INPATIENT_DEFAULT_LOCATIONS: string[] = INPATIENT_BEDS.map((b) => b.nama);

export function buildInpatientModalities(): ModalityMasterItem[] {
  return INPATIENT_BEDS.map((b) => ({
    kode: b.kode,
    nama: b.nama,
    ruangan: b.ruangan,
    unitCode: 'RI',
    statusAktif: true,
  }));
}
