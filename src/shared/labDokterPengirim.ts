import type { DoctorMasterItem } from './types';

export interface OfficialLabDokterPengirim {
  kode: string;
  nama: string;
  smf: string;
  sip: string;
  keterangan: string;
}

/**
 * Daftar resmi 20 Dokter Pengirim RSUD Rengasdengklok (SMF & SIP)
 * sesuai pembaruan modul Laboratorium.
 */
export const OFFICIAL_LAB_DOKTER_PENGIRIM: OfficialLabDokterPengirim[] = [
  {
    kode: 'DOK-001',
    nama: 'dr. B Rexy Apriandi Wijaya, Sp.Rad',
    smf: 'SMF Radiologi',
    sip: '503/2609/94/SIP.DS/IV/DPMPTSP/2026',
    keterangan: 'SMF Radiologi | SIP: 503/2609/94/SIP.DS/IV/DPMPTSP/2026',
  },
  {
    kode: 'DOK-002',
    nama: 'dr. Rury Maharani Adna, Sp.PD',
    smf: 'SMF Penyakit Dalam',
    sip: '503/9317/57/SIP.DS/XII/DPMPTSP/2025',
    keterangan: 'SMF Penyakit Dalam | SIP: 503/9317/57/SIP.DS/XII/DPMPTSP/2025',
  },
  {
    kode: 'DOK-003',
    nama: 'dr. Ryan Tresna Putra, Sp.PD',
    smf: 'SMF Penyakit Dalam',
    sip: '503/7553/240/SIP.DS/X/DPMPTSP/2025',
    keterangan: 'SMF Penyakit Dalam | SIP: 503/7553/240/SIP.DS/X/DPMPTSP/2025',
  },
  {
    kode: 'DOK-004',
    nama: 'dr. Erick Kristianto Adityatama, Sp.A',
    smf: 'SMF Anak dan Pediatri',
    sip: '503/6196/204/SIP.DS/IX/DPMPTSP/2025',
    keterangan: 'SMF Anak dan Pediatri | SIP: 503/6196/204/SIP.DS/IX/DPMPTSP/2025',
  },
  {
    kode: 'DOK-005',
    nama: 'dr. Ditto Rudifar Pribadi, Sp.B',
    smf: 'SMF Bedah Umum',
    sip: '503/7555/242/SIP.DS/X/DPMPTSP/2025',
    keterangan: 'SMF Bedah Umum | SIP: 503/7555/242/SIP.DS/X/DPMPTSP/2025',
  },
  {
    kode: 'DOK-006',
    nama: 'dr. Yandi Jayaprana, Sp.OG',
    smf: 'SMF Obstetri dan Ginekologi (Obgyn)',
    sip: '503/8096/271/SIP.DS/XI/DPMPTSP/2025',
    keterangan: 'SMF Obstetri dan Ginekologi (Obgyn) | SIP: 503/8096/271/SIP.DS/XI/DPMPTSP/2025',
  },
  {
    kode: 'DOK-007',
    nama: 'dr. Jeffri Syahputra, M.Ked(OG), Sp.OG',
    smf: 'SMF Obstetri dan Ginekologi (Obgyn)',
    sip: '503/7292/231/SIP.DS/X/DPMPTSP/2025',
    keterangan: 'SMF Obstetri dan Ginekologi (Obgyn) | SIP: 503/7292/231/SIP.DS/X/DPMPTSP/2025',
  },
  {
    kode: 'DOK-008',
    nama: 'dr. Pasca Alfajra, Sp.OG',
    smf: 'SMF Obstetri dan Ginekologi (Obgyn)',
    sip: '503/5580/199/SIP.DS/VII/DPMPTSP/2026',
    keterangan: 'SMF Obstetri dan Ginekologi (Obgyn) | SIP: 503/5580/199/SIP.DS/VII/DPMPTSP/2026',
  },
  {
    kode: 'DOK-009',
    nama: 'dr. Fitriani Tri Rahayu, Sp.N',
    smf: 'SMF Saraf',
    sip: '503/6822/240/SIP.DS/IX/DPMPTSP/2026',
    keterangan: 'SMF Saraf | SIP: 503/6822/240/SIP.DS/IX/DPMPTSP/2026',
  },
  {
    kode: 'DOK-010',
    nama: 'dr. Nurlisha Ardhilla, Sp.PK',
    smf: 'SMF Patologi Klinik',
    sip: '503/7554/241/SIP.DS/X/DPMPTSP/2025',
    keterangan: 'SMF Patologi Klinik | SIP: 503/7554/241/SIP.DS/X/DPMPTSP/2025',
  },
  {
    kode: 'DOK-011',
    nama: 'dr. Asep Duta Amwalia',
    smf: 'Dokter Umum',
    sip: '503/6129/415/SIP.DU/IX/DPMPTSP/2025',
    keterangan: 'Dokter Umum | SIP: 503/6129/415/SIP.DU/IX/DPMPTSP/2025',
  },
  {
    kode: 'DOK-012',
    nama: 'dr. Alda Rizqia Damayanty',
    smf: 'Dokter Umum',
    sip: '503/6125/411/SIP.DU/IX/DPMPTSP/2025',
    keterangan: 'Dokter Umum | SIP: 503/6125/411/SIP.DU/IX/DPMPTSP/2025',
  },
  {
    kode: 'DOK-013',
    nama: 'dr. Aisyah Nuur Ramdhani',
    smf: 'Dokter Umum',
    sip: '503/6668/458/SIP.DU/DPMPTSP/2025',
    keterangan: 'Dokter Umum | SIP: 503/6668/458/SIP.DU/DPMPTSP/2025',
  },
  {
    kode: 'DOK-014',
    nama: 'dr. Delia Putri Dzahri',
    smf: 'Dokter Umum',
    sip: '503/1492/109/SIP.DU/II/DPMPTSP/2026',
    keterangan: 'Dokter Umum | SIP: 503/1492/109/SIP.DU/II/DPMPTSP/2026',
  },
  {
    kode: 'DOK-015',
    nama: 'dr. Galih Putra Pratama',
    smf: 'Dokter Umum',
    sip: '503/6241/436/SIP.DU/IX/DPMPTSP/2025',
    keterangan: 'Dokter Umum | SIP: 503/6241/436/SIP.DU/IX/DPMPTSP/2025',
  },
  {
    kode: 'DOK-016',
    nama: 'dr. Nova Yufansa Pebrian',
    smf: 'Dokter Umum',
    sip: '503/8197/602/SIP.DU/XI/DPMPTSP/2026',
    keterangan: 'Dokter Umum | SIP: 503/8197/602/SIP.DU/XI/DPMPTSP/2026',
  },
  {
    kode: 'DOK-017',
    nama: 'dr. Siti Suryani',
    smf: 'Dokter Umum',
    sip: '503/3218/224/SIP.DU/IV/DPMPTSP/2025',
    keterangan: 'Dokter Umum | SIP: 503/3218/224/SIP.DU/IV/DPMPTSP/2025',
  },
  {
    kode: 'DOK-018',
    nama: 'dr. Thariq Muslim, M.H',
    smf: 'Dokter Umum',
    sip: '503/7020/498/SIP.DU/X/DPMPTSP/2025',
    keterangan: 'Dokter Umum | SIP: 503/7020/498/SIP.DU/X/DPMPTSP/2025',
  },
  {
    kode: 'DOK-019',
    nama: 'dr. Muhammad Shauma',
    smf: 'Dokter Umum',
    sip: '503/6128/414/SIP.DU/IX/DPMPTSP/2025',
    keterangan: 'Dokter Umum | SIP: 503/6128/414/SIP.DU/IX/DPMPTSP/2025',
  },
  {
    kode: 'DOK-020',
    nama: 'dr. Annisya Permatasari',
    smf: 'Dokter Umum',
    sip: '503/6126/412/SIP.DU/IX/DPMPTSP/2025',
    keterangan: 'Dokter Umum | SIP: 503/6126/412/SIP.DU/IX/DPMPTSP/2025',
  },
];

/**
 * Normalisasi nama dokter untuk pencocokan deduplikasi lintas variasi gelar/ejaan ringan.
 */
export function normalizeDoctorNameKey(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/^drg?\.\s*/i, '')
    .replace(/,.*$/g, '') // buang gelar belakang (Sp.PD, M.Ked(OG), M.H, dll.)
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\brudifar\b/g, 'ruldifar')
    .replace(/\bnova\s+yufansa\b/g, 'noval yufansa')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Upsert deduplikasi dokter:
 * - Jika nama dokter yang sama sudah ada → tambahkan SIP hanya jika nipSip masih kosong (tidak menimpa data lain).
 * - Jika belum ada → tambahkan entri dokter baru.
 */
export function mergeDoctorSipByName(
  existing: DoctorMasterItem[],
  incomingList: OfficialLabDokterPengirim[] = OFFICIAL_LAB_DOKTER_PENGIRIM
): { merged: DoctorMasterItem[]; enrichedSipCount: number; addedCount: number } {
  const merged = existing.map((d) => ({ ...d }));
  const keyToIdx = new Map<string, number>();
  merged.forEach((d, idx) => {
    const key = normalizeDoctorNameKey(d.nama);
    if (key) keyToIdx.set(key, idx);
  });

  let enrichedSipCount = 0;
  let addedCount = 0;
  let nextNum =
    merged.reduce((max, d) => {
      const m = d.id.match(/(\d+)$/);
      return m ? Math.max(max, Number(m[1])) : max;
    }, 0) + 1;

  for (const inc of incomingList) {
    const key = normalizeDoctorNameKey(inc.nama);
    if (!key) continue;
    const hitIdx = keyToIdx.get(key);
    if (hitIdx !== undefined) {
      const curr = merged[hitIdx];
      if (!curr.nipSip?.trim() && inc.sip.trim()) {
        merged[hitIdx] = { ...curr, nipSip: inc.sip.trim() };
        enrichedSipCount += 1;
      }
      continue;
    }
    const newId = `DOK-${String(nextNum++).padStart(3, '0')}`;
    merged.push({
      id: newId,
      nama: inc.nama,
      nipSip: inc.sip,
      spesialisasi: inc.smf.replace(/^SMF\s+/i, ''),
      kontak: '',
      jadwal: inc.smf.toLowerCase().includes('umum') ? 'Rotasi Shift IGD 24 Jam' : 'On-Call Konsulen 24 Jam',
      statusAktif: true,
    });
    keyToIdx.set(key, merged.length - 1);
    addedCount += 1;
  }

  return { merged, enrichedSipCount, addedCount };
}

export interface LabDokterOption {
  nama: string;
  smf: string;
  sip: string;
  kode: string;
}

/**
 * Gabungkan daftar 20 dokter resmi dengan nama dokter dari referensi & riwayat transaksi/rujukan
 * tanpa duplikasi untuk combobox Input Pemeriksaan dan datalist Rujukan Keluar.
 */
export function buildLabDokterOptions(extraNames: string[] = []): LabDokterOption[] {
  const map = new Map<string, LabDokterOption>();
  for (const d of OFFICIAL_LAB_DOKTER_PENGIRIM) {
    const key = normalizeDoctorNameKey(d.nama);
    map.set(key, {
      nama: d.nama,
      smf: d.smf,
      sip: d.sip,
      kode: d.kode,
    });
  }
  for (const raw of extraNames) {
    const trimmed = String(raw || '').trim();
    if (!trimmed || trimmed === '-') continue;
    const key = normalizeDoctorNameKey(trimmed);
    if (!key || map.has(key)) continue;
    map.set(key, {
      nama: trimmed,
      smf: 'Dokter Lain / Kustom',
      sip: '',
      kode: 'KUSTOM',
    });
  }
  return Array.from(map.values());
}
