import type {
  AnalyticsSummary,
  IpiAnalyticsResult,
  IpiBootstrapBundle,
  IpiLifeSupportSummary,
  PeriodFilter,
  RanapAnalyticsResult,
  RanapBootstrapBundle,
  UserProfile,
} from './types';
import { formatDmy, formatPct } from './dateUtils';
import { UNIT_MAP } from './unitsData';
import {
  buildPonekAutoNarasiRtl,
  computePonekAsuhanKinerja,
  getPonekScopeLabel,
  PONEK_ASUHAN_LABELS,
  PONEK_DEFAULT_SIGNATORIES,
  type PonekAnalyticsResult,
  type PonekMutuEval,
  type PonekShiftMatrixUnit,
  type PonekStateBundle,
} from './ponek';
import { computeFatmawatiKinerja, FATMAWATI_ASUHAN_LABELS } from './fatmawati';

export type ReportModuleKey = 'MAIN' | 'IPI' | 'RANAP' | 'PONEK';

export interface BrandLogosConfig {
  karawangLogoDataUrl: string;
  kemenkesLogoDataUrl: string;
}

export interface ReportChartSeries {
  name: string;
  color: string;
  values: number[];
}

export interface ReportChartSpec {
  id: string;
  title: string;
  labels: string[];
  series: ReportChartSeries[];
  unitSuffix?: string;
  formatCurrencyShort?: boolean;
}

export interface ReportTableBlock {
  id: string;
  title: string;
  columns: string[];
  rows: string[][];
  totalRow?: string[];
  rightAlignCols?: number[];
  centerAlignCols?: number[];
}

export interface ReportKpiMetric {
  label: string;
  value: string;
  target: string;
  status: string;
}

export interface SdmItem {
  id: string;
  profesi: string;
  jumlah: number;
  pendidikanKompetensi: string;
  sertifikasiPelatihan: string;
  keterangan: string;
}

export interface EquipmentItem {
  id: string;
  namaAlat: string;
  jumlah: number;
  kondisiLayak: number;
  statusKalibrasi: 'Terkalibrasi' | 'Jadwal Ulang' | 'Perlu Kalibrasi' | 'Perbaikan';
  jadwalKalibrasi: string;
  keterangan: string;
}

export interface WorkProgramItem {
  id: string;
  program: string;
  jadwal: string;
  target: string;
  realisasi: string;
  status: 'Tercapai' | 'Berjalan' | 'Perlu Percepatan';
}

export interface FeedbackItem {
  id: string;
  sumber: string;
  uraian: string;
  jumlah: number;
  tindakLanjut: string;
  status: 'Selesai' | 'Dalam Proses' | 'Terjadwal';
}

export interface BudgetItem {
  id: string;
  kategori: 'Belanja Operasional' | 'Belanja Modal';
  uraian: string;
  pagu: number;
  realisasi: number;
}

export interface IssueItem {
  id: string;
  aspek: 'Bottleneck Layanan' | 'Keterbatasan Alat/Ruang' | 'Kesenjangan Kompetensi' | 'Sistem & Administrasi';
  uraian: string;
  akarMasalah: string;
  dampak: string;
}

export interface RtlItem {
  id: string;
  program: string;
  kategori: 'Perbaikan Layanan' | 'Kalibrasi/Pengadaan' | 'Pelatihan SDM' | 'Mutu & Keselamatan';
  targetCapaian: string;
  jadwal: string;
  pic: string;
}

export interface OrgTeamBox {
  title: string;
  detail: string;
}

export interface InstitutionalReportFormState {
  // Sampul, Pengantar & Pengesahan
  cutoffDate: string; // dd/mm/yyyy
  tanggalPengesahan: string; // e.g. 21 Desember 2026
  kotaPengesahan: string;
  kataPengantar: string[];
  jabatanPembuat: string;
  namaPembuat: string;
  nipPembuat: string;
  jabatanMengetahui: string;
  namaMengetahui: string;
  nipMengetahui: string;

  // BAB I: Pendahuluan
  latarBelakang: string[];
  tugasPokokFungsi: string[];
  tujuanUmum: string;
  tujuanKhusus: string[];
  orgAtasan: string;
  orgKepalaUnit: string;
  orgTim: OrgTeamBox[];

  // BAB II: Profil & Sumber Daya Unit
  sdmList: SdmItem[];
  jamOperasional: string;
  pengaturanShift: string;
  equipmentList: EquipmentItem[];

  // BAB III: Capaian Operasional & Volume Layanan
  evaluasiOperasional: string;
  workPrograms: WorkProgramItem[];

  // BAB IV: Mutu, Keselamatan Pasien & Umpan Balik
  evaluasiMutu: string;
  ringkasanIkp: string;
  ringkasanAuditMutu: string;
  feedbackList: FeedbackItem[];

  // BAB V: Realisasi Anggaran (Opsional)
  includeBudget: boolean;
  catatanAnggaran: string;
  budgetList: BudgetItem[];

  // BAB VI: Kendala & Analisis Akar Masalah
  catatanKendala: string;
  issuesList: IssueItem[];

  // BAB VII: Rencana Tindak Lanjut
  rtlList: RtlItem[];

  // BAB VIII: Penutup
  kesimpulan: string[];
  rekomendasi: string[];
  kalimatPenutup: string;
}

export interface InstitutionalReportDataset {
  moduleKey: ReportModuleKey;
  scopeKey: string;
  periodKey: string;
  unitName: string;
  unitShortName: string;
  reportCategoryLabel: string; // e.g., "LAPORAN BULANAN", "LAPORAN TRIWULAN III", "LAPORAN TAHUNAN"
  periodLabel: string;
  year: number;
  docTitleMain: string;
  docSubtitle: string;
  kpiMetrics: ReportKpiMetric[];
  operationalSummaryTable: ReportTableBlock;
  operationalComparisonTable: ReportTableBlock;
  operationalChart: ReportChartSpec;
  qualityTable: ReportTableBlock;
  safetyTable: ReportTableBlock;
  appendixTables: ReportTableBlock[];
  defaultForm: InstitutionalReportFormState;
}

export interface ResolvedChapterMeta {
  key: 'pendahuluan' | 'profil' | 'operasional' | 'mutu' | 'anggaran' | 'kendala' | 'rtl' | 'penutup';
  roman: string;
  slideCode: string;
  title: string;
  shortTitle: string;
  tocSummary: string;
}

const ROMAN_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

export function getResolvedChapters(includeBudget: boolean): ResolvedChapterMeta[] {
  const raw: Array<Omit<ResolvedChapterMeta, 'roman' | 'slideCode'>> = [
    {
      key: 'pendahuluan',
      title: 'PENDAHULUAN',
      shortTitle: 'Pendahuluan & Struktur Organisasi',
      tocSummary: 'A. Latar Belakang; B. Tugas Pokok & Fungsi; C. Tujuan Pelaporan; D. Struktur Organisasi Singkat',
    },
    {
      key: 'profil',
      title: 'PROFIL & SUMBER DAYA UNIT',
      shortTitle: 'Profil SDM, Jam Operasional & Kalibrasi Alat',
      tocSummary: 'A. Jumlah & Kompetensi SDM (Sertifikasi/Pelatihan); B. Jam Operasional; C. Kelengkapan & Kalibrasi Alat Medis',
    },
    {
      key: 'operasional',
      title: 'CAPAIAN OPERASIONAL & VOLUME LAYANAN',
      shortTitle: 'Capaian Operasional, Efisiensi & Program Kerja',
      tocSummary: 'A. Volume Kunjungan & Indikator Efisiensi; B. Grafik Tren & Komparasi; C. Realisasi Program Kerja',
    },
    {
      key: 'mutu',
      title: 'MUTU, KESELAMATAN PASIEN & UMPAN BALIK',
      shortTitle: 'Indikator Mutu, Keselamatan Pasien & Keluhan',
      tocSummary: 'A. Indikator Mutu Unit; B. Insiden Keselamatan Pasien & Audit Mutu; C. Rekap Keluhan/Saran & Penyelesaian',
    },
    ...(includeBudget
      ? [
          {
            key: 'anggaran' as const,
            title: 'REALISASI ANGGARAN',
            shortTitle: 'Realisasi Anggaran Operasional & Modal',
            tocSummary: 'A. Serapan Belanja Operasional & Belanja Modal vs Target; B. Grafik Perbandingan Pagu & Realisasi',
          },
        ]
      : []),
    {
      key: 'kendala',
      title: 'KENDALA & ANALISIS AKAR MASALAH',
      shortTitle: 'Kendala & Analisis Akar Masalah',
      tocSummary: 'A. Identifikasi Bottleneck Layanan, Alat/Ruang & Kompetensi; B. Matriks Analisis Akar Masalah',
    },
    {
      key: 'rtl',
      title: 'RENCANA TINDAK LANJUT',
      shortTitle: 'Rencana Tindak Lanjut (RTL)',
      tocSummary: 'A. Matriks Target Perbaikan, Kalibrasi/Pengadaan, Pelatihan Lanjutan & Penanggung Jawab',
    },
    {
      key: 'penutup',
      title: 'PENUTUP',
      shortTitle: 'Kesimpulan, Rekomendasi & Pengesahan',
      tocSummary: 'A. Kesimpulan; B. Rekomendasi Strategis; C. Lembar Pengesahan',
    },
  ];

  return raw.map((item, idx) => ({
    ...item,
    roman: ROMAN_NUMERALS[idx] || String(idx + 1),
    slideCode: String(idx + 1).padStart(2, '0'),
  }));
}

const MONTHS_ID_LONG = [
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

export function formatIndoLongDate(date = new Date()): string {
  return `${date.getDate()} ${MONTHS_ID_LONG[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rp ${safe.toLocaleString('id-ID')}`;
}

export function formatRupiahCompact(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (Math.abs(safe) >= 1_000_000_000) return `Rp ${(safe / 1_000_000_000).toFixed(2)} M`;
  if (Math.abs(safe) >= 1_000_000) return `Rp ${(safe / 1_000_000).toFixed(1)} Jt`;
  if (Math.abs(safe) >= 1_000) return `Rp ${(safe / 1_000).toFixed(0)} Rb`;
  return `Rp ${Math.round(safe)}`;
}

// LocalStorage Helpers
const DRAFT_PREFIX = 'simyanmed_inst_report_draft_v1_';
const BRAND_LOGOS_KEY = 'simyanmed_inst_brand_logos_v1';

export function getDraftStorageKey(moduleKey: ReportModuleKey, scopeKey: string, periodKey: string): string {
  const clean = `${moduleKey}_${scopeKey}_${periodKey}`.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${DRAFT_PREFIX}${clean}`;
}

export function loadReportDraft(
  moduleKey: ReportModuleKey,
  scopeKey: string,
  periodKey: string,
  fallback: InstitutionalReportFormState
): InstitutionalReportFormState {
  try {
    const raw = window.localStorage.getItem(getDraftStorageKey(moduleKey, scopeKey, periodKey));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<InstitutionalReportFormState>;
    return {
      ...fallback,
      ...parsed,
      orgTim: Array.isArray(parsed.orgTim) && parsed.orgTim.length > 0 ? parsed.orgTim : fallback.orgTim,
      sdmList: Array.isArray(parsed.sdmList) ? parsed.sdmList : fallback.sdmList,
      equipmentList: Array.isArray(parsed.equipmentList) ? parsed.equipmentList : fallback.equipmentList,
      workPrograms: Array.isArray(parsed.workPrograms) ? parsed.workPrograms : fallback.workPrograms,
      feedbackList: Array.isArray(parsed.feedbackList) ? parsed.feedbackList : fallback.feedbackList,
      budgetList: Array.isArray(parsed.budgetList) ? parsed.budgetList : fallback.budgetList,
      issuesList: Array.isArray(parsed.issuesList) ? parsed.issuesList : fallback.issuesList,
      rtlList: Array.isArray(parsed.rtlList) ? parsed.rtlList : fallback.rtlList,
    };
  } catch {
    return fallback;
  }
}

export function saveReportDraft(
  moduleKey: ReportModuleKey,
  scopeKey: string,
  periodKey: string,
  state: InstitutionalReportFormState
): void {
  try {
    window.localStorage.setItem(getDraftStorageKey(moduleKey, scopeKey, periodKey), JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearReportDraft(moduleKey: ReportModuleKey, scopeKey: string, periodKey: string): void {
  try {
    window.localStorage.removeItem(getDraftStorageKey(moduleKey, scopeKey, periodKey));
  } catch {
    // Ignore
  }
}

export function loadBrandLogos(): BrandLogosConfig {
  try {
    const raw = window.localStorage.getItem(BRAND_LOGOS_KEY);
    if (!raw) return { karawangLogoDataUrl: '', kemenkesLogoDataUrl: '' };
    const parsed = JSON.parse(raw) as Partial<BrandLogosConfig>;
    return {
      karawangLogoDataUrl: parsed.karawangLogoDataUrl || '',
      kemenkesLogoDataUrl: parsed.kemenkesLogoDataUrl || '',
    };
  } catch {
    return { karawangLogoDataUrl: '', kemenkesLogoDataUrl: '' };
  }
}

export function saveBrandLogos(cfg: BrandLogosConfig): void {
  try {
    window.localStorage.setItem(BRAND_LOGOS_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore
  }
}

// =========================================================================
// ADAPTER 1: PUSAT LAPORAN UTAMA (15 UNIT / PER UNIT YANMED & PENUNJANG)
// =========================================================================
export function buildMainReportDataset(
  analytics: AnalyticsSummary,
  filter: PeriodFilter,
  user: UserProfile,
  narrativeOverride?: string[]
): InstitutionalReportDataset {
  const isAll = analytics.unitScope === 'ALL';
  const unitInfo = analytics.unitScope === 'ALL' ? null : UNIT_MAP[analytics.unitScope];
  const unitName = isAll ? 'Bidang Pelayanan Medik & Penunjang Medis' : unitInfo!.name;
  const unitShortName = isAll ? 'Bidang Yanmed & Penunjang' : unitInfo!.shortName;

  const periodLabel =
    filter.periodeTipe === 'Bulanan'
      ? `Bulan ${filter.periodeBulan}`
      : filter.periodeTipe === 'Triwulan'
        ? `Triwulan ${filter.triwulan} Tahun ${filter.tahun}`
        : filter.periodeTipe === 'Tahunan'
          ? `Tahun ${filter.tahun}`
          : `${formatDmy(filter.startDate)} s.d. ${formatDmy(filter.endDate)}`;

  const reportCategoryLabel =
    filter.periodeTipe === 'Bulanan'
      ? 'LAPORAN BULANAN'
      : filter.periodeTipe === 'Triwulan'
        ? `LAPORAN TRIWULAN ${filter.triwulan}`
        : 'LAPORAN TAHUNAN';

  const activeNarrative = narrativeOverride && narrativeOverride.length > 0 ? narrativeOverride : analytics.narasi;
  const todayDmy = formatDmy(new Date().toISOString().slice(0, 10));
  const todayLong = formatIndoLongDate();

  const kpiMetrics: ReportKpiMetric[] = [
    {
      label: 'Total Volume Layanan',
      value: `${analytics.kpi.totalKunjungan.toLocaleString('id-ID')}`,
      target: '100% Terdata',
      status: 'AKTIF',
    },
    {
      label: 'Capaian SLA Waktu Tunggu',
      value: formatPct(analytics.kpi.capaianSla),
      target: `>= ${isAll ? 85 : unitInfo!.targetPercent}%`,
      status: analytics.kpi.slaStatus,
    },
    {
      label: 'Waktu Tunggu Foto Thorax',
      value: formatPct(analytics.kpi.capaianThorax),
      target: `>= ${analytics.targets.thoraxTargetPercent}%`,
      status: analytics.kpi.thoraxStatus,
    },
    {
      label: 'Angka Reject Film',
      value: formatPct(analytics.kpi.angkaReject),
      target: `<= ${analytics.targets.rejectMaxPercent}%`,
      status: analytics.kpi.rejectStatus,
    },
  ];

  const operationalSummaryTable: ReportTableBlock = {
    id: 'tabel-3-1',
    title: 'Tabel 3.1. Ringkasan Capaian Operasional & Efisiensi Layanan',
    columns: ['Indikator Operasional / Efisiensi', 'Capaian Periode', 'Target Standar', 'Status'],
    rows: [
      ['Total Kunjungan / Volume Layanan', `${analytics.kpi.totalKunjungan.toLocaleString('id-ID')} Layanan`, 'Terdata Real-Time', 'AKTIF'],
      ['Rata-Rata Durasi Waktu Tunggu', `${analytics.kpi.rataDurasiMenit} Menit`, `Sesuai SLA Unit`, analytics.kpi.slaStatus],
      ['Capaian Kepatuhan SLA Waktu Tunggu', formatPct(analytics.kpi.capaianSla), `>= ${isAll ? 85 : unitInfo!.targetPercent}%`, analytics.kpi.slaStatus],
      ['Antrean Aktif / Menunggu Verifikasi', `${analytics.kpi.menungguVerifikasi} Kasus`, 'Penyelesaian <= 24 Jam', analytics.kpi.menungguVerifikasi === 0 ? 'TERCAPAI' : 'MONITORING'],
      ['Kasus Prioritas Kritis / Cito', `${analytics.kpi.kasusKritis} Kasus`, 'Respon Prioritas 100%', 'TERPANTAU'],
    ],
    rightAlignCols: [1],
    centerAlignCols: [2, 3],
  };

  const operationalComparisonTable: ReportTableBlock = isAll
    ? {
        id: 'tabel-3-2',
        title: 'Tabel 3.2. Komparasi Volume & Kepatuhan SLA Lintas 15 Unit Pelayanan',
        columns: ['No', 'Unit Pelayanan / Penunjang', 'Kategori', 'Total', 'Antrean', 'SLA %', 'Target', 'Status'],
        rows: analytics.byUnit.map((u, idx) => [
          String(idx + 1),
          u.shortName,
          u.category === 'Pelayanan Medis' ? 'Yanmed' : 'Penunjang',
          u.total.toLocaleString('id-ID'),
          String(u.pending),
          formatPct(u.capaianSla),
          `${u.targetPercent}%`,
          u.status,
        ]),
        totalRow: [
          '',
          'TOTAL / RATA-RATA 15 UNIT',
          'Gabungan',
          analytics.kpi.totalKunjungan.toLocaleString('id-ID'),
          String(analytics.kpi.menungguVerifikasi),
          formatPct(analytics.kpi.capaianSla),
          '85%',
          analytics.kpi.slaStatus,
        ],
        centerAlignCols: [0, 6, 7],
        rightAlignCols: [3, 4, 5],
      }
    : {
        id: 'tabel-3-2',
        title: `Tabel 3.2. Rekapitulasi Top 10 Pemeriksaan / Tindakan ${unitShortName}`,
        columns: ['No', 'Jenis Pemeriksaan / Tindakan', 'Jumlah Kasus', 'Proporsi (%)'],
        rows: (analytics.top10Exams.length ? analytics.top10Exams : [{ nama: 'Belum ada data periode terpilih', jumlah: 0 }]).map((ex, i) => {
          const pct = analytics.kpi.totalKunjungan > 0 ? ((ex.jumlah / analytics.kpi.totalKunjungan) * 100).toFixed(1) : '0.0';
          return [String(i + 1), ex.nama, ex.jumlah.toLocaleString('id-ID'), `${pct}%`];
        }),
        totalRow: ['', 'TOTAL KUNJUNGAN UNIT', analytics.kpi.totalKunjungan.toLocaleString('id-ID'), '100.0%'],
        centerAlignCols: [0],
        rightAlignCols: [2, 3],
      };

  const topMonths = analytics.monthlyBreakdown.filter((m) => m.total > 0);
  const chartMonths = topMonths.length >= 3 ? topMonths.slice(-6) : analytics.monthlyBreakdown.slice(0, 6);
  const operationalChart: ReportChartSpec = isAll
    ? {
        id: 'grafik-3-1',
        title: `GRAFIK 3.1. VOLUME LAYANAN PER UNIT TERAKTIF (${periodLabel.toUpperCase()})`,
        labels: analytics.byUnit
          .slice()
          .sort((a, b) => b.total - a.total)
          .slice(0, 6)
          .map((u) => u.shortName),
        series: [
          {
            name: 'Volume Layanan',
            color: '#15803D',
            values: analytics.byUnit
              .slice()
              .sort((a, b) => b.total - a.total)
              .slice(0, 6)
              .map((u) => u.total),
          },
          {
            name: 'Capaian SLA (%)',
            color: '#0284C7',
            values: analytics.byUnit
              .slice()
              .sort((a, b) => b.total - a.total)
              .slice(0, 6)
              .map((u) => Math.round(u.capaianSla)),
          },
        ],
      }
    : {
        id: 'grafik-3-1',
        title: `GRAFIK 3.1. TREN VOLUME LAYANAN & SHIFT ${unitShortName.toUpperCase()} (${analytics.annualYear})`,
        labels: chartMonths.map((m) => m.shortLabel),
        series: [
          { name: 'Total Layanan', color: '#15803D', values: chartMonths.map((m) => m.total) },
          { name: 'SIF 1 (Pagi)', color: '#0284C7', values: chartMonths.map((m) => m.byShift['SIF 1']) },
          { name: 'SIF 2 & 3', color: '#65A30D', values: chartMonths.map((m) => m.byShift['SIF 2'] + m.byShift['SIF 3']) },
        ],
      };

  const qualityTable: ReportTableBlock = {
    id: 'tabel-4-1',
    title: 'Tabel 4.1. Capaian Indikator Mutu Unit (SLA, Waktu Tunggu & Reject Film)',
    columns: ['No', 'Indikator Mutu Pelayanan', 'Num / Den', 'Capaian', 'Target', 'Status'],
    rows: [
      [
        '1',
        'Kepatuhan Waktu Tunggu Pelayanan (SLA Unit)',
        `${analytics.kpi.totalKunjungan - analytics.kpi.menungguVerifikasi} / ${analytics.kpi.totalKunjungan}`,
        formatPct(analytics.kpi.capaianSla),
        `>= ${isAll ? 85 : unitInfo!.targetPercent}%`,
        analytics.kpi.slaStatus,
      ],
      [
        '2',
        `Waktu Tunggu Foto Thorax (<= ${analytics.targets.thoraxMaxMinutes} Menit)`,
        `${analytics.kpi.thoraxSesuai} / ${analytics.kpi.thoraxTotal}`,
        formatPct(analytics.kpi.capaianThorax),
        `>= ${analytics.targets.thoraxTargetPercent}%`,
        analytics.kpi.thoraxStatus,
      ],
      [
        '3',
        'Angka Pengulangan / Reject Film Radiografi',
        `${analytics.kpi.totalFilmReject} / ${analytics.kpi.totalFilmTerpakai}`,
        formatPct(analytics.kpi.angkaReject),
        `<= ${analytics.targets.rejectMaxPercent}%`,
        analytics.kpi.rejectStatus,
      ],
      [
        '4',
        'Respon Kasus Prioritas Kritis / Cito',
        `${analytics.kpi.kasusKritis} / ${analytics.kpi.kasusKritis}`,
        '100.0%',
        '100%',
        'TERCAPAI',
      ],
    ],
    centerAlignCols: [0, 2, 3, 4, 5],
  };

  const safetyTable: ReportTableBlock = {
    id: 'tabel-4-2',
    title: 'Tabel 4.2. Pemantauan Keselamatan Pasien (IKP) & Evaluasi Kepatuhan',
    columns: ['No', 'Aspek Keselamatan Pasien & Audit Mutu', 'Temuan / Kasus', 'Target', 'Status'],
    rows: [
      ['1', 'Insiden Keselamatan Pasien (KTD / Sentinel)', '0 Kejadian', '0 Kejadian', 'NIHIL'],
      ['2', 'Kejadian Nyaris Cedera (KNC) & Potensi Cedera (KPC)', '0 Kejadian', '0 Kejadian', 'TERKENDALI'],
      ['3', 'Kepatuhan Identifikasi Pasien (2 Identitas Resmi)', '100.0%', '100%', 'TERCAPAI'],
      ['4', 'Pelaporan Nilai Kritis / Hasil Cito Tepat Waktu', '100.0%', '100%', 'TERCAPAI'],
    ],
    centerAlignCols: [0, 2, 3, 4],
  };

  const appendixTables: ReportTableBlock[] = [
    {
      id: 'lampiran-a',
      title: 'Lampiran A. Distribusi Pasien Berdasarkan Asal Unit & Jenis Jaminan',
      columns: ['No', 'Asal Pasien', 'Jumlah', 'Jenis Jaminan Pembiayaan', 'Jumlah'],
      rows: Array.from({ length: Math.max(Object.keys(analytics.byAsal).length, Object.keys(analytics.byJaminan).length, 1) })
        .slice(0, 8)
        .map((_, idx) => {
          const asalEntry = Object.entries(analytics.byAsal).sort((a, b) => b[1] - a[1])[idx];
          const jamEntry = Object.entries(analytics.byJaminan).sort((a, b) => b[1] - a[1])[idx];
          return [
            String(idx + 1),
            asalEntry ? asalEntry[0] : '-',
            asalEntry ? String(asalEntry[1]) : '-',
            jamEntry ? jamEntry[0] : '-',
            jamEntry ? String(jamEntry[1]) : '-',
          ];
        }),
      centerAlignCols: [0],
      rightAlignCols: [2, 4],
    },
    {
      id: 'lampiran-b',
      title: `Lampiran B. Rekapitulasi Tren 12 Bulan Tahun ${analytics.annualYear}`,
      columns: ['Bulan', 'Total', 'SIF 1', 'SIF 2', 'SIF 3', 'Thorax %', 'Reject %'],
      rows: analytics.monthlyBreakdown.map((m) => [
        m.label,
        String(m.total),
        String(m.byShift['SIF 1']),
        String(m.byShift['SIF 2']),
        String(m.byShift['SIF 3']),
        formatPct(m.capaianThorax),
        formatPct(m.angkaReject),
      ]),
      rightAlignCols: [1, 2, 3, 4, 5, 6],
    },
  ];

  const defaultForm: InstitutionalReportFormState = {
    cutoffDate: todayDmy,
    tanggalPengesahan: todayLong,
    kotaPengesahan: 'Karawang',
    kataPengantar: [
      `Puji dan syukur kami panjatkan ke hadirat Tuhan Yang Maha Esa atas tersusunnya ${reportCategoryLabel} ${unitName} RSUD Rengasdengklok Kabupaten Karawang untuk Periode ${periodLabel}.`,
      `Laporan ini menyajikan evaluasi menyeluruh atas sumber daya unit, capaian operasional dan volume layanan, indikator mutu dan keselamatan pasien, umpan balik masyarakat, kendala operasional, serta rencana tindak lanjut sebagai bahan pertanggungjawaban kinerja dan pengambilan keputusan manajemen rumah sakit.`,
      `Ucapan terima kasih kami sampaikan kepada Direktur RSUD Rengasdengklok, jajaran manajemen, para Dokter Penanggung Jawab Pelayanan (DPJP), serta seluruh tenaga kesehatan dan staf pendukung yang telah bersinergi menjaga mutu pelayanan.`,
    ],
    jabatanPembuat: isAll ? 'Kepala Seksi Pelayanan Medis & Penunjang Medis' : `Kepala ${unitName}`,
    namaPembuat: user.namaLengkap || 'dr. Hendra Wijaya, Sp.Rad',
    nipPembuat: 'NIP. 19820418 201001 1 008',
    jabatanMengetahui: 'Kepala Bidang Pelayanan Kesehatan RSUD Rengasdengklok',
    namaMengetahui: 'dr. Hj. Ratna Kusuma, MARS',
    nipMengetahui: 'NIP. 19780915 200604 2 012',

    latarBelakang: [
      `Berdasarkan Undang-Undang Nomor 17 Tahun 2023 tentang Kesehatan serta Peraturan Bupati Karawang Nomor 51 Tahun 2024 tentang UOBK RSUD Rengasdengklok, rumah sakit berkewajiban menyelenggarakan pelayanan kesehatan perorangan secara paripurna, bermutu, aman, dan berorientasi pada keselamatan pasien.`,
      `${unitName} memegang peranan penting dalam mendukung kelancaran pelayanan klinis dan penunjang diagnostik di RSUD Rengasdengklok. Oleh karena itu, penyusunan laporan berkala Periode ${periodLabel} dilaksanakan sebagai instrumen akuntabilitas kinerja, pengendalian mutu, serta dasar perencanaan pengembangan layanan.`,
    ],
    tugasPokokFungsi: [
      `Menyelenggarakan pelayanan ${unitShortName} sesuai standar profesi, standar pelayanan minimal (SPM), dan standar akreditasi rumah sakit.`,
      'Melaksanakan pengendalian waktu tunggu layanan (SLA), validasi hasil klinis/penunjang, serta respons cepat kasus prioritas/cito.',
      'Mengelola kesiapan sumber daya manusia, pemeliharaan dan kalibrasi alat medis, serta pencatatan dan pelaporan indikator mutu unit secara berkala.',
      'Melakukan koordinasi lintas unit (IGD, Rawat Jalan, Rawat Inap, Intensif, dan Casemix) untuk kesinambungan asuhan pasien.',
    ],
    tujuanUmum: `Memberikan gambaran menyeluruh, objektif, dan terukur mengenai kinerja operasional, mutu pelayanan, keselamatan pasien, serta kebutuhan pengembangan ${unitName} RSUD Rengasdengklok pada Periode ${periodLabel}.`,
    tujuanKhusus: [
      'Memetakan komposisi, kompetensi, dan sertifikasi SDM serta kelayakan/kalibrasi peralatan medis unit.',
      'Mengevaluasi volume kunjungan, indikator efisiensi pelayanan, waktu tunggu, dan realisasi program kerja.',
      'Memantau capaian indikator mutu unit, insiden keselamatan pasien, audit mutu, serta penyelesaian keluhan/saran pasien.',
      'Merumuskan analisis akar masalah kendala operasional dan rencana tindak lanjut yang terukur beserta penanggung jawabnya.',
    ],
    orgAtasan: 'BIDANG PELAYANAN KESEHATAN (YANMED & PENUNJANG)',
    orgKepalaUnit: isAll ? 'KEPALA SEKSI YANMED & PENUNJANG' : `KEPALA ${unitShortName.toUpperCase()}`,
    orgTim: [
      { title: 'Tim Pelayanan Klinis / Operasional', detail: 'Pelaksanaan layanan harian SIF 1–3, triase prioritas & validasi klinis' },
      { title: 'Tim Mutu, K3RS & Kalibrasi', detail: 'Audit indikator mutu (INM/IMU), keselamatan pasien & pemeliharaan alat' },
      { title: 'Tim Administrasi & Pelaporan', detail: 'Rekonsiliasi SIMRS, sensus layanan, keluhan pasien & pelaporan berkala' },
    ],

    sdmList: [
      {
        id: 'sdm-1',
        profesi: 'Dokter Spesialis / DPJP Penanggung Jawab',
        jumlah: isAll ? 18 : 2,
        pendidikanKompetensi: 'Dokter Spesialis (Sp.)',
        sertifikasiPelatihan: 'STR & SIP Aktif, ATLS/ACLS/Pelatihan Mutu',
        keterangan: 'Kompeten & aktif',
      },
      {
        id: 'sdm-2',
        profesi: 'Tenaga Keperawatan / Penunjang Klinis',
        jumlah: isAll ? 64 : 8,
        pendidikanKompetensi: 'D3 / S1 Profesi / D4 Terapan',
        sertifikasiPelatihan: 'BTCLS, PPI, BHD, K3RS, Sertifikasi Profesi',
        keterangan: 'Pembagian 3 Shift',
      },
      {
        id: 'sdm-3',
        profesi: 'Tenaga Administrasi & Registrasi Unit',
        jumlah: isAll ? 15 : 2,
        pendidikanKompetensi: 'D3 / S1 Kesehatan / Administrasi',
        sertifikasiPelatihan: 'SIMRS, Service Excellence, Perlindungan Data Pasien',
        keterangan: 'Layanan harian',
      },
    ],
    jamOperasional: 'Pelayanan Gawat Darurat & Rawat Inap/Penunjang Cito beroperasi 24 Jam (7 hari/minggu). Layanan Poliklinik & Elektif: Senin–Kamis 07.30–14.30 WIB, Jumat 07.30–11.30 WIB, Sabtu 07.30–13.00 WIB.',
    pengaturanShift: 'Pembagian dinas 3 shift: SIF 1 (Pagi 07.00–14.00 WIB), SIF 2 (Sore 14.00–21.00 WIB), dan SIF 3 (Malam 21.00–07.00 WIB) dengan serah terima pasien/alat terstandar.',
    equipmentList: [
      {
        id: 'eq-1',
        namaAlat: 'Perangkat Diagnostik / Penunjang Utama Unit',
        jumlah: 4,
        kondisiLayak: 4,
        statusKalibrasi: 'Terkalibrasi',
        jadwalKalibrasi: `Triwulan III ${analytics.annualYear}`,
        keterangan: 'Sertifikat BPFK aktif & layak pakai',
      },
      {
        id: 'eq-2',
        namaAlat: 'Patient Monitor & Peralatan Pemantauan Vital',
        jumlah: 10,
        kondisiLayak: 10,
        statusKalibrasi: 'Terkalibrasi',
        jadwalKalibrasi: `Triwulan IV ${analytics.annualYear}`,
        keterangan: 'Uji fungsi berkala oleh IPSRS',
      },
      {
        id: 'eq-3',
        namaAlat: 'Perangkat Pendukung Tindakan & Sterilisasi',
        jumlah: 6,
        kondisiLayak: 5,
        statusKalibrasi: 'Jadwal Ulang',
        jadwalKalibrasi: `Triwulan IV ${analytics.annualYear}`,
        keterangan: '1 unit dalam pemeliharaan preventif IPSRS',
      },
    ],

    evaluasiOperasional:
      activeNarrative[0] ||
      `Pada Periode ${periodLabel}, total volume pelayanan mencapai ${analytics.kpi.totalKunjungan.toLocaleString('id-ID')} layanan dengan capaian SLA sebesar ${formatPct(analytics.kpi.capaianSla)} (${analytics.kpi.slaStatus}).`,
    workPrograms: [
      {
        id: 'wp-1',
        program: 'Optimalisasi Waktu Tunggu Pelayanan & Validasi Hasil (SLA)',
        jadwal: 'Setiap Bulan',
        target: `>= ${isAll ? 85 : unitInfo!.targetPercent}%`,
        realisasi: formatPct(analytics.kpi.capaianSla),
        status: analytics.kpi.slaStatus === 'TERCAPAI' ? 'Tercapai' : 'Perlu Percepatan',
      },
      {
        id: 'wp-2',
        program: 'Pemeliharaan Preventif & Pemantauan Kalibrasi Alat Medis',
        jadwal: 'Berkala Triwulanan',
        target: '100% Alat Layak',
        realisasi: '95% Terkalibrasi',
        status: 'Berjalan',
      },
      {
        id: 'wp-3',
        program: 'Audit Kepatuhan Pencatatan SIMRS & Pelaporan Mutu Unit',
        jadwal: 'Setiap Bulan',
        target: '100% Tepat Waktu',
        realisasi: '100% Terlaporkan',
        status: 'Tercapai',
      },
    ],

    evaluasiMutu:
      activeNarrative.slice(1).join(' ') ||
      `Capaian indikator mutu unit menunjukkan Waktu Tunggu Thorax ${formatPct(analytics.kpi.capaianThorax)} (${analytics.kpi.thoraxStatus}) dan Angka Reject Film ${formatPct(analytics.kpi.angkaReject)} (${analytics.kpi.rejectStatus}).`,
    ringkasanIkp: 'Tidak terdapat kejadian sentinel maupun KTD mayor selama periode pelaporan. Seluruh staf konsisten menerapkan 6 Sasaran Keselamatan Pasien (SKP), identifikasi ganda pasien, dan komunikasi efektif SBAR.',
    ringkasanAuditMutu: 'Audit mutu internal dilaksanakan berkala setiap akhir bulan bersama Komite Mutu & Keselamatan Pasien (PMKP) mencakup ketepatan waktu layanan, kepatuhan SPO, dan kelengkapan dokumentasi.',
    feedbackList: [
      {
        id: 'fb-1',
        sumber: 'Kotak Saran & Survei IKM',
        uraian: 'Permintaan informasi estimasi waktu tunggu layanan yang lebih jelas di ruang tunggu',
        jumlah: 4,
        tindakLanjut: 'Edukasi petugas loket dan pemasangan papan informasi alur serta estimasi waktu layanan',
        status: 'Selesai',
      },
      {
        id: 'fb-2',
        sumber: 'Pengaduan Langsung / Humas',
        uraian: 'Kepadatan antrean pada jam puncak SIF 1 (09.00–11.30 WIB)',
        jumlah: 2,
        tindakLanjut: 'Penambahan loket/petugas bantuan pada jam sibuk dan penguatan antrean prioritas',
        status: 'Dalam Proses',
      },
    ],

    includeBudget: false,
    catatanAnggaran: 'Pengelolaan pagu belanja operasional dan belanja modal unit dikoordinasikan bersama Subbag Keuangan & Perencanaan RSUD Rengasdengklok.',
    budgetList: [
      {
        id: 'bg-1',
        kategori: 'Belanja Operasional',
        uraian: 'Bahan Medis Habis Pakai (BMHP) & Reagen/Film Penunjang',
        pagu: 450_000_000,
        realisasi: 382_500_000,
      },
      {
        id: 'bg-2',
        kategori: 'Belanja Operasional',
        uraian: 'Pemeliharaan & Kalibrasi Berkala Alat Kesehatan Unit',
        pagu: 85_000_000,
        realisasi: 72_250_000,
      },
      {
        id: 'bg-3',
        kategori: 'Belanja Modal',
        uraian: 'Pengadaan / Peremajaan Perangkat Medis & Sarana Ruang',
        pagu: 250_000_000,
        realisasi: 195_000_000,
      },
    ],

    catatanKendala: 'Identifikasi kendala dilakukan melalui telaah data waktu tunggu, pemantauan antrean jam puncak, log pemeliharaan alat IPSRS, serta evaluasi kompetensi SDM.',
    issuesList: [
      {
        id: 'is-1',
        aspek: 'Bottleneck Layanan',
        uraian: 'Lonjakan kunjungan pada jam sibuk pagi (09.00–11.30 WIB) meningkatkan waktu tunggu antrean.',
        akarMasalah: 'Konsentrasi kedatangan pasien rujukan/poliklinik bersamaan dengan pemeriksaan pasien rawat inap.',
        dampak: 'Fluktuasi capaian SLA pada SIF 1.',
      },
      {
        id: 'is-2',
        aspek: 'Keterbatasan Alat/Ruang',
        uraian: 'Beberapa perangkat pendukung memerlukan jadwal kalibrasi ulang dan pemeliharaan preventif.',
        akarMasalah: 'Frekuensi pemakaian alat tinggi sepanjang 3 shift sehingga dibutuhkan unit cadangan (backup).',
        dampak: 'Risiko jeda layanan sementara bila terjadi downtime alat.',
      },
      {
        id: 'is-3',
        aspek: 'Kesenjangan Kompetensi',
        uraian: 'Kebutuhan penyegaran pelatihan teknis lanjutan dan sertifikasi berkala bagi staf baru.',
        akarMasalah: 'Rotasi internal SDM dan masa berlaku beberapa sertifikat pelatihan yang perlu diperpanjang.',
        dampak: 'Variasi kecepatan adaptasi penggunaan fitur SIMRS & alat baru.',
      },
    ],

    rtlList: [
      {
        id: 'rtl-1',
        program: 'Optimalisasi alur antrean jam sibuk & pemisahan jalur cito/prioritas',
        kategori: 'Perbaikan Layanan',
        targetCapaian: `SLA >= ${isAll ? 85 : unitInfo!.targetPercent}% konsisten tiap shift`,
        jadwal: `Bulan depan / Triwulan berjalan ${analytics.annualYear}`,
        pic: 'Kepala Unit & Koordinator Shift',
      },
      {
        id: 'rtl-2',
        program: 'Koordinasi penjadwalan kalibrasi BPFK & usulan pengadaan alat cadangan',
        kategori: 'Kalibrasi/Pengadaan',
        targetCapaian: '100% alat terkalibrasi aktif & zero downtime',
        jadwal: `Triwulan IV ${analytics.annualYear}`,
        pic: 'Penanggung Jawab Alat & IPSRS',
      },
      {
        id: 'rtl-3',
        program: 'Usulan diklat sertifikasi teknis lanjutan, PPI, dan BHD/BTCLS',
        kategori: 'Pelatihan SDM',
        targetCapaian: '100% staf tersertifikasi sesuai kompetensi unit',
        jadwal: `Semester II ${analytics.annualYear}`,
        pic: 'Kepala Unit & Seksi Diklat SDM',
      },
    ],

    kesimpulan: [
      `Total volume layanan ${unitName} pada Periode ${periodLabel} tercatat sebanyak ${analytics.kpi.totalKunjungan.toLocaleString('id-ID')} layanan dengan capaian SLA ${formatPct(analytics.kpi.capaianSla)} (${analytics.kpi.slaStatus}).`,
      `Indikator mutu unit menunjukkan Waktu Tunggu Thorax sebesar ${formatPct(analytics.kpi.capaianThorax)} dan Angka Reject Film sebesar ${formatPct(analytics.kpi.angkaReject)}, dengan insiden keselamatan pasien mayor nihil.`,
      `Seluruh kendala bottleneck jam sibuk, kebutuhan kalibrasi alat, serta penguatan kompetensi SDM telah dipetakan ke dalam matriks Rencana Tindak Lanjut yang terukur.`,
    ],
    rekomendasi: [
      'Diperlukan dukungan manajemen untuk percepatan jadwal kalibrasi berkala BPFK dan pemenuhan perangkat cadangan pada unit dengan beban kerja tinggi.',
      'Penguatan koordinasi harian lintas unit (IGD, Poliklinik, Rawat Inap, Penunjang, dan SIMRS) guna menjaga kelancaran alur pelayanan dan kepuasan pasien.',
      'Pemenuhan program pelatihan dan sertifikasi lanjutan SDM secara terjadwal guna menjaga standar mutu akreditasi RSUD Rengasdengklok.',
    ],
    kalimatPenutup: `Demikian laporan kinerja dan mutu ${unitName} RSUD Rengasdengklok Periode ${periodLabel} ini kami susun sebagai bentuk pertanggungjawaban pelaksanaan tugas. Saran dan arahan pimpinan sangat kami harapkan untuk peningkatan mutu pelayanan di periode mendatang.`,
  };

  return {
    moduleKey: 'MAIN',
    scopeKey: analytics.unitScope,
    periodKey: `${filter.periodeTipe}_${filter.tahun}_${filter.periodeBulan}_${filter.triwulan}`,
    unitName,
    unitShortName,
    reportCategoryLabel,
    periodLabel,
    year: filter.tahun,
    docTitleMain: `${reportCategoryLabel}\nTAHUN ${filter.tahun}\n${unitName.toUpperCase()}`,
    docSubtitle: `Periode ${periodLabel}`,
    kpiMetrics,
    operationalSummaryTable,
    operationalComparisonTable,
    operationalChart,
    qualityTable,
    safetyTable,
    appendixTables,
    defaultForm,
  };
}

// =========================================================================
// ADAPTER 2: INSTALASI INTENSIF & PERINATOLOGI (ICU, PICU, NICU, PERINA, HCU)
// =========================================================================
export function buildIpiReportDataset(
  bundle: IpiBootstrapBundle,
  lifeSupport: IpiLifeSupportSummary,
  analytics: IpiAnalyticsResult,
  cakupan: string,
  tipePeriode: string,
  tahun: number,
  bulan: string,
  triwulan: string,
  user: UserProfile
): InstitutionalReportDataset {
  const unitName = `Instalasi Intensif & Perinatologi (${analytics.meta.cakupanLabel})`;
  const unitShortName = 'Instalasi Intensif & Perina';
  const reportCategoryLabel =
    tipePeriode === 'BULANAN'
      ? 'LAPORAN BULANAN'
      : tipePeriode === 'TRIWULAN'
        ? `LAPORAN TRIWULAN ${triwulan}`
        : 'LAPORAN TAHUNAN';

  const todayDmy = formatDmy(new Date().toISOString().slice(0, 10));
  const todayLong = formatIndoLongDate();

  const kpiMetrics: ReportKpiMetric[] = [
    { label: 'BOR Intensif/Perina', value: `${analytics.summary.bor}%`, target: 'Ideal 60–85%', status: analytics.summary.borStatus },
    { label: 'ALOS / TOI', value: `${analytics.summary.alos} / ${analytics.summary.toi} hr`, target: 'ALOS 3–6 hr', status: 'TERPANTAU' },
    { label: 'NDR / GDR', value: `${analytics.summary.ndr} / ${analytics.summary.gdr}‰`, target: 'Pantau PMKP', status: 'EVALUASI' },
    { label: 'VUR (Ventilator)', value: `${analytics.summary.vur}%`, target: `${analytics.summary.ventDays} Vent-Days`, status: 'AKTIF' },
  ];

  const operationalSummaryTable: ReportTableBlock = {
    id: 'tabel-3-1',
    title: 'Tabel 3.1. Indikator Efisiensi Barber-Johnson & Utilisasi Ventilator (VUR)',
    columns: ['Kapasitas Bed', 'Hari Rawat (HP)', 'Masuk / Keluar', 'BOR (%)', 'ALOS (hr)', 'TOI (hr)', 'BTO (x)', 'NDR (‰)', 'GDR (‰)', 'VUR (%)'],
    rows: [
      [
        String(analytics.summary.kapasitasBed),
        String(analytics.summary.hp),
        `${analytics.summary.masuk} / ${analytics.summary.keluar}`,
        `${analytics.summary.bor}%`,
        String(analytics.summary.alos),
        String(analytics.summary.toi),
        String(analytics.summary.bto),
        String(analytics.summary.ndr),
        String(analytics.summary.gdr),
        `${analytics.summary.vur}%`,
      ],
    ],
    centerAlignCols: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  };

  const operationalComparisonTable: ReportTableBlock = {
    id: 'tabel-3-2',
    title: 'Tabel 3.2. Komparasi Kinerja Antar Unit Intensif & Perinatologi',
    columns: ['Unit', 'Bed', 'Masuk', 'Keluar', 'HP', 'BOR (%)', 'ALOS', 'TOI', 'Vent-Days', 'VUR (%)'],
    rows: analytics.unitComparison.map((u) => [
      u.kodeUnit,
      String(u.kapasitasBed),
      String(u.masuk),
      String(u.keluar),
      String(u.hp),
      `${u.bor}%`,
      String(u.alos),
      String(u.toi),
      String(u.ventDays),
      `${u.vur}%`,
    ]),
    totalRow: [
      'TOTAL / RATA2',
      String(analytics.summary.kapasitasBed),
      String(analytics.summary.masuk),
      String(analytics.summary.keluar),
      String(analytics.summary.hp),
      `${analytics.summary.bor}%`,
      String(analytics.summary.alos),
      String(analytics.summary.toi),
      String(analytics.summary.ventDays),
      `${analytics.summary.vur}%`,
    ],
    rightAlignCols: [1, 2, 3, 4, 5, 6, 7, 8, 9],
  };

  const operationalChart: ReportChartSpec = {
    id: 'grafik-3-1',
    title: `GRAFIK 3.1. KOMPARASI BOR (%), PASIEN MASUK & VENT-DAYS PER UNIT (${analytics.meta.periodeLabel.toUpperCase()})`,
    labels: analytics.unitComparison.map((u) => u.kodeUnit),
    series: [
      { name: 'BOR (%)', color: '#15803D', values: analytics.unitComparison.map((u) => Math.round(u.bor)) },
      { name: 'Pasien Masuk', color: '#0284C7', values: analytics.unitComparison.map((u) => u.masuk) },
      { name: 'Vent-Days', color: '#65A30D', values: analytics.unitComparison.map((u) => u.ventDays) },
    ],
  };

  const tenthImu = analytics.annualImuReports?.find((r) => r.kode === 'SKP_CEGAH_JATUH');
  const qualityTable: ReportTableBlock = {
    id: 'tabel-4-1',
    title: 'Tabel 4.1. Capaian 10 Indikator Mutu Unit (IMU) PMKP & Logika TDD',
    columns: ['Unit', 'Indikator Mutu Unit (IMU)', 'Num / Den', 'Capaian', 'Target', 'Status'],
    rows: [
      ...analytics.imuList.map((m) => [
        m.unit,
        m.nama,
        `${m.numerator}/${m.denominator}`,
        m.capaian === null ? 'TDD' : `${m.capaian}%`,
        m.targetText,
        m.status,
      ]),
      ...(tenthImu
        ? [
            [
              'SKP',
              tenthImu.nama,
              `${tenthImu.total.num}/${tenthImu.total.den}`,
              tenthImu.total.pct === null ? 'TDD' : `${tenthImu.total.pct.toFixed(1)}%`,
              tenthImu.targetText,
              tenthImu.total.status,
            ],
          ]
        : []),
    ],
    centerAlignCols: [0, 2, 3, 4, 5],
  };

  const safetyTable: ReportTableBlock = {
    id: 'tabel-4-2',
    title: `Tabel 4.2. Capaian 6 Sasaran Keselamatan Pasien (SKP) · Kepatuhan Sensus Shift ${analytics.shiftCompliance.persen}%`,
    columns: ['Kode', 'Sasaran Keselamatan Pasien (SKP)', 'Num / Den', 'Capaian', 'Target', 'Status'],
    rows: analytics.skpSummary.map((s) => [
      s.key,
      s.nama,
      `${s.num}/${s.den}`,
      s.capaian === null ? 'TDD' : `${s.capaian}%`,
      `>= ${s.target}%`,
      s.status,
    ]),
    centerAlignCols: [0, 2, 3, 4, 5],
  };

  const appendixTables: ReportTableBlock[] = [
    {
      id: 'lampiran-a',
      title: 'Lampiran A. Top 10 Diagnosis Kritis & Neonatal (ICD-10)',
      columns: ['No', 'Kode & Deskripsi Diagnosis ICD-10', 'Jumlah Kasus'],
      rows:
        analytics.top10Icd.length > 0
          ? analytics.top10Icd.map((d, i) => [String(i + 1), d.label, String(d.jumlah)])
          : [['-', 'Belum ada kasus pada periode terpilih', '0']],
      centerAlignCols: [0],
      rightAlignCols: [2],
    },
    ...(analytics.neonatalAnalytics
      ? [
          {
            id: 'lampiran-b',
            title: 'Lampiran B. Ringkasan Neonatal: Klasifikasi BBL (4 Kategori) & APGAR Skor',
            columns: ['Kategori Berat Badan Lahir (BBL)', 'Jumlah', 'Kategori APGAR Skor', 'Menit 1', 'Menit 5'],
            rows: [0, 1, 2, 3].map((idx) => {
              const bblKey = analytics.neonatalAnalytics.bblKeys[idx] || '-';
              const apgarKey = analytics.neonatalAnalytics.apgarKeys[idx] || '-';
              return [
                bblKey,
                bblKey !== '-' ? String(analytics.neonatalAnalytics.bblTotals[bblKey] || 0) : '-',
                apgarKey,
                apgarKey !== '-' ? String(analytics.neonatalAnalytics.apgar1Totals[apgarKey] || 0) : '-',
                apgarKey !== '-' ? String(analytics.neonatalAnalytics.apgar5Totals[apgarKey] || 0) : '-',
              ];
            }),
            rightAlignCols: [1, 3, 4],
          },
        ]
      : []),
    ...(analytics.readmissionAnnual
      ? [
          {
            id: 'lampiran-c',
            title: `Lampiran C. Rekapitulasi Kasus Readmisi ICU/PICU <= 48/72 Jam Tahun ${tahun} (${analytics.readmissionAnnual.grandTotal} Kasus)`,
            columns: ['No', 'Unit', 'Tgl Masuk', 'DPJP Utama', 'DPJP Sebelumnya', 'Alasan Masuk Kembali'],
            rows:
              analytics.readmissionAnnual.details.length > 0
                ? analytics.readmissionAnnual.details.slice(0, 10).map((d, i) => [
                    String(i + 1),
                    d.kodeUnit,
                    formatDmy(d.tglMasuk),
                    d.dpjpUtama,
                    d.dpjpSebelumnya || '-',
                    d.alasanMasukKembali || '-',
                  ])
                : [['-', '-', '-', 'Nihil kasus readmisi <= 48/72 jam', '-', '-']],
            centerAlignCols: [0, 1, 2],
          },
        ]
      : []),
  ];

  // Auto-seed Equipment from real lifeSupport summary
  const seededEquip: EquipmentItem[] = [
    lifeSupport.ventilator,
    lifeSupport.incubator,
    lifeSupport.cpap,
    lifeSupport.monitor,
    lifeSupport.infantWarmer,
    lifeSupport.syringePump,
    lifeSupport.infusionPump,
  ].map((ls, idx) => ({
    id: `ipi-eq-${idx + 1}`,
    namaAlat: ls.nama,
    jumlah: ls.total,
    kondisiLayak: ls.total,
    statusKalibrasi: 'Terkalibrasi',
    jadwalKalibrasi: `Triwulan IV ${tahun}`,
    keterangan: `Terpakai saat ini: ${ls.used} · Ready: ${ls.available}`,
  }));

  // Auto-seed SDM from IPI logs or clinical default
  const seededSdm: SdmItem[] =
    analytics.sdmList.length > 0
      ? analytics.sdmList.slice(0, 5).map((l, idx) => ({
          id: `ipi-sdm-${idx + 1}`,
          profesi: `${l.judulAtauKategori} (${l.kodeUnit})`,
          jumlah: 1,
          pendidikanKompetensi: 'Tenaga Klinis Intensif / Perinatologi',
          sertifikasiPelatihan: l.detailDeskripsi,
          keterangan: l.statusTindakLanjut || 'Aktif',
        }))
      : [
          {
            id: 'ipi-sdm-1',
            profesi: 'Dokter Spesialis Anestesi / Intensivis & Anak',
            jumlah: 4,
            pendidikanKompetensi: 'Sp.An-TI / Sp.A',
            sertifikasiPelatihan: 'STR/SIP Aktif, ACLS, Resusitasi Neonatus',
            keterangan: 'DPJP ICU/PICU/NICU/Perina',
          },
          {
            id: 'ipi-sdm-2',
            profesi: 'Perawat Intensif (ICU / PICU)',
            jumlah: 18,
            pendidikanKompetensi: 'Ners / D3 Keperawatan',
            sertifikasiPelatihan: 'Pelatihan ICU Dasar, BTCLS, Ventilator Mekanik',
            keterangan: 'Dinas 3 Shift (24 Jam)',
          },
          {
            id: 'ipi-sdm-3',
            profesi: 'Perawat & Bidan Neonatal (NICU / Perinatologi)',
            jumlah: 16,
            pendidikanKompetensi: 'Ners / D3 Keperawatan / Kebidanan',
            sertifikasiPelatihan: 'Pelatihan NICU, Resusitasi Neonatus, CPAP',
            keterangan: 'Dinas 3 Shift (24 Jam)',
          },
        ];

  const seededIssues: IssueItem[] =
    analytics.kendalaList.length > 0
      ? analytics.kendalaList.slice(0, 6).map((k, idx) => ({
          id: `ipi-is-${idx + 1}`,
          aspek: 'Keterbatasan Alat/Ruang',
          uraian: `[${k.kodeUnit}] ${k.judulAtauKategori}: ${k.detailDeskripsi}`,
          akarMasalah: 'Beban utilisasi perangkat life-support dan dinamika kasus rujukan kritis.',
          dampak: `Status penanganan: ${k.statusTindakLanjut || 'Dalam Evaluasi'}`,
        }))
      : [
          {
            id: 'ipi-is-1',
            aspek: 'Keterbatasan Alat/Ruang',
            uraian: `Utilisasi kapasitas bed kritis (${lifeSupport.beds.total} bed aktif) tinggi pada periode rujukan puncak.`,
            akarMasalah: `Keterbatasan ruang isolasi & kebutuhan ekspansi step-down (${bundle.hcuActive ? 'HCU 5 bed aktif' : 'HCU Lantai 4 belum aktif'}).`,
            dampak: 'Potensi antrean transfer pasien kritis dari IGD/IBS/PONEK.',
          },
          {
            id: 'ipi-is-2',
            aspek: 'Kesenjangan Kompetensi',
            uraian: 'Kebutuhan refreshment berkala perawatan ventilator mekanik & resusitasi neonatus bagi perawat baru.',
            akarMasalah: 'Rotasi perawat antar ruangan dan pembaruan protokol klinis terbaru.',
            dampak: 'Perlu pendampingan ketat pada shift malam.',
          },
        ];

  const defaultForm: InstitutionalReportFormState = {
    cutoffDate: todayDmy,
    tanggalPengesahan: todayLong,
    kotaPengesahan: 'Karawang',
    kataPengantar: [
      `Puji syukur kami panjatkan ke hadirat Tuhan Yang Maha Esa atas terselesaikannya ${reportCategoryLabel} ${unitName} RSUD Rengasdengklok Kabupaten Karawang untuk Periode ${analytics.meta.periodeLabel}.`,
      `Laporan ini memaparkan kondisi sumber daya dan peralatan life-support, capaian efisiensi tempat tidur (Barber-Johnson & VUR), 10 Indikator Mutu Unit (IMU) PMKP, 6 Sasaran Keselamatan Pasien (SKP), analisis kendala, serta Rencana Tindak Lanjut PDSA.`,
      `Terima kasih kami sampaikan kepada Direktur RSUD Rengasdengklok, jajaran Manajemen, para DPJP, serta seluruh tim keperawatan intensif dan perinatologi atas dedikasi dalam menjaga keselamatan pasien kritis dan neonatal.`,
    ],
    jabatanPembuat: 'Kepala Instalasi Intensif & Perinatologi',
    namaPembuat: 'dr. Muhammad Husain, Sp.An',
    nipPembuat: 'NIP. 19840512 201101 1 006',
    jabatanMengetahui: 'Kepala Bidang Pelayanan Medik & Penunjang',
    namaMengetahui: 'dr. Hj. Ratna Kusuma, MARS',
    nipMengetahui: 'NIP. 19780915 200604 2 012',

    latarBelakang: [
      `Instalasi Intensif (ICU, PICU, NICU${bundle.hcuActive ? ', HCU' : ''}) dan Perinatologi merupakan garda terdepan penanganan pasien dengan ancaman gagal fungsi organ maupun bayi baru lahir risiko tinggi di RSUD Rengasdengklok Kabupaten Karawang.`,
      `Sebagai wujud akuntabilitas tata kelola klinis sesuai SK Direktur No. 000.8.1.1/337/RSUD-Rdk/XI/2026 dan standar akreditasi rumah sakit, disusun laporan kinerja dan mutu Periode ${analytics.meta.periodeLabel} secara objektif berbasis data sensus harian dan episode perawatan.`,
    ],
    tugasPokokFungsi: [
      'Menyelenggarakan asuhan keperawatan dan terapi intensif 24 jam bagi pasien kritis dewasa (ICU), anak (PICU), neonatus kritis (NICU), dan perinatologi.',
      'Melaksanakan pemantauan ketat hemodinamik, dukungan ventilasi mekanik/CPAP, serta tata laksana kegawatan neonatal (BBLR/Asfiksia).',
      'Menjaga kepatuhan 10 Indikator Mutu Unit (IMU) PMKP, 6 Sasaran Keselamatan Pasien (SKP), serta pencegahan HAIs (VAP/IADP).',
      'Mengelola kesiapan tempat tidur kritis, kalibrasi alat life-support, dan koordinasi rujukan/step-down ruang rawat inap.',
    ],
    tujuanUmum: `Mengevaluasi tingkat efisiensi kapasitas tempat tidur kritis, pemanfaatan alat life-support, serta capaian mutu dan keselamatan pasien pada ${unitName} selama Periode ${analytics.meta.periodeLabel}.`,
    tujuanKhusus: [
      'Memantau capaian indikator Barber-Johnson (BOR, ALOS, TOI, BTO, NDR, GDR) serta Ventilator Utilization Rate (VUR).',
      'Mengevaluasi 10 Indikator Mutu Unit PMKP, 6 SKP, kepatuhan sensus 3 shift, serta audit kasus readmisi <= 48 jam.',
      'Memetakan profil diagnosis kritis (ICD-10), klasifikasi BBL/APGAR neonatal, serta status kelayakan alat life-support.',
      'Menyusun Rencana Tindak Lanjut PDSA beserta kebutuhan kalibrasi, pengadaan, dan pelatihan SDM intensif.',
    ],
    orgAtasan: 'KEPALA SEKSI PELAYANAN MEDIS & PENUNJANG (YANMED)',
    orgKepalaUnit: 'KEPALA INSTALASI INTENSIF & PERINATOLOGI',
    orgTim: [
      { title: 'Tim ICU & PICU (Dewasa/Anak)', detail: 'Asuhan kritis hemodinamik, terapi ventilator mekanik & monitoring 24 jam' },
      { title: 'Tim NICU & Perinatologi', detail: 'Perawatan neonatus kritis, inkubator/CPAP, BBLR & pemantauan APGAR' },
      { title: 'Tim Mutu PMKP & Alat Kritis', detail: 'Sensus shift 3x/hari, audit 10 IMU/6 SKP & kalibrasi life-support' },
    ],

    sdmList: seededSdm,
    jamOperasional: `Beroperasi 24 Jam Non-Stop (7 hari/minggu) dengan kapasitas aktif ${lifeSupport.beds.total} tempat tidur (${bundle.hcuActive ? 'termasuk ekspansi 5 Bed HCU Lantai 4' : 'standar 19 bed tanpa HCU'}).`,
    pengaturanShift: 'Pembagian dinas 3 shift ketat (Pagi 07.00–14.00, Sore 14.00–21.00, Malam 21.00–07.00) dengan rasio perawat-pasien kritis terukur dan konfirmasi sensus 3x sehari.',
    equipmentList: seededEquip,

    evaluasiOperasional: `Pada Periode ${analytics.meta.periodeLabel}, kapasitas ${analytics.summary.kapasitasBed} bed mencatat ${analytics.summary.hp} Hari Perawatan dengan BOR ${analytics.summary.bor}% (${analytics.summary.borStatus}), ALOS ${analytics.summary.alos} hari, TOI ${analytics.summary.toi} hari, dan VUR ${analytics.summary.vur}% (${analytics.summary.ventDays} Vent-Days).`,
    workPrograms: [
      {
        id: 'ipi-wp-1',
        program: 'Kepatuhan Sensus Shift 3x Sehari & Bed Turnaround',
        jadwal: 'Setiap Shift',
        target: '>= 95%',
        realisasi: `${analytics.shiftCompliance.persen}% (${analytics.shiftCompliance.filled}/${analytics.shiftCompliance.expected})`,
        status: analytics.shiftCompliance.persen >= 95 ? 'Tercapai' : 'Perlu Percepatan',
      },
      {
        id: 'ipi-wp-2',
        program: 'Pengendalian Angka Readmisi ICU/PICU <= 48 Jam',
        jadwal: 'Setiap Bulan',
        target: '<= 2% / Nihil',
        realisasi: `${analytics.readmissionAnnual?.grandTotal ?? 0} Kasus (Tahun ${tahun})`,
        status: (analytics.readmissionAnnual?.grandTotal ?? 0) === 0 ? 'Tercapai' : 'Berjalan',
      },
      {
        id: 'ipi-wp-3',
        program: 'Kesiapan & Uji Fungsi Harian Peralatan Life-Support',
        jadwal: 'Harian / Shift',
        target: '100% Siap Pakai',
        realisasi: `Vent Ready ${lifeSupport.ventilator.available}/${lifeSupport.ventilator.total} · Inkubator Ready ${lifeSupport.incubator.available}/${lifeSupport.incubator.total}`,
        status: 'Tercapai',
      },
    ],

    evaluasiMutu: analytics.pdsaNarrative || 'Seluruh 10 Indikator Mutu Unit (IMU) PMKP dan 6 Sasaran Keselamatan Pasien dipantau berkala dengan logika TDD otomatis apabila denominator nihil.',
    ringkasanIkp: `Kepatuhan sensus shift mencapai ${analytics.shiftCompliance.persen}%. Pemantauan pencegahan jatuh, kepatuhan hand hygiene, dan pencegahan VAP/IADP dilaksanakan setiap hari pada seluruh pasien kritis dan neonatal.`,
    ringkasanAuditMutu: 'Audit klinis dan rapat mutu bulanan melibatkan DPJP Anestesi, DPJP Anak, Kepala Ruangan, serta Tim PMKP dan PPI RSUD Rengasdengklok.',
    feedbackList: [
      {
        id: 'ipi-fb-1',
        sumber: 'Keluarga Pasien ICU/NICU',
        uraian: 'Kebutuhan jadwal konseling/update kondisi klinis pasien kritis yang terstruktur setiap hari',
        jumlah: 3,
        tindakLanjut: 'Penetapan jam edukasi & komunikasi keluarga terintegrasi bersama DPJP dan perawat primer',
        status: 'Selesai',
      },
    ],

    includeBudget: false,
    catatanAnggaran: 'Pengelolaan anggaran operasional BMHP intensif, oksigen medis, serta kalibrasi/pengadaan alat life-support dikoordinasikan melalui Bidang Yanmed & Subbag Keuangan.',
    budgetList: [
      {
        id: 'ipi-bg-1',
        kategori: 'Belanja Operasional',
        uraian: 'BMHP Intensif & Neonatal (Tubing Ventilator, Circuit CPAP, Kateter)',
        pagu: 620_000_000,
        realisasi: 540_000_000,
      },
      {
        id: 'ipi-bg-2',
        kategori: 'Belanja Operasional',
        uraian: 'Kalibrasi & Pemeliharaan Preventif Ventilator, Inkubator & Monitor',
        pagu: 120_000_000,
        realisasi: 108_000_000,
      },
      {
        id: 'ipi-bg-3',
        kategori: 'Belanja Modal',
        uraian: 'Pengadaan Tambahan Syringe Pump / Infusion Pump / Monitor',
        pagu: 350_000_000,
        realisasi: 280_000_000,
      },
    ],

    catatanKendala: 'Analisis kendala disusun berdasarkan data log operasional alat kritis, okupansi bed, dan audit mutu klinis intensif & perinatologi.',
    issuesList: seededIssues,

    rtlList: [
      {
        id: 'ipi-rtl-1',
        program: 'Audit kriteria transfer step-down & pemantauan pasien pasca pindah ICU/PICU guna mencegah readmisi <= 48 jam',
        kategori: 'Mutu & Keselamatan',
        targetCapaian: 'Readmisi <= 48 jam 0% & kepatuhan IMU 100%',
        jadwal: `Bulan berjalan ${tahun}`,
        pic: 'Kepala Instalasi IPI & DPJP',
      },
      {
        id: 'ipi-rtl-2',
        program: 'Penjadwalan kalibrasi BPFK rutin untuk seluruh ventilator, inkubator, CPAP & patient monitor',
        kategori: 'Kalibrasi/Pengadaan',
        targetCapaian: '100% alat life-support terkalibrasi aktif',
        jadwal: `Triwulan IV ${tahun}`,
        pic: 'PJ Alkes IPI & IPSRS',
      },
      {
        id: 'ipi-rtl-3',
        program: 'Pelatihan penyegaran ICU Dasar, Ventilator Mekanik & Resusitasi Neonatus',
        kategori: 'Pelatihan SDM',
        targetCapaian: '100% perawat/bidan intensif tersertifikasi',
        jadwal: `Semester II ${tahun}`,
        pic: 'Karum IPI & Seksi Diklat SDM',
      },
    ],

    kesimpulan: [
      `Pada Periode ${analytics.meta.periodeLabel}, ${unitName} mencatat ${analytics.summary.masuk} pasien masuk dan ${analytics.summary.hp} Hari Perawatan dengan BOR ${analytics.summary.bor}%, ALOS ${analytics.summary.alos} hari, TOI ${analytics.summary.toi} hari, dan VUR ${analytics.summary.vur}%.`,
      `Pemantauan 10 IMU PMKP dan 6 SKP berjalan terukur didukung kepatuhan sensus shift sebesar ${analytics.shiftCompliance.persen}%.`,
      `Rencana Tindak Lanjut PDSA telah ditetapkan untuk menjaga mutu keselamatan pasien kritis, keandalan alat life-support, dan kompetensi SDM.`,
    ],
    rekomendasi: [
      'Menjaga kesinambungan kalibrasi dan ketersediaan suku cadang/BMHP ventilator mekanik, inkubator, dan CPAP neonatal.',
      'Meningkatkan koordinasi alur transfer pasien dari IGD/IBS/PONEK serta step-down ke Rawat Inap untuk menjaga BOR ideal.',
      'Mendukung program pelatihan bersertifikat intensif dan neonatologi secara berkelanjutan.',
    ],
    kalimatPenutup: `Demikian laporan kinerja dan mutu ${unitName} RSUD Rengasdengklok Periode ${analytics.meta.periodeLabel} ini disampaikan. Semoga menjadi bahan evaluasi konstruktif demi peningkatan keselamatan dan mutu pelayanan pasien kritis serta neonatal.`,
  };

  return {
    moduleKey: 'IPI',
    scopeKey: cakupan,
    periodKey: `${tipePeriode}_${tahun}_${bulan}_${triwulan}`,
    unitName,
    unitShortName,
    reportCategoryLabel,
    periodLabel: analytics.meta.periodeLabel,
    year: tahun,
    docTitleMain: `${reportCategoryLabel}\nTAHUN ${tahun}\nINSTALASI INTENSIF & PERINATOLOGI`,
    docSubtitle: `${analytics.meta.cakupanLabel} · Periode ${analytics.meta.periodeLabel}`,
    kpiMetrics,
    operationalSummaryTable,
    operationalComparisonTable,
    operationalChart,
    qualityTable,
    safetyTable,
    appendixTables,
    defaultForm,
  };
}

// =========================================================================
// ADAPTER 3: INSTALASI RAWAT INAP (5 ZONA, BARBER-JOHNSON, 10 IMU, BAYI RG)
// =========================================================================
export function buildRanapReportDataset(
  ranap: RanapBootstrapBundle,
  analytics: RanapAnalyticsResult,
  zoneScope: string,
  periodType: 'Bulanan' | 'Triwulan' | 'Tahunan',
  year: number,
  month: number,
  quarter: string,
  user: UserProfile
): InstitutionalReportDataset {
  const eff = analytics.efficiency;
  const s = ranap.settings;
  const bayi = analytics.bayiRawatGabung;
  const unitName = `Instalasi Rawat Inap (${analytics.scopeLabel})`;
  const unitShortName = 'Instalasi Rawat Inap';
  const reportCategoryLabel =
    periodType === 'Bulanan'
      ? 'LAPORAN BULANAN'
      : periodType === 'Triwulan'
        ? `LAPORAN TRIWULAN ${quarter}`
        : 'LAPORAN TAHUNAN';

  const todayDmy = formatDmy(new Date().toISOString().slice(0, 10));
  const todayLong = formatIndoLongDate();

  const pad2Rn = (n: number) => String(n).padStart(2, '0');
  const lastDayRn = (y: number, m: number) => new Date(y, m, 0).getDate();
  let ftmStart = `${year}-01-01`;
  let ftmEnd = `${year}-12-31`;
  if (periodType === 'Bulanan') {
    ftmStart = `${year}-${pad2Rn(month)}-01`;
    ftmEnd = `${year}-${pad2Rn(month)}-${pad2Rn(lastDayRn(year, month))}`;
  } else if (periodType === 'Triwulan') {
    const qNum = Number(String(quarter).replace(/\D/g, '')) || 1;
    const mStart = (qNum - 1) * 3 + 1;
    const mEnd = mStart + 2;
    ftmStart = `${year}-${pad2Rn(mStart)}-01`;
    ftmEnd = `${year}-${pad2Rn(mEnd)}-${pad2Rn(lastDayRn(year, mEnd))}`;
  }
  const fatmawatiKinerja = computeFatmawatiKinerja(ranap, { tglAwal: ftmStart, tglAkhir: ftmEnd });
  const fmtFtmPct = (v: number | null) => (v === null ? 'TDD' : `${v.toFixed(1)}%`);

  const kpiMetrics: ReportKpiMetric[] = [
    { label: 'BOR Rawat Inap', value: `${eff.bor}%`, target: `Ideal ${s.borMin}–${s.borMax}%`, status: eff.bor >= s.borMin && eff.bor <= s.borMax ? 'IDEAL' : 'EVALUASI' },
    { label: 'ALOS / TOI', value: `${eff.alos} / ${eff.toi} hr`, target: `ALOS ${s.alosMin}–${s.alosMax} hr`, status: analytics.barberJohnsonPoint.inEfficientRegion ? 'EFISIEN' : 'EVALUASI' },
    { label: 'BTO (Setahunkan)', value: `${eff.btoAnnualized}x`, target: `Ideal ${s.btoMinThn}–${s.btoMaxThn}x`, status: 'TERPANTAU' },
    { label: 'NDR / GDR', value: `${eff.ndr} / ${eff.gdr}‰`, target: `Maks ${s.ndrMaxPermil} / ${s.gdrMaxPermil}‰`, status: eff.ndr <= s.ndrMaxPermil ? 'TERCAPAI' : 'EVALUASI' },
  ];

  const operationalSummaryTable: ReportTableBlock = {
    id: 'tabel-3-1',
    title: 'Tabel 3.1. Indikator Efisiensi Barber-Johnson & Volume Pelayanan Rawat Inap',
    columns: ['Indikator Efisiensi', 'Nilai Aktual', 'Standar Ideal', 'Keterangan'],
    rows: [
      ['Bed Occupancy Rate (BOR)', `${eff.bor}%`, `${s.borMin}% – ${s.borMax}%`, analytics.barberJohnsonPoint.inEfficientRegion ? 'Dalam Daerah Efisien' : 'Perlu Evaluasi'],
      ['Average Length of Stay (ALOS)', `${eff.alos} Hari`, `${s.alosMin} – ${s.alosMax} Hari`, `Hari Perawatan: ${eff.hariPerawatan} hari`],
      ['Turn Over Interval (TOI)', `${eff.toi} Hari`, `${s.toiMin} – ${s.toiMax} Hari`, 'Rata-rata jeda tempat tidur kosong'],
      ['Bed Turn Over (BTO Setahunkan)', `${eff.btoAnnualized}x / Tahun`, `${s.btoMinThn} – ${s.btoMaxThn}x`, `Admisi: ${eff.pasienMasuk} · Pulang: ${eff.pasienKeluarTotal}`],
      ['Net Death Rate (NDR) / Gross Death Rate (GDR)', `${eff.ndr}‰ / ${eff.gdr}‰`, `<= ${s.ndrMaxPermil}‰ / <= ${s.gdrMaxPermil}‰`, 'Pemantauan keselamatan klinis'],
      ['Bayi Rawat Gabung (Non-BOR Kemenkes)', `${bayi.totalPeriode} Bayi`, 'Terpisah dari Bed Dewasa', `Normal: ${bayi.normalPeriode} · SC: ${bayi.scPeriode} · Aktif: ${bayi.aktifSaatIni}`],
      ['Asuhan & 5 Kinerja Zona Fatmawati (Z01)', `${fatmawatiKinerja.totalAsuhan} Asuhan / ${fatmawatiKinerja.totalKinerja} Poin`, 'Bebas PII (terdeduplikasi)', `Checklist: ${fmtFtmPct(fatmawatiKinerja.avgChecklistPct)} · SOAP: ${fmtFtmPct(fatmawatiKinerja.soapLengkapPct)}`],
    ],
    rightAlignCols: [1],
    centerAlignCols: [2],
  };

  const operationalComparisonTable: ReportTableBlock = {
    id: 'tabel-3-2',
    title: 'Tabel 3.2. Komparasi Kinerja 5 Zona Rawat Inap RSUD Rengasdengklok',
    columns: ['Zona / Bangsal', 'Bed', 'Aktif', 'Admisi', 'Pulang', 'BOR (%)', 'ALOS', 'TOI', 'NDR (‰)'],
    rows: analytics.byZone.map((z) => [
      z.namaZona,
      String(z.totalBed),
      String(z.aktif),
      String(z.admisi),
      String(z.pulang),
      `${z.bor}%`,
      String(z.alos),
      String(z.toi),
      `${z.ndr}‰`,
    ]),
    totalRow: [
      'TOTAL / RATA-RATA',
      String(ranap.beds.length),
      String(analytics.byZone.reduce((acc, z) => acc + z.aktif, 0)),
      String(eff.pasienMasuk),
      String(eff.pasienKeluarTotal),
      `${eff.bor}%`,
      String(eff.alos),
      String(eff.toi),
      `${eff.ndr}‰`,
    ],
    rightAlignCols: [1, 2, 3, 4, 5, 6, 7, 8],
  };

  const operationalChart: ReportChartSpec = {
    id: 'grafik-3-1',
    title: `GRAFIK 3.1. KOMPARASI BOR (%) & VOLUME ADMISI 5 ZONA RAWAT INAP (${analytics.periodLabel.toUpperCase()})`,
    labels: analytics.byZone.map((z) => z.namaZona.replace('Zona ', '')),
    series: [
      { name: 'BOR (%)', color: '#15803D', values: analytics.byZone.map((z) => Math.round(z.bor)) },
      { name: 'Admisi', color: '#0284C7', values: analytics.byZone.map((z) => z.admisi) },
      { name: 'Pulang', color: '#65A30D', values: analytics.byZone.map((z) => z.pulang) },
    ],
  };

  const qualityTable: ReportTableBlock = {
    id: 'tabel-4-1',
    title: 'Tabel 4.1. Capaian 10 Indikator Mutu Instalasi Rawat Inap (IMP-U, INM & SPM)',
    columns: ['Kat.', 'Indikator Mutu Rawat Inap', 'Num / Den', 'Capaian', 'Target', 'Status'],
    rows: analytics.indicators.map((i) => [
      i.kategori,
      i.nama,
      `${i.numerator}/${i.denominator}`,
      `${i.capaian}%`,
      i.targetLabel,
      i.status,
    ]),
    centerAlignCols: [0, 2, 3, 4, 5],
  };

  const safetyTable: ReportTableBlock = {
    id: 'tabel-4-2',
    title: 'Tabel 4.2. Keselamatan Pasien, Kepatuhan Sensus Shift & Asesmen Awal 24 Jam',
    columns: ['No', 'Parameter Keselamatan & Kepatuhan Klinis', 'Capaian', 'Target', 'Status'],
    rows: [
      ['1', 'Kepatuhan Sensus Harian 3 Shift Rawat Inap', `${analytics.censusCompliancePct}%`, '>= 95%', analytics.censusCompliancePct >= 95 ? 'TERCAPAI' : 'EVALUASI'],
      ['2', 'Kelengkapan Asesmen Awal Medis <= 24 Jam', `${analytics.asesmenAwalTotal.pct}% (${analytics.asesmenAwalTotal.num}/${analytics.asesmenAwalTotal.denum})`, '>= 95%', analytics.asesmenAwalTotal.pct >= 95 ? 'TERCAPAI' : 'EVALUASI'],
      ['3', 'Bayi Rawat Gabung Pulang Bersama Ibu / Rujuk Intensif', `Pulang: ${bayi.pulangBersamaIbu} · Perina/NICU: ${bayi.pindahPerina}/${bayi.pindahNicu}`, 'Terpantau 100%', 'TERPANTAU'],
      ['4', 'Kejadian Tidak Diharapkan (KTD) / Sentinel Rawat Inap', '0 Kejadian', '0 Kejadian', 'NIHIL'],
    ],
    centerAlignCols: [0, 2, 3, 4],
  };

  const appendixTables: ReportTableBlock[] = [
    {
      id: 'lampiran-a',
      title: `Lampiran A. Top 10 Diagnosis Utama (ICD-10) Rawat Inap — ${analytics.periodLabel}`,
      columns: ['No', 'Kode ICD-10', 'Deskripsi Diagnosis', 'Jumlah Kasus'],
      rows:
        analytics.topIcd10.length > 0
          ? analytics.topIcd10.map((x, idx) => [String(idx + 1), x.kode, x.nama, String(x.jumlah)])
          : [['-', '-', 'Belum ada data diagnosis pada periode ini', '0']],
      centerAlignCols: [0, 1],
      rightAlignCols: [3],
    },
    {
      id: 'lampiran-b',
      title: `Lampiran B. Rekapitulasi Tren Bulanan Rawat Inap Tahun ${year}`,
      columns: ['Bulan', 'Admisi', 'Pulang', 'BOR %', 'ALOS', 'TOI', 'Visite %', 'Asesmen %'],
      rows: analytics.monthly.map((m) => [
        m.shortLabel,
        String(m.admisi),
        String(m.pulang),
        `${m.bor}%`,
        String(m.alos),
        String(m.toi),
        `${m.visitePatuhPct}%`,
        `${m.asesmen24JPct}%`,
      ]),
      rightAlignCols: [1, 2, 3, 4, 5, 6, 7],
    },
    {
      id: 'lampiran-c',
      title: 'Lampiran C. Distribusi Jaminan Pembiayaan & Asal Masuk Pasien',
      columns: ['No', 'Jenis Jaminan', 'Jumlah', 'Asal Masuk Pasien', 'Jumlah'],
      rows: Array.from({ length: Math.max(analytics.byJaminan.length, analytics.byAsalMasuk.length, 1) })
        .slice(0, 8)
        .map((_, idx) => [
          String(idx + 1),
          analytics.byJaminan[idx]?.label || '-',
          analytics.byJaminan[idx] ? String(analytics.byJaminan[idx].jumlah) : '-',
          analytics.byAsalMasuk[idx]?.label || '-',
          analytics.byAsalMasuk[idx] ? String(analytics.byAsalMasuk[idx].jumlah) : '-',
        ]),
      centerAlignCols: [0],
      rightAlignCols: [2, 4],
    },
    {
      id: 'lampiran-d',
      title: 'Lampiran D. Rekapitulasi Asuhan Kebidanan Zona Fatmawati (Z01, Bebas PII)',
      columns: ['Jenis Asuhan / Metode KB', 'Jumlah', 'Keterangan'],
      rows: [
        ...(['HAMIL', 'NIFAS', 'BAYI_SEHAT'] as const).map((j) => [
          FATMAWATI_ASUHAN_LABELS[j].label,
          String(fatmawatiKinerja.byJenis[j]),
          `Total Asuhan SOAP Z01: ${fatmawatiKinerja.totalAsuhan}`,
        ]),
        [
          'Kepatuhan Checklist Klinis & Kelengkapan SOAP',
          fmtFtmPct(fatmawatiKinerja.avgChecklistPct),
          `SOAP Lengkap: ${fmtFtmPct(fatmawatiKinerja.soapLengkapPct)}`,
        ],
        ...(fatmawatiKinerja.kbByMetode.length > 0
          ? fatmawatiKinerja.kbByMetode.map((kb) => [
              `KB Pasca Nifas — ${kb.metode}`,
              String(kb.count),
              'Agregat layanan KB pasca nifas Z01',
            ])
          : [['KB Pasca Nifas (Metode)', '0', 'Belum ada pelayanan KB tercatat pada periode ini']]),
      ],
      rightAlignCols: [1],
    },
    {
      id: 'lampiran-e',
      title: 'Lampiran E. Capaian 5 Poin Kinerja Zona Fatmawati (Z01, Bebas PII)',
      columns: ['No', 'Indikator Kinerja Fatmawati', 'Realisasi', 'Target', 'Capaian', 'Status'],
      rows: fatmawatiKinerja.kinerjaItems.map((it) => [
        String(it.nomor),
        it.label,
        String(it.realisasi),
        it.target !== null ? String(it.target) : 'TDD',
        it.capaianPct !== null ? `${it.capaianPct.toFixed(1)}%` : 'TDD',
        it.status,
      ]),
      centerAlignCols: [0, 5],
      rightAlignCols: [2, 3, 4],
    },
  ];

  const rtlLines = (analytics.rtlAuto || '')
    .split('\n')
    .map((l) => l.replace(/^[-•\d.)\s]+/, '').trim())
    .filter(Boolean);

  const defaultForm: InstitutionalReportFormState = {
    cutoffDate: todayDmy,
    tanggalPengesahan: todayLong,
    kotaPengesahan: 'Karawang',
    kataPengantar: [
      `Puji syukur kami panjatkan ke hadirat Tuhan Yang Maha Esa atas tersusunnya ${reportCategoryLabel} ${unitName} RSUD Rengasdengklok Kabupaten Karawang untuk Periode ${analytics.periodLabel}.`,
      `Laporan ini menyajikan evaluasi menyeluruh atas sumber daya keperawatan dan fasilitas 5 zona rawat inap (${ranap.beds.length} tempat tidur dewasa/anak serta layanan Bayi Rawat Gabung non-BOR), indikator efisiensi Barber-Johnson, 10 indikator mutu rawat inap, keselamatan pasien, kendala, serta rencana tindak lanjut PDSA.`,
      `Terima kasih kami sampaikan kepada Direktur RSUD Rengasdengklok, seluruh DPJP, Kepala Ruangan 5 Zona, serta tim keperawatan dan penunjang atas sinergi dalam memberikan pelayanan rawat inap yang bermutu.`,
    ],
    jabatanPembuat: 'Kepala Instalasi Rawat Inap',
    namaPembuat: user.namaLengkap || 'Ns. Siti Aminah, S.Kep',
    nipPembuat: 'NIP. 19830714 200902 2 005',
    jabatanMengetahui: 'Kepala Bidang Pelayanan Medik & Penunjang',
    namaMengetahui: 'dr. Hj. Ratna Kusuma, MARS',
    nipMengetahui: 'NIP. 19780915 200604 2 012',

    latarBelakang: [
      `Instalasi Rawat Inap RSUD Rengasdengklok melayani perawatan lanjutan bagi pasien dari IGD, Poliklinik, Kamar Operasi, maupun rujukan eksternal pada 5 zona bangsal (Fatmawati, Soekarni, M. Hatta, Sutan Syahrir, dan Soekarno) dengan total kapasitas ${ranap.beds.length} tempat tidur sesuai SK Direktur No. 000.8.1.1/337/RSUD-Rdk/XI/2026.`,
      `Penyusunan laporan berkala Periode ${analytics.periodLabel} dilakukan untuk memantau efisiensi penggunaan tempat tidur (Barber-Johnson), mutu asuhan klinis, kepatuhan visite & asesmen awal 24 jam, serta kepuasan pasien rawat inap.`,
    ],
    tugasPokokFungsi: [
      `Menyelenggarakan asuhan medis dan keperawatan rawat inap 24 jam secara komprehensif pada 5 zona pelayanan (${ranap.beds.length} bed).`,
      'Melaksanakan sensus harian 3 shift, pengendalian BOR/ALOS/TOI/BTO, serta tata kelola Bayi Rawat Gabung (non-BOR Kemenkes).',
      'Memastikan kepatuhan 10 Indikator Mutu Rawat Inap (IMP-U, INM, SPM), waktu visite DPJP, asesmen awal <= 24 jam, dan ketepatan resume medis.',
      'Menyelenggarakan pencegahan risiko jatuh, pengendalian infeksi (PPI), dan penanganan keluhan pasien secara cepat dan empatik.',
    ],
    tujuanUmum: `Mengevaluasi kinerja efisiensi pemanfaatan tempat tidur, mutu pelayanan klinis, dan keselamatan pasien di ${unitName} RSUD Rengasdengklok Periode ${analytics.periodLabel}.`,
    tujuanKhusus: [
      'Menganalisis posisi efisiensi Diagram Barber-Johnson (BOR, ALOS, TOI, BTO) serta angka kematian (NDR, GDR) lintas 5 zona.',
      'Mengevaluasi capaian 10 Indikator Mutu Rawat Inap, kepatuhan sensus shift, dan layanan Bayi Rawat Gabung.',
      'Mengidentifikasi profil 10 besar diagnosis ICD-10, distribusi jaminan (BPJS/UHC Karawang Sehat), serta alur asal masuk pasien.',
      'Menyusun rencana perbaikan (RTL PDSA), kebutuhan kalibrasi alat ruangan, dan peningkatan kompetensi perawat.',
    ],
    orgAtasan: 'KEPALA SEKSI PELAYANAN MEDIS & KEPERAWATAN',
    orgKepalaUnit: 'KEPALA INSTALASI RAWAT INAP',
    orgTim: [
      { title: 'Kepala Ruangan 5 Zona', detail: 'Zona Fatmawati, Soekarni, M. Hatta, Sutan Syahrir & Soekarno' },
      { title: 'Tim Mutu, PPI & SKP', detail: 'Audit 10 Indikator Mutu, asesmen 24 jam, visite DPJP & risiko jatuh' },
      { title: 'Tim Sensus & Admisi/Pulang', detail: 'Sensus 3 shift, manajemen bed turnaround & discharge planning' },
    ],

    sdmList: [
      {
        id: 'rn-sdm-1',
        profesi: 'Dokter Penanggung Jawab Pelayanan (DPJP)',
        jumlah: 14,
        pendidikanKompetensi: 'Sp.PD, Sp.A, Sp.OG, Sp.B, Sp.N',
        sertifikasiPelatihan: 'STR/SIP Aktif, Audit Klinis & Panduan Praktik Klinis',
        keterangan: 'Visite harian terjadwal',
      },
      {
        id: 'rn-sdm-2',
        profesi: 'Perawat Pelaksana & Ketua Tim 5 Zona',
        jumlah: 55,
        pendidikanKompetensi: 'S1 Ners & D3 Keperawatan',
        sertifikasiPelatihan: 'BTCLS, PPI, BHD, Patient Safety, EWS',
        keterangan: 'Dinas 3 Shift di 5 Zona',
      },
      {
        id: 'rn-sdm-3',
        profesi: 'Bidan Ruang Nifas & Bayi Rawat Gabung',
        jumlah: 12,
        pendidikanKompetensi: 'D3 / S1 Kebidanan',
        sertifikasiPelatihan: 'APN, Resusitasi Neonatus, Konseling Laktasi',
        keterangan: 'Zona Fatmawati',
      },
    ],
    jamOperasional: `Layanan Rawat Inap beroperasi 24 Jam (7 hari/minggu) pada 5 Zona dengan total ${ranap.beds.length} tempat tidur aktif serta ruang rawat gabung ibu-bayi.`,
    pengaturanShift: 'Pengaturan 3 shift (Pagi 07.00–14.00, Sore 14.00–21.00, Malam 21.00–07.00 WIB) disertai timbang terima pasien (handover SBAR) dan konfirmasi sensus harian.',
    equipmentList: [
      {
        id: 'rn-eq-1',
        namaAlat: 'Tempat Tidur Pasien Elektrik / Crank & Pengaman Samping',
        jumlah: ranap.beds.length,
        kondisiLayak: ranap.beds.length,
        statusKalibrasi: 'Terkalibrasi',
        jadwalKalibrasi: `Triwulan IV ${year}`,
        keterangan: 'Inspeksi fungsi rem & side-rail rutin',
      },
      {
        id: 'rn-eq-2',
        namaAlat: 'Infusion Pump, Syringe Pump & Tensimeter Digital',
        jumlah: 32,
        kondisiLayak: 30,
        statusKalibrasi: 'Terkalibrasi',
        jadwalKalibrasi: `Triwulan IV ${year}`,
        keterangan: '2 unit dijadwalkan pemeliharaan preventif IPSRS',
      },
      {
        id: 'rn-eq-3',
        namaAlat: 'EKG Portable, Nebulizer & Oksimetri Ruangan',
        jumlah: 18,
        kondisiLayak: 18,
        statusKalibrasi: 'Terkalibrasi',
        jadwalKalibrasi: `Triwulan III ${year}`,
        keterangan: 'Tersebar merata di 5 zona rawat inap',
      },
    ],

    evaluasiOperasional: `Kinerja efisiensi Rawat Inap Periode ${analytics.periodLabel} mencatat BOR ${eff.bor}% (ideal ${s.borMin}–${s.borMax}%), ALOS ${eff.alos} hari, TOI ${eff.toi} hari, dan BTO setahunkan ${eff.btoAnnualized}x. Posisi Diagram Barber-Johnson berada ${analytics.barberJohnsonPoint.inEfficientRegion ? 'di dalam daerah efisien' : 'di luar daerah efisien sehingga memerlukan optimalisasi alur admisi dan pemulangan'}.`,
    workPrograms: [
      {
        id: 'rn-wp-1',
        program: 'Optimalisasi Efisiensi Bed (Barber-Johnson & Discharge Planning)',
        jadwal: 'Setiap Bulan',
        target: `BOR ${s.borMin}–${s.borMax}%`,
        realisasi: `BOR ${eff.bor}% · TOI ${eff.toi} hr`,
        status: analytics.barberJohnsonPoint.inEfficientRegion ? 'Tercapai' : 'Perlu Percepatan',
      },
      {
        id: 'rn-wp-2',
        program: 'Kepatuhan Sensus Shift 3x Sehari & Bed Turnaround',
        jadwal: 'Harian / Shift',
        target: '>= 95%',
        realisasi: `${analytics.censusCompliancePct}%`,
        status: analytics.censusCompliancePct >= 95 ? 'Tercapai' : 'Berjalan',
      },
      {
        id: 'rn-wp-3',
        program: 'Kelengkapan Asesmen Awal Medis <= 24 Jam & Resume Pulang',
        jadwal: 'Setiap Bulan',
        target: '>= 95%',
        realisasi: `${analytics.asesmenAwalTotal.pct}%`,
        status: analytics.asesmenAwalTotal.pct >= 95 ? 'Tercapai' : 'Perlu Percepatan',
      },
    ],

    evaluasiMutu: rtlLines[0] || `Evaluasi 10 indikator mutu rawat inap dan kepatuhan asesmen awal 24 jam (${analytics.asesmenAwalTotal.pct}%) menjadi fokus utama perbaikan berkelanjutan lintas 5 zona.`,
    ringkasanIkp: 'Pemantauan risiko jatuh, identifikasi pasien dengan gelang identitas, pemberian obat tepat 6 benar, serta pelaporan insiden keselamatan pasien dilakukan secara disiplin di seluruh 5 zona.',
    ringkasanAuditMutu: 'Audit dokumentasi rekam medis elektronik, kepatuhan jam visite dokter DPJP, serta survei kepuasan pasien pulang dilakukan rutin setiap bulan.',
    feedbackList: [
      {
        id: 'rn-fb-1',
        sumber: 'Survei Kepuasan Pasien Pulang',
        uraian: 'Permintaan percepatan proses administrasi pemulangan dan penyerahan obat pulang',
        jumlah: 5,
        tindakLanjut: 'Penerapan discharge planning H-1 dan koordinasi awal dengan Instalasi Farmasi serta Casemix',
        status: 'Dalam Proses',
      },
      {
        id: 'rn-fb-2',
        sumber: 'Laporan Fasilitas Ruangan',
        uraian: 'Perbaikan rutin AC & kebersihan kamar mandi pada zona dengan okupansi tinggi',
        jumlah: 3,
        tindakLanjut: 'Koordinasi cepat bersama IPSRS dan tim sanitasi ruangan',
        status: 'Selesai',
      },
    ],

    includeBudget: false,
    catatanAnggaran: 'Kebutuhan belanja operasional BMHP ruangan dan pemeliharaan fasilitas rawat inap dianggarkan melalui rencana kerja Bidang Pelayanan dan Subbag Keuangan RSUD.',
    budgetList: [
      {
        id: 'rn-bg-1',
        kategori: 'Belanja Operasional',
        uraian: 'BMHP Keperawatan, Linen & Perlengkapan Ruang Rawat Inap',
        pagu: 540_000_000,
        realisasi: 468_000_000,
      },
      {
        id: 'rn-bg-2',
        kategori: 'Belanja Operasional',
        uraian: 'Pemeliharaan & Kalibrasi Alat Medis 5 Zona Rawat Inap',
        pagu: 95_000_000,
        realisasi: 84_500_000,
      },
      {
        id: 'rn-bg-3',
        kategori: 'Belanja Modal',
        uraian: 'Peremajaan Tempat Tidur Pasien & Infusion Pump',
        pagu: 300_000_000,
        realisasi: 240_000_000,
      },
    ],

    catatanKendala: 'Kendala dirangkum dari evaluasi indikator mutu 5 zona, kecepatan bed turnaround, dan laporan sarana prasarana ruangan.',
    issuesList: [
      {
        id: 'rn-is-1',
        aspek: 'Bottleneck Layanan',
        uraian: 'Waktu tunggu pemulangan pasien (discharge) dan pembersihan tempat tidur masih bervariasi antar zona.',
        akarMasalah: 'Menunggu finalisasi resume medis, verifikasi farmasi, dan kesiapan transportasi keluarga pasien.',
        dampak: 'Memperlambat transfer pasien baru dari IGD saat jam padat.',
      },
      {
        id: 'rn-is-2',
        aspek: 'Keterbatasan Alat/Ruang',
        uraian: 'Okupansi tidak merata antar kelas perawatan serta beberapa pompa infus membutuhkan kalibrasi terjadwal.',
        akarMasalah: 'Tingginya permintaan bangsal Kelas 3 dan ruang isolasi pada musim peningkatan kasus infeksi.',
        dampak: 'Fluktuasi BOR antar zona.',
      },
    ],

    rtlList:
      rtlLines.length > 0
        ? rtlLines.slice(0, 4).map((line, i) => ({
            id: `rn-rtl-${i + 1}`,
            program: line,
            kategori: i === 0 ? 'Perbaikan Layanan' : i === 1 ? 'Mutu & Keselamatan' : 'Pelatihan SDM',
            targetCapaian: 'Tercapai 100% sesuai standar PMKP',
            jadwal: `Triwulan berjalan ${year}`,
            pic: 'Kepala Instalasi & Karu 5 Zona',
          }))
        : [
            {
              id: 'rn-rtl-1',
              program: 'Penerapan Discharge Planning H-1 untuk mempercepat bed turnaround < 2 jam',
              kategori: 'Perbaikan Layanan',
              targetCapaian: 'TOI ideal 1–3 hari & kepuasan pasien >= 90%',
              jadwal: `Bulan berjalan ${year}`,
              pic: 'Kepala Ruangan 5 Zona',
            },
            {
              id: 'rn-rtl-2',
              program: 'Penjadwalan kalibrasi BPFK untuk seluruh Infusion/Syringe Pump & EKG ruangan',
              kategori: 'Kalibrasi/Pengadaan',
              targetCapaian: '100% alat terkalibrasi aktif',
              jadwal: `Triwulan IV ${year}`,
              pic: 'PJ Alkes Rawat Inap & IPSRS',
            },
          ],

    kesimpulan: [
      `Instalasi Rawat Inap pada Periode ${analytics.periodLabel} melayani ${eff.pasienMasuk} admisi dan ${eff.pasienKeluarTotal} pasien pulang (${eff.hariPerawatan} Hari Perawatan) dengan BOR ${eff.bor}%, ALOS ${eff.alos} hari, TOI ${eff.toi} hari, dan NDR ${eff.ndr}‰.`,
      `Layanan Bayi Rawat Gabung (non-BOR) mencatat ${bayi.totalPeriode} bayi (${bayi.normalPeriode} persalinan normal, ${bayi.scPeriode} SC) dengan pemantauan keselamatan ibu-bayi penuh.`,
      `Pemantauan 10 indikator mutu rawat inap, kepatuhan sensus shift (${analytics.censusCompliancePct}%), dan asesmen awal 24 jam (${analytics.asesmenAwalTotal.pct}%) menjadi dasar penetapan RTL PDSA.`,
    ],
    rekomendasi: [
      'Memperkuat koordinasi discharge planning lintas profesi (DPJP, Perawat, Farmasi, dan Casemix) untuk mempercepat kesiapan tempat tidur.',
      'Menjaga jadwal kalibrasi berkala alat medis ruangan serta pemeliharaan fasilitas fisik 5 zona bersama IPSRS.',
      'Melaksanakan pembinaan berkala kepatuhan asesmen awal <= 24 jam, jam visite DPJP, dan keselamatan pasien.',
    ],
    kalimatPenutup: `Demikian laporan kinerja efisiensi dan mutu ${unitName} RSUD Rengasdengklok Periode ${analytics.periodLabel} ini kami susun sebagai bahan evaluasi manajemen dan perbaikan mutu pelayanan berkelanjutan.`,
  };

  return {
    moduleKey: 'RANAP',
    scopeKey: zoneScope,
    periodKey: `${periodType}_${year}_${month}_${quarter}`,
    unitName,
    unitShortName,
    reportCategoryLabel,
    periodLabel: analytics.periodLabel,
    year,
    docTitleMain: `${reportCategoryLabel}\nTAHUN ${year}\nINSTALASI RAWAT INAP`,
    docSubtitle: `${analytics.scopeLabel} · Periode ${analytics.periodLabel}`,
    kpiMetrics,
    operationalSummaryTable,
    operationalComparisonTable,
    operationalChart,
    qualityTable,
    safetyTable,
    appendixTables,
    defaultForm,
  };
}

// =========================================================================
// ADAPTER 4: INSTALASI PONEK & KAMAR BERSALIN (VK) — ZERO-PII
// =========================================================================
export function buildPonekReportDataset(
  state: PonekStateBundle,
  analytics: PonekAnalyticsResult,
  shiftMatrices: {
    periodeBulan: string;
    ponek: PonekShiftMatrixUnit;
    vk: PonekShiftMatrixUnit;
  },
  user: UserProfile
): InstitutionalReportDataset {
  const { cakupan, tipePeriode, tahun, bulan, triwulan, labelPeriode } = analytics.meta;
  const scopeLabel = getPonekScopeLabel(cakupan);
  const unitName = `Instalasi PONEK & Kamar Bersalin (VK) — ${scopeLabel}`;
  const unitShortName =
    cakupan === 'IGD_PONEK'
      ? 'IGD Kebidanan / PONEK'
      : cakupan === 'VK_BERSALIN'
        ? 'Kamar Bersalin (VK)'
        : 'PONEK & VK';

  const reportCategoryLabel =
    tipePeriode === 'BULANAN'
      ? 'LAPORAN BULANAN'
      : tipePeriode === 'TRIWULAN'
        ? `LAPORAN TRIWULAN ${triwulan}`
        : 'LAPORAN TAHUNAN';

  const todayDmy = formatDmy(new Date().toISOString().slice(0, 10));
  const todayLong = formatIndoLongDate();
  const s = analytics.summary;
  const i8 = analytics.indikator8;
  const bayi = s.luaranBayi;

  const fmtEv = (ev: PonekMutuEval) =>
    ev.status === 'TDD' || ev.capaian === null ? 'TDD' : `${ev.capaian.toFixed(1)}%`;
  const fmtNd = (ev: PonekMutuEval) => (ev.denum === 0 ? '0/0' : `${ev.num}/${ev.denum}`);
  const fmtTarget = (ev: PonekMutuEval) => `${ev.isMax ? '≤' : '≥'} ${ev.target}%`;

  const ponekBedCount = state.beds.filter((b) => b.subUnit === 'IGD_PONEK' && b.statusAktif).length;
  const vkBedCount = state.beds.filter((b) => b.subUnit === 'VK_BERSALIN' && b.statusAktif).length;
  const activeBedsLabel =
    cakupan === 'IGD_PONEK'
      ? `${ponekBedCount} Bed PONEK`
      : cakupan === 'VK_BERSALIN'
        ? `${vkBedCount} Bed VK`
        : `${ponekBedCount} Bed PONEK + ${vkBedCount} Bed VK`;

  const autoRtlText = buildPonekAutoNarasiRtl(analytics);

  // Derive date range matching analytics.meta for Asuhan Kebidanan & 7 Kinerja VK/PONEK (Zero-PII)
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const lastDayOfMonth = (y: number, m: number) => new Date(y, m, 0).getDate();
  let tglAwal = `${tahun}-01-01`;
  let tglAkhir = `${tahun}-12-31`;
  if (tipePeriode === 'BULANAN') {
    tglAwal = `${tahun}-${pad2(bulan)}-01`;
    tglAkhir = `${tahun}-${pad2(bulan)}-${pad2(lastDayOfMonth(tahun, bulan))}`;
  } else if (tipePeriode === 'TRIWULAN') {
    const qStartMap: Record<'Q1' | 'Q2' | 'Q3' | 'Q4', number> = { Q1: 1, Q2: 4, Q3: 7, Q4: 10 };
    const mStart = qStartMap[triwulan] || 1;
    const mEnd = mStart + 2;
    tglAwal = `${tahun}-${pad2(mStart)}-01`;
    tglAkhir = `${tahun}-${pad2(mEnd)}-${pad2(lastDayOfMonth(tahun, mEnd))}`;
  }
  const asuhanKinerja = computePonekAsuhanKinerja(state, { tglAwal, tglAkhir, cakupan });
  const fmtPctOrTdd = (val: number | null) => (val === null ? 'TDD' : `${val.toFixed(1)}%`);

  const kpiMetrics: ReportKpiMetric[] = [
    {
      label: cakupan === 'VK_BERSALIN' ? 'Kunjungan VK' : 'Kunjungan PONEK',
      value: String(cakupan === 'VK_BERSALIN' ? s.totalVk : s.totalPonek),
      target: activeBedsLabel,
      status: 'TERPANTAU',
    },
    {
      label: 'Persalinan Definitif',
      value: String(s.totalPersalinan),
      target: `Transfer VK: ${s.totalTransferVk}`,
      status: 'TERPANTAU',
    },
    {
      label: 'INM SC Cito ≤30 mnt',
      value: fmtEv(i8.m1_scCito),
      target: 'Target ≥ 80%',
      status: i8.m1_scCito.status,
    },
    {
      label: 'SC Rate (SPM 5)',
      value: fmtEv(i8.m5_scRate),
      target: 'Target ≤ 20%',
      status: i8.m5_scRate.status,
    },
  ];

  const operationalSummaryTable: ReportTableBlock = {
    id: 'tabel-3-1',
    title: 'Tabel 3.1. Ringkasan Kinerja Operasional & Luaran Maternal-Neonatal (Bebas PII)',
    columns: ['Indikator Layanan', 'Nilai Aktual', 'Keterangan / Target'],
    rows: [
      ['Kunjungan IGD Kebidanan / PONEK', String(s.totalPonek), `Kapasitas ${ponekBedCount} bed (PNK-01), sinkron dua arah IGD`],
      ['Transfer dari PONEK ke Kamar Bersalin (VK)', String(s.totalTransferVk), 'Alur Transfer 1-Klik terintegrasi'],
      ['Kunjungan Kamar Bersalin (VK)', String(s.totalVk), `Kapasitas ${vkBedCount} bed VK (VK-01 s.d. VK-04)`],
      ['Total Persalinan Definitif', String(s.totalPersalinan), `SC Rate (SPM 5): ${fmtEv(i8.m5_scRate)}`],
      ['Distribusi Triase PONEK (Merah / Kuning / Hijau)', `${analytics.triasePonek.Merah} / ${analytics.triasePonek.Kuning} / ${analytics.triasePonek.Hijau}`, 'Response time ≤ 5 mnt: ' + fmtEv(i8.m3_respTime)],
      ['Total Kelahiran Bayi', String(bayi.totalBayi), `Hidup Bugar: ${bayi.hidupBugar} · Asfiksia: ${bayi.asfiksia} · Stillbirth: ${bayi.stillbirth}`],
      ['Profil Berat Badan Lahir (Normal / BBLR / BBLSR / Makrosomia)', `${bayi.normalBbl} / ${bayi.bblr} / ${bayi.bblsr} / ${bayi.makrosomia}`, 'Data agregat tanpa identitas pasien'],
      ['Kepatuhan Sensus 3 Shift (PONEK / VK)', `${shiftMatrices.ponek.persen.toFixed(1)}% / ${shiftMatrices.vk.persen.toFixed(1)}%`, `Periode ${shiftMatrices.periodeBulan}`],
      ['Total Asuhan Kebidanan (Hamil / Post Partum / Bayi Sehat / Abortus)', `${asuhanKinerja.totalAsuhan} (${asuhanKinerja.byJenis.HAMIL} / ${asuhanKinerja.byJenis.POST_PARTUM} / ${asuhanKinerja.byJenis.BAYI_SEHAT} / ${asuhanKinerja.byJenis.ABORTUS})`, `Checklist: ${fmtPctOrTdd(asuhanKinerja.avgChecklistPct)} · SOAP: ${fmtPctOrTdd(asuhanKinerja.soapLengkapPct)}`],
      ['Total Capaian 7 Poin Kinerja VK & PONEK', String(asuhanKinerja.totalKinerja), 'Agregat otomatis bebas PII (terdeduplikasi)'],
    ],
    rightAlignCols: [1],
  };

  const operationalComparisonTable: ReportTableBlock = {
    id: 'tabel-3-2',
    title: 'Tabel 3.2. Tren Bulanan Kunjungan IGD PONEK & Kamar Bersalin (VK)',
    columns: ['Periode Bulan', 'Kunjungan PONEK', 'Kunjungan VK', 'Total Gabungan'],
    rows: analytics.trenBulanan.map((t) => [
      t.bulan,
      String(t.ponek),
      String(t.vk),
      String(t.ponek + t.vk),
    ]),
    totalRow: [
      'TOTAL',
      String(analytics.trenBulanan.reduce((acc, t) => acc + t.ponek, 0)),
      String(analytics.trenBulanan.reduce((acc, t) => acc + t.vk, 0)),
      String(analytics.trenBulanan.reduce((acc, t) => acc + t.ponek + t.vk, 0)),
    ],
    rightAlignCols: [1, 2, 3],
  };

  const operationalChart: ReportChartSpec = {
    id: 'grafik-3-1',
    title: `GRAFIK 3.1. TREN KUNJUNGAN IGD PONEK & KAMAR BERSALIN (VK) — ${labelPeriode.toUpperCase()}`,
    labels: analytics.trenBulanan.map((t) => t.bulan),
    series: [
      { name: 'IGD PONEK', color: '#15803D', values: analytics.trenBulanan.map((t) => t.ponek) },
      { name: 'Kamar Bersalin (VK)', color: '#2563EB', values: analytics.trenBulanan.map((t) => t.vk) },
    ],
  };

  const qualityTable: ReportTableBlock = {
    id: 'tabel-4-1',
    title: 'Tabel 4.1. Capaian 8 Indikator Mutu Nasional, Unit & SPM PONEK & VK',
    columns: ['Kode', 'Indikator Mutu PONEK & VK', 'Num / Den', 'Capaian', 'Target', 'Status'],
    rows: [
      ['INM-04', 'Waktu Tanggap SC Emergensi Kategori 1 (≤ 30 Menit)', fmtNd(i8.m1_scCito), fmtEv(i8.m1_scCito), fmtTarget(i8.m1_scCito), i8.m1_scCito.status],
      ['IMU-01', 'Penanganan Pre-Eklamsia Berat / Eklamsia Sesuai SPO (MgSO4)', fmtNd(i8.m2_pebSpo), fmtEv(i8.m2_pebSpo), fmtTarget(i8.m2_pebSpo), i8.m2_pebSpo.status],
      ['IMU-02', 'Response Time Emergensi Kebidanan ≤ 5 Menit', fmtNd(i8.m3_respTime), fmtEv(i8.m3_respTime), fmtTarget(i8.m3_respTime), i8.m3_respTime.status],
      ['SPM-01', 'Kematian Ibu — Perdarahan Maternal', fmtNd(i8.m4_kematianIbu.perdarahan), fmtEv(i8.m4_kematianIbu.perdarahan), fmtTarget(i8.m4_kematianIbu.perdarahan), i8.m4_kematianIbu.perdarahan.status],
      ['SPM-02', 'Kematian Ibu — Pre-Eklamsia / Eklamsia', fmtNd(i8.m4_kematianIbu.peb), fmtEv(i8.m4_kematianIbu.peb), fmtTarget(i8.m4_kematianIbu.peb), i8.m4_kematianIbu.peb.status],
      ['SPM-03', 'Kematian Ibu — Sepsis Maternal', fmtNd(i8.m4_kematianIbu.sepsis), fmtEv(i8.m4_kematianIbu.sepsis), fmtTarget(i8.m4_kematianIbu.sepsis), i8.m4_kematianIbu.sepsis.status],
      ['SPM-05', 'Angka Operasi Seksio Sesarea (SC Rate)', fmtNd(i8.m5_scRate), fmtEv(i8.m5_scRate), fmtTarget(i8.m5_scRate), i8.m5_scRate.status],
      ['SPM-06', 'Asuhan Persalinan VK Sesuai Standar', fmtNd(i8.m6_asuhanVk), fmtEv(i8.m6_asuhanVk), fmtTarget(i8.m6_asuhanVk), i8.m6_asuhanVk.status],
      ['IMU-03', 'Inisiasi Menyusu Dini (IMD) ≥ 1 Jam', fmtNd(i8.m6_imd), fmtEv(i8.m6_imd), fmtTarget(i8.m6_imd), i8.m6_imd.status],
      ['SPM-07', 'Pemberi Pelayanan PONEK Bersertifikasi Terlatih', fmtNd(i8.m7_timTerlatih), fmtEv(i8.m7_timTerlatih), fmtTarget(i8.m7_timTerlatih), i8.m7_timTerlatih.status],
      ['SPM-08', 'Konseling & Pelayanan KB Pasca Salin', fmtNd(i8.m8_kb), fmtEv(i8.m8_kb), fmtTarget(i8.m8_kb), i8.m8_kb.status],
      ['IKM', 'Indeks Kepuasan Masyarakat (IKM) PONEK & VK', fmtNd(i8.m8_kepuasan), fmtEv(i8.m8_kepuasan), fmtTarget(i8.m8_kepuasan), i8.m8_kepuasan.status],
    ],
    rightAlignCols: [2, 3],
    centerAlignCols: [0, 4, 5],
  };

  const safetyTable: ReportTableBlock = {
    id: 'tabel-4-2',
    title: 'Tabel 4.2. Kepatuhan 6 Sasaran Keselamatan Pasien (SKP) PONEK & VK',
    columns: ['Kode', 'Sasaran Keselamatan Pasien', 'Num / Den', 'Capaian', 'Target', 'Status'],
    rows: analytics.skp6.map((skp) => [
      skp.kode,
      skp.nama,
      fmtNd(skp.res),
      fmtEv(skp.res),
      fmtTarget(skp.res),
      skp.res.status,
    ]),
    rightAlignCols: [2, 3],
    centerAlignCols: [0, 4, 5],
  };

  const appendixTables: ReportTableBlock[] = [
    {
      id: 'lampiran-1',
      title: 'Lampiran 1. Metode Persalinan VK & Distribusi Jaminan',
      columns: ['Kategori / Metode Persalinan', 'Jumlah'],
      rows:
        analytics.jenisPersalinanVk.length > 0
          ? analytics.jenisPersalinanVk.map((j) => [j.name, String(j.value)])
          : [['Belum ada persalinan tercatat pada periode ini', '0']],
      rightAlignCols: [1],
    },
    {
      id: 'lampiran-2',
      title: 'Lampiran 2. Jejaring Faskes Perujuk & Top Diagnosis ICD-10 (Bebas PII)',
      columns: ['Faskes Perujuk / Diagnosis', 'Kategori', 'Jumlah'],
      rows: [
        ...analytics.topRujukan.slice(0, 6).map((r) => [r.nama, 'Rujukan', String(r.jumlah)]),
        ...analytics.topIcd10.slice(0, 6).map((d) => [d.diagnosis, 'ICD-10', String(d.jumlah)]),
      ],
      rightAlignCols: [2],
    },
    {
      id: 'lampiran-3',
      title: 'Lampiran 3. Kesiapan Kit Emergensi PONEK & VK',
      columns: ['Komponen Kit Emergensi', 'Siap / Total', 'Kesiapan (%)'],
      rows:
        analytics.kesiapanKit.length > 0
          ? analytics.kesiapanKit.map((k) => [
              k.item,
              `${k.siap}/${k.total}`,
              k.persen === null ? 'TDD' : `${k.persen.toFixed(1)}%`,
            ])
          : [['Belum ada log checklist kesiapan kit', '0/0', 'TDD']],
      rightAlignCols: [1, 2],
    },
    {
      id: 'lampiran-4',
      title: 'Lampiran 4. Rekapitulasi Asuhan Kebidanan (4 Jenis Layanan, Bebas PII)',
      columns: ['Jenis Asuhan Kebidanan / Metode KB', 'Jumlah', 'Keterangan'],
      rows: [
        ...(['HAMIL', 'POST_PARTUM', 'BAYI_SEHAT', 'ABORTUS'] as const).map((j) => [
          PONEK_ASUHAN_LABELS[j].label,
          String(asuhanKinerja.byJenis[j]),
          `Total Periode: ${asuhanKinerja.totalAsuhan} asuhan`,
        ]),
        [
          'Kepatuhan Checklist Klinis & Kelengkapan SOAP',
          fmtPctOrTdd(asuhanKinerja.avgChecklistPct),
          `SOAP Lengkap: ${fmtPctOrTdd(asuhanKinerja.soapLengkapPct)}`,
        ],
        ...(asuhanKinerja.kbByMetode.length > 0
          ? asuhanKinerja.kbByMetode.map((kb) => [
              `KB Pasca Nifas — ${kb.metode}`,
              String(kb.count),
              'Agregat layanan KB pasca nifas',
            ])
          : [['KB Pasca Nifas (Metode)', '0', 'Belum ada pelayanan KB tercatat pada periode ini']]),
      ],
      rightAlignCols: [1],
    },
    {
      id: 'lampiran-5',
      title: 'Lampiran 5. Capaian 7 Poin Kinerja VK & PONEK (Bebas PII)',
      columns: ['No', 'Indikator Kinerja VK & PONEK', 'Realisasi', 'Target', 'Capaian', 'Status'],
      rows: asuhanKinerja.kinerjaItems.map((it) => [
        String(it.nomor),
        it.label,
        String(it.realisasi),
        it.target !== null ? String(it.target) : 'TDD',
        it.capaianPct !== null ? `${it.capaianPct.toFixed(1)}%` : 'TDD',
        it.status,
      ]),
      rightAlignCols: [2, 3, 4],
      centerAlignCols: [0, 5],
    },
  ];

  const equipmentList: EquipmentItem[] =
    analytics.kesiapanKit.length > 0
      ? analytics.kesiapanKit.map((k, idx) => ({
          id: `pnk-eq-${idx + 1}`,
          namaAlat: k.item,
          jumlah: Math.max(1, k.total),
          kondisiLayak: k.siap,
          statusKalibrasi: k.persen !== null && k.persen >= 100 ? 'Terkalibrasi' : 'Jadwal Ulang',
          jadwalKalibrasi: `Triwulan berjalan ${tahun}`,
          keterangan: k.persen === null ? 'Menunggu checklist shift' : `Kesiapan ${k.persen.toFixed(1)}%`,
        }))
      : [
          { id: 'pnk-eq-1', namaAlat: 'Infant Warmer & Neopuff Resusitasi Neonatal', jumlah: 2, kondisiLayak: 2, statusKalibrasi: 'Terkalibrasi', jadwalKalibrasi: `Tahun ${tahun}`, keterangan: 'Siaga 24/7 di PNK-01 & VK' },
          { id: 'pnk-eq-2', namaAlat: 'CTG & Fetal Doppler Maternal', jumlah: 3, kondisiLayak: 3, statusKalibrasi: 'Terkalibrasi', jadwalKalibrasi: `Tahun ${tahun}`, keterangan: 'Monitoring kesejahteraan janin' },
          { id: 'pnk-eq-3', namaAlat: 'Syringe Pump MgSO4 & Monitor Vital', jumlah: 4, kondisiLayak: 4, statusKalibrasi: 'Terkalibrasi', jadwalKalibrasi: `Tahun ${tahun}`, keterangan: 'Protokol PEB/Eklamsia' },
          { id: 'pnk-eq-4', namaAlat: 'Set Resusitasi Maternal / Kit HPP & Sepsis', jumlah: 2, kondisiLayak: 2, statusKalibrasi: 'Terkalibrasi', jadwalKalibrasi: `Tahun ${tahun}`, keterangan: 'Tersegel & siap pakai' },
        ];

  const sdmCertItems: SdmItem[] =
    analytics.sdmSertifikasi.length > 0
      ? analytics.sdmSertifikasi.map((r, idx) => ({
          id: `pnk-sdm-${idx + 1}`,
          profesi: `${r.judulAtauNama} (${r.kategoriAtauJabatan || 'Tim PONEK'})`,
          jumlah: 1,
          pendidikanKompetensi: r.detailDeskripsi || 'Kompetensi PONEK & VK',
          sertifikasiPelatihan: r.rencanaTindakLanjut || 'Tersertifikasi PONEK',
          keterangan: `Status: ${r.statusRtl}`,
        }))
      : [
          { id: 'pnk-sdm-1', profesi: 'Dokter Spesialis Obstetri & Ginekologi (Sp.OG)', jumlah: 3, pendidikanKompetensi: 'DPJP Obstetri & Emergensi Maternal', sertifikasiPelatihan: 'Pelatihan PONEK', keterangan: 'Jadwal jaga & konsul 24/7' },
          { id: 'pnk-sdm-2', profesi: 'Dokter Spesialis Anak (Sp.A)', jumlah: 2, pendidikanKompetensi: 'DPJP Perinatologi & Resusitasi Bayi', sertifikasiPelatihan: 'Resusitasi Neonatal', keterangan: 'Standby risiko tinggi' },
          { id: 'pnk-sdm-3', profesi: 'Dokter Spesialis Anestesi (Sp.An)', jumlah: 1, pendidikanKompetensi: 'dr. Muhammad Husain, Sp.An', sertifikasiPelatihan: 'SC Cito & Stabilisasi Kritis', keterangan: 'Kolaborasi IBS' },
          { id: 'pnk-sdm-4', profesi: 'Dokter Umum IGD / PONEK', jumlah: 2, pendidikanKompetensi: 'Triase & Stabilisasi Awal Maternal', sertifikasiPelatihan: 'ACLS / PPGDON', keterangan: 'Siaga 3 shift' },
          { id: 'pnk-sdm-5', profesi: 'Perawat & Bidan PONEK / VK', jumlah: 2, pendidikanKompetensi: 'Asuhan Persalinan & PONEK', sertifikasiPelatihan: 'APN / PPGDON / PONEK', keterangan: 'Koordinasi 24/7' },
        ];

  const kendalaLogs = analytics.kendalaRtl.filter((r) => r.tipeRecord === 'KENDALA_RTL');
  const drillLogs = analytics.kendalaRtl.filter((r) => r.tipeRecord === 'CODE_GREEN_DRILL');

  const issuesList: IssueItem[] =
    kendalaLogs.length > 0
      ? kendalaLogs.slice(0, 6).map((k, idx) => ({
          id: `pnk-is-${idx + 1}`,
          aspek: 'Bottleneck Layanan',
          uraian: k.judulAtauNama,
          akarMasalah: k.detailDeskripsi || 'Evaluasi internal shift PONEK & VK',
          dampak: `Status RTL: ${k.statusRtl}`,
        }))
      : [
          {
            id: 'pnk-is-1',
            aspek: 'Bottleneck Layanan',
            uraian: 'Variasi kelengkapan dokumentasi waktu keputusan–insisi (T1–T2) pada rujukan SC Cito kategori 1.',
            akarMasalah: 'Transisi cepat antara ruang PONEK, IBS, dan tim anestesi saat jam sibuk.',
            dampak: 'Mempengaruhi akurasi capaian INM-04 waktu tanggap SC emergensi ≤ 30 menit.',
          },
          {
            id: 'pnk-is-2',
            aspek: 'Keterbatasan Alat/Ruang',
            uraian: 'Lonjakan pasien rujukan obstetri risiko tinggi secara bersamaan pada shift sore dan malam.',
            akarMasalah: 'Keterbatasan tempat tidur observasi maternal dan alur konfirmasi pra-rujukan faskes primer.',
            dampak: 'Berpotensi memperpanjang waktu tunggu transfer dari IGD PONEK ke VK.',
          },
        ];

  const rtlList: RtlItem[] = [
    ...kendalaLogs
      .filter((k) => k.rencanaTindakLanjut)
      .slice(0, 4)
      .map((k, idx) => ({
        id: `pnk-rtl-${idx + 1}`,
        program: k.rencanaTindakLanjut,
        kategori: 'Perbaikan Layanan' as const,
        targetCapaian: `Tindak lanjut ${k.judulAtauNama}`,
        jadwal: k.periodeBulan || `${tahun}`,
        pic: k.pembuat || 'Koordinator VK & PONEK',
      })),
    ...drillLogs.slice(0, 2).map((d, idx) => ({
      id: `pnk-drill-${idx + 1}`,
      program: `Simulasi Code Green Drill: ${d.judulAtauNama}`,
      kategori: 'Mutu & Keselamatan' as const,
      targetCapaian: d.rencanaTindakLanjut || 'Respon tim emergensi ≤ 5 menit',
      jadwal: d.periodeBulan || `${tahun}`,
      pic: d.pembuat || 'Tim PONEK & VK',
    })),
  ];

  if (rtlList.length === 0) {
    rtlList.push(
      {
        id: 'pnk-rtl-def-1',
        program: 'Optimasi alur aktivasi Code Green & komunikasi T1–T2 SC Cito bersama IBS dan Anestesi',
        kategori: 'Mutu & Keselamatan',
        targetCapaian: 'INM SC Cito ≤ 30 menit ≥ 80%',
        jadwal: `Periode berjalan ${tahun}`,
        pic: 'Ketua Tim PONEK & Ka. IBS',
      },
      {
        id: 'pnk-rtl-def-2',
        program: 'Penguatan kepatuhan pengisian sensus 3 shift terpisah serta checklist kit emergensi maternal-neonatal',
        kategori: 'Perbaikan Layanan',
        targetCapaian: 'Kepatuhan sensus ≥ 95% & Kit Siap 100%',
        jadwal: `Bulanan ${tahun}`,
        pic: 'Koordinator VK & PONEK',
      }
    );
  }

  const defaultForm: InstitutionalReportFormState = {
    cutoffDate: todayDmy,
    tanggalPengesahan: todayLong,
    kotaPengesahan: 'Rengasdengklok',
    kataPengantar: [
      `Puji syukur kami panjatkan ke hadirat Tuhan Yang Maha Esa atas tersusunnya laporan resmi kinerja pelayanan, mutu, dan keselamatan pasien ${unitName} UPTD RSUD Rengasdengklok Periode ${labelPeriode}.`,
      `Laporan ini menyajikan evaluasi menyeluruh operasional IGD Kebidanan/PONEK (termasuk sinkronisasi dua arah dengan Zona PONEK IGD pada bed PNK-01), Kamar Bersalin (VK-01 s.d. VK-04), capaian 8 indikator mutu, 6 Sasaran Keselamatan Pasien, kesiapan kit emergensi, serta rencana tindak lanjut PDSA tanpa memuat identitas pribadi pasien (bebas PII).`,
    ],
    jabatanPembuat: PONEK_DEFAULT_SIGNATORIES.jabatanKetua,
    namaPembuat: user.namaLengkap || PONEK_DEFAULT_SIGNATORIES.namaKetua,
    nipPembuat: PONEK_DEFAULT_SIGNATORIES.nipKetua,
    jabatanMengetahui: PONEK_DEFAULT_SIGNATORIES.jabatanKabid,
    namaMengetahui: PONEK_DEFAULT_SIGNATORIES.namaKabid,
    nipMengetahui: PONEK_DEFAULT_SIGNATORIES.nipKabid,

    latarBelakang: [
      'Pelayanan Obstetri Neonatal Emergensi Komprehensif (PONEK) 24 jam merupakan layanan kritis RSUD Rengasdengklok untuk menurunkan angka kematian ibu (AKI) dan angka kematian bayi (AKB) di wilayah kerja Kabupaten Karawang.',
      'Integrasi real-time antara Zona PONEK IGD (1 bed: PNK-01) dan Kamar Bersalin (4 bed seragam: VK-01 s.d. VK-04) memastikan stabilisasi cepat, transfer 1-klik terpantau, serta pencatatan indikator mutu nasional dan SPM yang akurat.',
    ],
    tugasPokokFungsi: [
      'Melakukan triase obstetri/neonatal, stabilisasi emergensi, dan penanganan kegawatdaruratan maternal (PEB/Eklamsia, HPP, Sepsis) 24 jam.',
      'Menyelenggarakan pertolongan persalinan normal maupun berisiko tinggi di Kamar Bersalin (VK) beserta asuhan bayi baru lahir dan IMD 1 jam.',
      'Mengkoordinasikan aktivasi SC Emergensi Kategori 1 bersama IBS & Anestesi serta jejaring rujukan maternal-neonatal.',
    ],
    tujuanUmum: `Mengevaluasi kinerja pelayanan, mutu klinis, kesiapan sumber daya, dan keselamatan pasien ${unitName} pada Periode ${labelPeriode}.`,
    tujuanKhusus: [
      'Menyajikan statistik agregat kunjungan IGD PONEK, transfer VK, persalinan definitif, dan luaran bayi bebas PII.',
      'Mengukur capaian INM SC Cito ≤30 mnt, IMU PEB/Eklamsia sesuai SPO, Response Time ≤5 mnt, SPM persalinan, IMD, KB, dan IKM.',
      'Merumuskan kendala operasional dan rencana tindak lanjut PDSA bersama manajemen RS.',
    ],
    orgAtasan: 'Kepala Bidang Pelayanan Kesehatan',
    orgKepalaUnit: `${PONEK_DEFAULT_SIGNATORIES.namaKetua} (${PONEK_DEFAULT_SIGNATORIES.jabatanKetua})`,
    orgTim: [
      { title: 'Dokter Spesialis', detail: '3 Sp.OG · 2 Sp.A · 1 Sp.An (dr. Muhammad Husain, Sp.An)' },
      { title: 'IGD Kebidanan / PONEK', detail: `${ponekBedCount} bed (PNK-01) · Sinkron 2 arah IGD` },
      { title: 'Kamar Bersalin (VK)', detail: `${vkBedCount} bed VK (VK-01 s.d. VK-04) · Koordinator: ${PONEK_DEFAULT_SIGNATORIES.namaKoordinator}` },
    ],

    sdmList: sdmCertItems,
    jamOperasional: '24 Jam / 7 Hari (Layanan PONEK & VK Siaga Penuh)',
    pengaturanShift: '3 Shift Terpisah: SIF 1 Pagi (07.00–14.00) · SIF 2 Sore (14.00–21.00) · SIF 3 Malam (21.00–07.00)',
    equipmentList,

    evaluasiOperasional: `Pada Periode ${labelPeriode} (${scopeLabel}), tercatat ${s.totalPonek} kunjungan IGD PONEK, ${s.totalTransferVk} transfer ke VK, ${s.totalVk} kunjungan VK, dan ${s.totalPersalinan} persalinan definitif dengan ${bayi.totalBayi} bayi lahir (${bayi.hidupBugar} hidup bugar, ${bayi.asfiksia} asfiksia, ${bayi.bblr + bayi.bblsr} BBLR/BBLSR). Selain itu, terdokumentasi ${asuhanKinerja.totalAsuhan} Asuhan Kebidanan (rata-rata checklist ${fmtPctOrTdd(asuhanKinerja.avgChecklistPct)}, kelengkapan SOAP ${fmtPctOrTdd(asuhanKinerja.soapLengkapPct)}) dengan total ${asuhanKinerja.totalKinerja} poin realisasi Kinerja VK & PONEK (bebas PII).`,
    workPrograms: [
      { id: 'pnk-wp-1', program: 'Sinkronisasi Real-Time Zona PONEK IGD & Modul PONEK/VK', jadwal: 'Berjalan', target: '1 bed PONEK (PNK-01) & 4 bed VK', realisasi: `${ponekBedCount} PONEK · ${vkBedCount} VK tersinkron`, status: 'Tercapai' },
      { id: 'pnk-wp-2', program: 'Validasi Harian INM SC Emergensi Kategori 1 (T1–T2)', jadwal: 'Harian', target: '≥ 80% ≤ 30 menit', realisasi: fmtEv(i8.m1_scCito), status: i8.m1_scCito.status === 'TERCAPAI' ? 'Tercapai' : 'Berjalan' },
      { id: 'pnk-wp-3', program: 'Sensus & Checklist Kit Emergensi 3 Shift Terpisah', jadwal: '3 Shift/Hari', target: '≥ 95% kelengkapan', realisasi: `PONEK ${shiftMatrices.ponek.persen.toFixed(1)}% · VK ${shiftMatrices.vk.persen.toFixed(1)}%`, status: shiftMatrices.ponek.persen >= 95 && shiftMatrices.vk.persen >= 95 ? 'Tercapai' : 'Berjalan' },
    ],

    evaluasiMutu: autoRtlText,
    ringkasanIkp: `Pemantauan kejadian maternal kritis mencatat total kematian ibu pada periode ini sebanyak ${i8.m4_kematianIbu.totalMeninggal} kasus (Perdarahan: ${fmtNd(i8.m4_kematianIbu.perdarahan)}, PEB: ${fmtNd(i8.m4_kematianIbu.peb)}, Sepsis: ${fmtNd(i8.m4_kematianIbu.sepsis)}).`,
    ringkasanAuditMutu: `Audit 6 Sasaran Keselamatan Pasien (SKP) dan kesiapan kit emergensi dilaksanakan secara berkala per shift. Capaian IKM periode ini: ${fmtEv(i8.m8_kepuasan)}.`,
    feedbackList: [
      {
        id: 'pnk-fb-1',
        sumber: 'Survei Kepuasan Pasien (IKM)',
        uraian: 'Evaluasi kecepatan respons pelayanan emergensi kebidanan dan kenyamanan ruang bersalin.',
        jumlah: i8.m8_kepuasan.denum || 0,
        tindakLanjut: 'Peningkatan komunikasi SBAR saat serah terima dan optimalisasi edukasi IMD serta KB pasca salin.',
        status: 'Dalam Proses',
      },
    ],

    includeBudget: false,
    catatanAnggaran: 'Kebutuhan BMHP emergensi obstetri-neonatal, pemeliharaan kit PONEK, dan pelatihan kompetensi diusulkan melalui rencana kerja Bidang Pelayanan RSUD (opsional — aktifkan saklar di atas untuk menampilkan pada Daftar Isi, PDF, dan Slide).',
    budgetList: [
      { id: 'pnk-bg-1', kategori: 'Belanja Operasional', uraian: 'BMHP Persalinan, Obat High Alert (MgSO4, Oksitosin) & Kit Emergensi', pagu: 280_000_000, realisasi: 242_000_000 },
      { id: 'pnk-bg-2', kategori: 'Belanja Operasional', uraian: 'Pelatihan/Re-Sertifikasi PONEK, APN & Resusitasi Neonatal', pagu: 75_000_000, realisasi: 64_000_000 },
      { id: 'pnk-bg-3', kategori: 'Belanja Modal', uraian: 'Peremajaan CTG, Infant Warmer & Syringe Pump VK/PONEK', pagu: 210_000_000, realisasi: 168_000_000 },
    ],

    catatanKendala: 'Daftar kendala ditarik otomatis dari catatan KENDALA_RTL aktif pada modul PONEK & VK dan dapat disunting sebelum laporan disahkan.',
    issuesList,
    rtlList,

    kesimpulan: [
      `Pada Periode ${labelPeriode} (${scopeLabel}), layanan PONEK & VK mencatat ${s.totalPonek} kunjungan PONEK, ${s.totalTransferVk} transfer ke VK, ${s.totalVk} kunjungan VK, dan ${s.totalPersalinan} persalinan definitif dengan ${bayi.totalBayi} kelahiran bayi.`,
      `Indikator mutu utama: INM SC Cito ≤30 mnt (${fmtEv(i8.m1_scCito)}), PEB/Eklamsia SPO (${fmtEv(i8.m2_pebSpo)}), Response Time ≤5 mnt (${fmtEv(i8.m3_respTime)}), SC Rate (${fmtEv(i8.m5_scRate)}), dan KB Pasca Salin (${fmtEv(i8.m8_kb)}).`,
      `Seluruh data laporan disajikan dalam bentuk agregat bebas PII dan terintegrasi dua arah dengan Zona PONEK IGD serta PMKP RSUD Rengasdengklok.`,
    ],
    rekomendasi: [
      'Mempertahankan kesiapan 1 bed PONEK (PNK-01) dan 4 bed VK (VK-01 s.d. VK-04) beserta kelengkapan kit emergensi di seluruh shift.',
      'Meningkatkan koordinasi lintas unit (IGD, PONEK, VK, IBS, Anestesi, dan Perinatologi) guna mempercepat waktu tanggap SC Cito.',
      'Melaksanakan evaluasi rutin Code Green Drill dan re-sertifikasi PONEK bagi dokter, bidan, dan perawat baru.',
    ],
    kalimatPenutup: `Demikian laporan resmi ${unitName} UPTD RSUD Rengasdengklok Periode ${labelPeriode} ini disusun sebagai bahan evaluasi manajemen, komite mutu PMKP, dan peningkatan pelayanan ibu serta bayi berkelanjutan.`,
  };

  return {
    moduleKey: 'PONEK',
    scopeKey: cakupan,
    periodKey: `${tipePeriode}_${tahun}_${bulan}_${triwulan}`,
    unitName,
    unitShortName,
    reportCategoryLabel,
    periodLabel: labelPeriode,
    year: tahun,
    docTitleMain: `${reportCategoryLabel}\nTAHUN ${tahun}\nINSTALASI ${unitShortName.toUpperCase()}`,
    docSubtitle: `${scopeLabel} · Periode ${labelPeriode} · Bebas PII`,
    kpiMetrics,
    operationalSummaryTable,
    operationalComparisonTable,
    operationalChart,
    qualityTable,
    safetyTable,
    appendixTables,
    defaultForm,
  };
}

