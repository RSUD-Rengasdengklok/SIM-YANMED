import type {
  BdrsAnalyticsResult,
  BdrsBloodBag,
  BdrsComponentItem,
  BdrsLowStockAlert,
  BdrsMonthlyPoint,
  BdrsRegisterRow,
  BdrsRequest,
  BdrsRequestStatus,
  BdrsSettings,
  BdrsUtdSource,
  BloodComponentCode,
  BloodGroup,
  RhesusType,
} from './types';

export const BLOOD_GROUPS: BloodGroup[] = ['A', 'B', 'AB', 'O'];
export const RHESUS_OPTIONS: RhesusType[] = ['Positif (+)', 'Negatif (-)'];
export const BLOOD_COMPONENT_CODES: BloodComponentCode[] = ['WB', 'PRC', 'TC', 'FFP'];

export const BDRS_REQUEST_STATUSES: BdrsRequestStatus[] = [
  'Menunggu',
  'Pemeriksaan Crossmatch',
  'Siap Diambil',
  'Terpenuhi',
  'Dibatalkan',
];

export const BDRS_BAG_STATUSES = [
  'Tersedia',
  'Terpakai',
  'Kadaluarsa',
  'Dibatalkan',
] as const;

export const BDRS_DEFAULT_CROSSMATCH_TEMPLATE =
  'Mayor (-) Minor (-) Auto Control (-) -> Kompatibel';

export const BDRS_REQUEST_ROOMS = [
  'Ruang PONEK / VK Bersalin',
  'Instalasi Gawat Darurat (IGD)',
  'Ruang Rawat Inap Nifas & Kebidanan',
  'Intensive Care Unit (ICU / NICU)',
  'Instalasi Bedah Sentral (Kamar Operasi)',
  'Ruang Rawat Inap Zona Fatmawati (KIA)',
  'Ruang Rawat Inap Zona Soekarni (Dewasa L)',
  'Ruang Rawat Inap Zona Sutan Syahrir (Anak)',
  'Ruang Rawat Inap Zona Sayuti Melik (Dewasa P)',
  'Ruang Rawat Inap Zona Ahmad Soebardjo (VIP)',
];

// Official BDRS staff names referenced by the hospital team (no passwords stored here)
export const BDRS_STAFF_LIST = [
  'Budi Purnomo',
  'Luthfiyah Rohadatul Aisy, Amd.AK',
  'Detia Eka Putri, A.Md.Kes',
  'Sultan Rahmat Kurniawan, A.Md.Kes',
  'Millenia Ramadhani, A.Md.Kes',
  'Dinda Hani Yulianti, A.Md.AK',
  'Galuh Ramadhan Hadiwangsa, A.Md.AK',
  'Novalino Fahreza Zen, A.Md.Kes',
];

export const DEFAULT_BDRS_COMPONENTS: BdrsComponentItem[] = [
  {
    id: 'KMP-001',
    kode: 'WB',
    nama: 'Whole Blood (Darah Lengkap)',
    suhuSimpan: '2°C s/d 6°C',
    masaSimpanHari: 35,
    volumeDefaultMl: 350,
    keterangan: 'Mengandung sel darah merah, leukosit, trombosit, dan plasma',
    hargaPengeluaranPmi: 490000,
    tarifPendapatanRs: 0,
    statusAktif: true,
  },
  {
    id: 'KMP-002',
    kode: 'PRC',
    nama: 'Packed Red Cells (Sel Darah Merah Pekat)',
    suhuSimpan: '2°C s/d 6°C',
    masaSimpanHari: 35,
    volumeDefaultMl: 250,
    keterangan: 'Pilihan utama terapi anemia dan perdarahan akut',
    hargaPengeluaranPmi: 490000,
    tarifPendapatanRs: 0,
    statusAktif: true,
  },
  {
    id: 'KMP-003',
    kode: 'TC',
    nama: 'Thrombocyte Concentrate (Konsentrat Trombosit)',
    suhuSimpan: '20°C s/d 24°C (Agitator)',
    masaSimpanHari: 5,
    volumeDefaultMl: 60,
    keterangan: 'Indikasi trombositopenia berat atau DBD',
    hargaPengeluaranPmi: 490000,
    tarifPendapatanRs: 0,
    statusAktif: true,
  },
  {
    id: 'KMP-004',
    kode: 'FFP',
    nama: 'Fresh Frozen Plasma (Plasma Segar Beku)',
    suhuSimpan: '-25°C s/d -30°C',
    masaSimpanHari: 365,
    volumeDefaultMl: 200,
    keterangan: 'Gangguan faktor pembekuan darah / koagulopati',
    hargaPengeluaranPmi: 490000,
    tarifPendapatanRs: 0,
    statusAktif: true,
  },
];

export const DEFAULT_BDRS_UTD_SOURCES: BdrsUtdSource[] = [
  {
    id: 'UTD-001',
    kode: 'UTD-KRW',
    nama: 'UTD PMI Kabupaten Karawang',
    kota: 'Karawang',
    alamat: 'Jl. Jend. Ahmad Yani No. 68, Karawang Barat',
    telepon: '(0267) 402190',
    pic: 'Koordinator Distribusi PMI Karawang',
    statusAktif: true,
  },
  {
    id: 'UTD-002',
    kode: 'UTD-BKS',
    nama: 'UTD PMI Kabupaten Bekasi',
    kota: 'Bekasi',
    alamat: 'Jl. Teuku Umar No. 49, Cibitung, Bekasi',
    telepon: '(021) 88331224',
    pic: 'Bagian Pelayanan Darah PMI Bekasi',
    statusAktif: true,
  },
  {
    id: 'UTD-003',
    kode: 'UTD-PWK',
    nama: 'UTD PMI Kabupaten Purwakarta',
    kota: 'Purwakarta',
    alamat: 'Jl. Ibrahim Singadilaga No. 55, Purwakarta',
    telepon: '(0264) 200118',
    pic: 'Koordinator Logistik Darah',
    statusAktif: true,
  },
];

export const DEFAULT_BDRS_SETTINGS: BdrsSettings = {
  minStokA: 8,
  minStokB: 8,
  minStokAb: 5,
  minStokO: 12,
  hargaPmiDefault: 490000,
  tarifRsDefault: 0,
};

const MONTH_NAMES_FULL_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const MONTH_NAMES_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function formatRupiah(value: number): string {
  const num = Number.isFinite(value) ? Math.round(value) : 0;
  const sign = num < 0 ? '-' : '';
  return `${sign}Rp ${Math.abs(num).toLocaleString('id-ID')}`;
}

export function getComponentVolumeDefault(code: string, components?: BdrsComponentItem[]): number {
  const norm = code.trim().toUpperCase();
  const found = (components || DEFAULT_BDRS_COMPONENTS).find((c) => c.kode.toUpperCase() === norm);
  if (found) return found.volumeDefaultMl;
  if (norm === 'WB') return 350;
  if (norm === 'TC') return 60;
  if (norm === 'FFP') return 200;
  return 250;
}

export function getComponentShelfLifeDays(code: string, components?: BdrsComponentItem[]): number {
  const norm = code.trim().toUpperCase();
  const found = (components || DEFAULT_BDRS_COMPONENTS).find((c) => c.kode.toUpperCase() === norm);
  if (found) return found.masaSimpanHari;
  if (norm === 'TC') return 5;
  if (norm === 'FFP') return 365;
  return 35;
}

export function getTodayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(isoDate: string, days: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  const base = m
    ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    : new Date();
  base.setDate(base.getDate() + days);
  const y = base.getFullYear();
  const mo = String(base.getMonth() + 1).padStart(2, '0');
  const da = String(base.getDate()).padStart(2, '0');
  return `${y}-${mo}-${da}`;
}

function parseIsoDayMs(isoDate: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(isoDate || '').trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d.getTime();
}

export function daysUntilExpiry(tglKadaluarsa: string, todayIso = getTodayIsoLocal()): number | null {
  const expMs = parseIsoDayMs(tglKadaluarsa);
  const todayMs = parseIsoDayMs(todayIso);
  if (expMs === null || todayMs === null) return null;
  return Math.round((expMs - todayMs) / 86400000);
}

export function isBagExpired(tglKadaluarsa: string, todayIso = getTodayIsoLocal()): boolean {
  const diff = daysUntilExpiry(tglKadaluarsa, todayIso);
  return diff !== null && diff < 0;
}

export function getEffectiveBagStatus(bag: BdrsBloodBag, todayIso = getTodayIsoLocal()): BdrsBloodBag['statusKantong'] {
  if (bag.statusKantong === 'Tersedia' && isBagExpired(bag.tglKadaluarsa, todayIso)) {
    return 'Kadaluarsa';
  }
  return bag.statusKantong;
}

export function selectFefoBags(
  bags: BdrsBloodBag[],
  golDarah: BloodGroup,
  rhesus: RhesusType,
  komponen: string,
  qty: number,
  todayIso = getTodayIsoLocal()
): BdrsBloodBag[] {
  const normKomp = komponen.trim().toUpperCase();
  const needed = Math.max(1, Math.floor(qty));
  const candidates = bags
    .filter((b) => {
      if (b.statusKantong !== 'Tersedia') return false;
      if (b.golDarah !== golDarah || b.rhesus !== rhesus) return false;
      if (String(b.komponen).trim().toUpperCase() !== normKomp) return false;
      const diff = daysUntilExpiry(b.tglKadaluarsa, todayIso);
      return diff !== null && diff >= 0;
    })
    .sort((a, b) => {
      const da = parseIsoDayMs(a.tglKadaluarsa) ?? Number.MAX_SAFE_INTEGER;
      const db = parseIsoDayMs(b.tglKadaluarsa) ?? Number.MAX_SAFE_INTEGER;
      if (da !== db) return da - db;
      return a.noKantong.localeCompare(b.noKantong);
    });
  return candidates.slice(0, needed);
}

export function countAvailableByBloodGroup(
  bags: BdrsBloodBag[],
  todayIso = getTodayIsoLocal()
): Record<BloodGroup, number> {
  const counts: Record<BloodGroup, number> = { A: 0, B: 0, AB: 0, O: 0 };
  for (const bag of bags) {
    if (getEffectiveBagStatus(bag, todayIso) === 'Tersedia') {
      counts[bag.golDarah] = (counts[bag.golDarah] || 0) + 1;
    }
  }
  return counts;
}

export function computeLowStockAlerts(
  bags: BdrsBloodBag[],
  settings: BdrsSettings,
  todayIso = getTodayIsoLocal()
): BdrsLowStockAlert[] {
  const counts = countAvailableByBloodGroup(bags, todayIso);
  const mins: Record<BloodGroup, number> = {
    A: settings.minStokA,
    B: settings.minStokB,
    AB: settings.minStokAb,
    O: settings.minStokO,
  };
  const alerts: BdrsLowStockAlert[] = [];
  for (const gol of BLOOD_GROUPS) {
    const avail = counts[gol];
    const min = mins[gol];
    if (avail < min) {
      alerts.push({
        golDarah: gol,
        available: avail,
        minimum: min,
        deficit: min - avail,
        severity: avail <= Math.max(2, Math.floor(min * 0.4)) ? 'kritis' : 'waspada',
      });
    }
  }
  return alerts;
}

export function generateBagNumbers(
  golDarah: BloodGroup,
  komponen: string,
  qty: number,
  dateIso: string,
  rawCsv?: string
): string[] {
  const needed = Math.max(1, Math.min(200, Math.floor(qty)));
  const cleaned = String(rawCsv || '')
    .split(/[\n,;]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  const unique: string[] = [];
  for (const item of cleaned) {
    if (!unique.includes(item)) unique.push(item);
  }
  const ddmm = /^\d{4}-(\d{2})-(\d{2})$/.exec(dateIso);
  const stamp = ddmm ? `${ddmm[2]}${ddmm[1]}` : '0000';
  const kompClean = komponen.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || 'PRC';
  let seq = 1;
  while (unique.length < needed) {
    const rand = String(Math.floor(10 + Math.random() * 89));
    const candidate = `KTG-${golDarah}${kompClean}-${stamp}-${String(seq).padStart(2, '0')}${rand}`;
    if (!unique.includes(candidate)) unique.push(candidate);
    seq += 1;
  }
  return unique.slice(0, Math.max(needed, cleaned.length > needed ? cleaned.length : needed));
}

export function computeBdrsAnalytics(
  requests: BdrsRequest[],
  components: BdrsComponentItem[],
  settings: BdrsSettings,
  filters: {
    year?: number | 'ALL';
    startDate?: string;
    endDate?: string;
    statusFilter?: 'ALL' | 'TERPENUHI' | 'AKTIF';
  }
): BdrsAnalyticsResult {
  const priceMap = new Map<string, { pmi: number; rs: number }>();
  for (const c of components) {
    priceMap.set(String(c.kode).trim().toUpperCase(), {
      pmi: Number.isFinite(c.hargaPengeluaranPmi) ? c.hargaPengeluaranPmi : settings.hargaPmiDefault,
      rs: Number.isFinite(c.tarifPendapatanRs) ? c.tarifPendapatanRs : settings.tarifRsDefault,
    });
  }

  const getPmi = (kode: string) =>
    priceMap.get(kode.trim().toUpperCase())?.pmi ?? settings.hargaPmiDefault;
  const getRs = (kode: string) =>
    priceMap.get(kode.trim().toUpperCase())?.rs ?? settings.tarifRsDefault;

  const hasRange = Boolean(filters.startDate || filters.endDate);
  const statusFilter = filters.statusFilter || 'AKTIF';

  const months: BdrsMonthlyPoint[] = MONTH_NAMES_FULL_ID.map((label, idx) => ({
    monthIndex: idx,
    label,
    shortLabel: MONTH_NAMES_SHORT_ID[idx],
    pasienUnik: 0,
    jumlahKunjungan: 0,
    jumlahKantong: 0,
    pendapatan: 0,
    pengeluaran: 0,
    selisihGap: 0,
    golA: 0,
    golB: 0,
    golO: 0,
    golAB: 0,
    wb: 0,
    prc: 0,
    tc: 0,
    ffp: 0,
    lakiUnik: 0,
    perempuanUnik: 0,
  }));

  const monthUniqueSets: Array<Map<string, 'Laki-laki' | 'Perempuan'>> = months.map(
    () => new Map()
  );
  const allUnique = new Map<string, 'Laki-laki' | 'Perempuan'>();
  const visitSeqMap = new Map<string, number>();

  const byBloodGroup: Record<BloodGroup, number> = { A: 0, B: 0, AB: 0, O: 0 };
  const byComponent: Record<'WB' | 'PRC' | 'TC' | 'FFP', number> = { WB: 0, PRC: 0, TC: 0, FFP: 0 };

  let totalKunjungan = 0;
  let totalKantong = 0;
  let totalPengeluaran = 0;
  let totalPendapatan = 0;
  const registerRows: BdrsRegisterRow[] = [];

  const sorted = [...requests].sort((a, b) => a.tglPermintaan.localeCompare(b.tglPermintaan));

  for (const req of sorted) {
    if (statusFilter === 'TERPENUHI' && req.status !== 'Terpenuhi') continue;
    if (statusFilter === 'AKTIF' && req.status === 'Dibatalkan') continue;

    const iso = String(req.tglPermintaan || '').slice(0, 10);
    const mMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!mMatch) continue;

    if (hasRange) {
      if (filters.startDate && iso < filters.startDate) continue;
      if (filters.endDate && iso > filters.endDate) continue;
    } else if (filters.year && filters.year !== 'ALL' && Number(mMatch[1]) !== filters.year) {
      continue;
    }

    const mIdx = Number(mMatch[2]) - 1;
    if (mIdx < 0 || mIdx > 11) continue;

    const qty = Math.max(1, Number(req.jumlahKantong) || 1);
    const kompUpper = String(req.komponen || 'PRC').trim().toUpperCase();
    const hargaSatuanPmi = getPmi(kompUpper);
    const tarifSatuanRs = getRs(kompUpper);
    const biayaPengeluaran = qty * hargaSatuanPmi;
    const biayaPendapatan = qty * tarifSatuanRs;
    const selisihGap = biayaPendapatan - biayaPengeluaran;
    const patKey = (req.noRm || req.namaPasien || req.id).trim().toUpperCase();
    const gender: 'Laki-laki' | 'Perempuan' = req.jenisKelamin === 'Perempuan' ? 'Perempuan' : 'Laki-laki';

    const visitSeq = (visitSeqMap.get(patKey) || 0) + 1;
    visitSeqMap.set(patKey, visitSeq);

    const rowM = months[mIdx];
    rowM.jumlahKunjungan += 1;
    rowM.jumlahKantong += qty;
    rowM.pengeluaran += biayaPengeluaran;
    rowM.pendapatan += biayaPendapatan;
    rowM.selisihGap = rowM.pendapatan - rowM.pengeluaran;

    if (!monthUniqueSets[mIdx].has(patKey)) {
      monthUniqueSets[mIdx].set(patKey, gender);
      rowM.pasienUnik += 1;
      if (gender === 'Laki-laki') rowM.lakiUnik += 1;
      else rowM.perempuanUnik += 1;
    }
    if (!allUnique.has(patKey)) {
      allUnique.set(patKey, gender);
    }

    if (req.golDarah === 'A') rowM.golA += qty;
    else if (req.golDarah === 'B') rowM.golB += qty;
    else if (req.golDarah === 'O') rowM.golO += qty;
    else if (req.golDarah === 'AB') rowM.golAB += qty;

    byBloodGroup[req.golDarah] = (byBloodGroup[req.golDarah] || 0) + qty;

    if (kompUpper === 'WB' || kompUpper === 'PRC' || kompUpper === 'TC' || kompUpper === 'FFP') {
      byComponent[kompUpper] += qty;
      if (kompUpper === 'WB') rowM.wb += qty;
      else if (kompUpper === 'PRC') rowM.prc += qty;
      else if (kompUpper === 'TC') rowM.tc += qty;
      else if (kompUpper === 'FFP') rowM.ffp += qty;
    }

    totalKunjungan += 1;
    totalKantong += qty;
    totalPengeluaran += biayaPengeluaran;
    totalPendapatan += biayaPendapatan;

    registerRows.push({
      idPermintaan: req.id,
      visitSeq,
      tanggal: iso,
      noRm: req.noRm,
      namaPasien: req.namaPasien,
      jenisKelamin: gender,
      golDarah: req.golDarah,
      rhesus: req.rhesus,
      komponen: kompUpper,
      jumlahKantong: qty,
      ruangan: req.ruangan,
      dokterPengirim: req.dokterPengirim,
      status: req.status,
      hargaSatuanPmi,
      tarifSatuanRs,
      biayaPengeluaran,
      biayaPendapatan,
      selisihGap,
      kantongDiberikan: req.kantongDiberikan || '',
    });
  }

  let lakiUnik = 0;
  let perempuanUnik = 0;
  allUnique.forEach((g) => {
    if (g === 'Laki-laki') lakiUnik += 1;
    else perempuanUnik += 1;
  });

  return {
    totals: {
      pasienUnik: allUnique.size,
      lakiUnik,
      perempuanUnik,
      jumlahKunjungan: totalKunjungan,
      jumlahKantong: totalKantong,
      pengeluaran: totalPengeluaran,
      pendapatan: totalPendapatan,
      selisihGap: totalPendapatan - totalPengeluaran,
    },
    byBloodGroup,
    byComponent,
    months,
    registerRows,
  };
}

export function formatBdrsRecordSummary(parts: {
  golDarah: string;
  rhesus: string;
  komponen: string;
  jumlahKantong: number;
  hbPasien?: string;
  indikasi?: string;
  status?: string;
  kantong?: string;
}): string {
  const segs = [
    `Gol ${parts.golDarah} ${parts.rhesus}`,
    `${parts.jumlahKantong} kolf ${parts.komponen}`,
  ];
  if (parts.hbPasien?.trim()) segs.push(`Hb ${parts.hbPasien.trim()} g/dL`);
  if (parts.indikasi?.trim()) segs.push(parts.indikasi.trim());
  if (parts.status?.trim()) segs.push(`Status: ${parts.status.trim()}`);
  if (parts.kantong?.trim()) segs.push(`No. Kantong: ${parts.kantong.trim()}`);
  return segs.join(' · ');
}
