import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Database,
  ExternalLink,
  FileBarChart2,
  FileSpreadsheet,
  FlaskConical,
  History,
  MonitorPlay,
  PlusCircle,
  ShieldCheck,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { UserProfile } from '../shared/types';
import {
  canManageLabMaster,
  canWriteLabOperations,
  computeLabDashboardStats,
  getLabQuarter,
  getLabWibToday,
  type LabDataSourceMode,
  type LabNuhaArchiveBundle,
  type LabPeriodMode,
  type LabStateBundle,
} from '../shared/lab';
import { LabDashboardPanel } from './LabDashboardPanel';
import { LabInputQueuePanel } from './LabInputQueuePanel';
import { LabHistoryPanel } from './LabHistoryPanel';
import { LabRujukanKeluarPanel } from './LabRujukanKeluarPanel';
import { LabAuditSkpPanel } from './LabAuditSkpPanel';
import { LabShiftQcPanel } from './LabShiftQcPanel';
import { LabNuhaImportPanel } from './LabNuhaImportPanel';
import { LabReportMasterPanel } from './LabReportMasterPanel';

import { MODULE_SUB_TABS } from '../shared/moduleNav';
import { EmptySubTabsState, SubTabKeepAlive } from './OpenSubTabsBar';

interface LabViewProps {
  user: UserProfile;
  refreshTick: number;
  onOpenTvDisplay: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  externalActiveSubTab?: string | null;
  externalOpenSubTabs?: string[];
  onExternalSubTabChange?: (tab: string) => void;
}

type LabBootstrapResponse = LabStateBundle & {
  nuha: LabNuhaArchiveBundle;
  storageMode?: string;
};

type LabTabId =
  | 'dashboard'
  | 'input'
  | 'tbak'
  | 'rujukan'
  | 'audit-skp'
  | 'rekap'
  | 'shift'
  | 'nuha'
  | 'report'
  | 'master';

const TABS: Array<{ id: LabTabId; label: string; icon: typeof BarChart3 }> = [
  { id: 'dashboard', label: 'Dashboard 6 Mutu', icon: BarChart3 },
  { id: 'input', label: 'Input & Antrean', icon: PlusCircle },
  { id: 'tbak', label: 'Nilai Kritis TBAK', icon: AlertTriangle },
  { id: 'rujukan', label: 'Rujukan Keluar', icon: ExternalLink },
  { id: 'audit-skp', label: 'Audit SKP Petugas', icon: ShieldCheck },
  { id: 'rekap', label: 'History & 5 Rekap', icon: History },
  { id: 'shift', label: 'PMI/QC & SDM', icon: ClipboardCheck },
  { id: 'nuha', label: 'Import NUHA F1/F3', icon: FileSpreadsheet },
  { id: 'report', label: 'Laporan PDF/PPTX', icon: FileBarChart2 },
  { id: 'master', label: 'Master 253 Perda', icon: Database },
];

const PANDUAN_PER_TAB: Record<LabTabId, { title: string; steps: string[]; tip: string }> = {
  dashboard: {
    title: 'Panduan Dashboard 6 Mutu, TAT 8 Kategori & Beban SIF',
    steps: [
      'Pilih sumber data (Utilitas Harian Analis atau Arsip NUHA Rikjang) dan periode (Bulanan / Triwulan / Tahunan).',
      'Pantau 6 Indikator Mutu Resmi — penyebut 0 otomatis ditampilkan TDD agar capaian tidak menyesatkan.',
      'Gunakan filter rentang tanggal pada Tren Harian serta tab pada Panel Mutu untuk melihat Σ Laporan 12 Bulan & TAT 8 Kategori Resmi.',
      'Klik judul kolom pada tabel Rekap Seluruh Jenis Pemeriksaan untuk mengurutkan beban RJ / RD / RI dan ekspor CSV.',
    ],
    tip: 'Perhitungan TAT (SPM/IMU 3) kini dihitung per item pemeriksaan agar akurat terhadap standar 8 kategori resmi RSUD.',
  },
  input: {
    title: 'Panduan Input & Antrean Pasien Lab',
    steps: [
      'Isi identitas pasien (No. RM, Nama, Tanggal Lahir), instalasi asal, dan jenis request (Reguler / CITO).',
      'Pilih satu atau lebih pemeriksaan dari katalog resmi 253 item Perda Kab. Karawang No. 6/2025.',
      'Catat jam daftar, jam sampling/terima, dan jam validasi hasil (aman lintas tengah malam untuk SIF 3 Malam).',
      'Perbarui status sampel hingga Selesai agar transaksi masuk perhitungan TAT dan antrean TV publik Zero-PII.',
    ],
    tip: 'Durasi lintas tengah malam (mis. 23:45 → 00:25) dihitung otomatis menjadi 40 menit.',
  },
  tbak: {
    title: 'Panduan Nilai Kritis TBAK (INM 1 & SKP 2)',
    steps: [
      'Catat setiap hasil nilai kritis beserta parameter, nilai hasil, dan jam validasi hasil oleh analis/DPJP.',
      'Isi jam pelaporan ke unit/DPJP untuk menghitung durasi lapor ≤30 menit secara otomatis.',
      'Pastikan ceklis metode TBAK lengkap (Tulis, Baca, Konfirmasi) terverifikasi dengan nama penerima laporan.',
      'Data TBAK otomatis tersinkron ke indikator INM 1 dan ringkasan SKP 2 pada tab Audit SKP Petugas.',
    ],
    tip: 'Jangan menghapus log TBAK yang sudah dilaporkan; gunakan pembaruan data bila terjadi koreksi jam konfirmasi.',
  },
  rujukan: {
    title: 'Panduan Monitoring Rujukan Keluar (16 Kolom RSUD)',
    steps: [
      'Masukkan tanggal, identitas pasien (No. RM, Nama, Tgl Lahir), dan nama pemeriksaan yang dirujuk keluar.',
      'Pilih lab rujukan tujuan (Prodia, Pramita, Cito, RSUD Karawang, Labkesda, Lab PA WAS, atau Hermina) dan jam pengambilan.',
      'Saat hasil diterima dari lab rujukan, klik Update Hasil untuk mengisi jam selesai dan nilai hasil.',
      'Status otomatis berubah dari Menunggu Hasil menjadi Selesai lengkap dengan durasi lintas tengah malam dan ekspor CSV 16 kolom.',
    ],
    tip: 'Total rujukan pada KPI Dashboard ikut memperhitungkan catatan di tab Rujukan Keluar pada periode aktif.',
  },
  'audit-skp': {
    title: 'Panduan Audit SKP Petugas (SKP 1, 3, 5, 6)',
    steps: [
      'Pilih jenis sasaran yang diaudit (SKP 1 Identifikasi, SKP 3 B3/Reagen, SKP 5 Hand Hygiene/APD, atau SKP 6 Risiko Jatuh).',
      'Lengkapi nama petugas, profesi, unit/ruangan, dan momen observasi sesuai daftar pilihan resmi.',
      'Jawab 4 syarat observasi PMKP (Ya / Tidak); status Patuh otomatis tercapai jika 4/4 bernilai Ya.',
      'Filter SKP 2 untuk melihat rekap otomatis dari log Nilai Kritis TBAK, lalu unduh CSV untuk pelaporan PMKP.',
    ],
    tip: 'SKP 2 tidak perlu diinput ulang secara manual karena otomatis terhubung ke log Nilai Kritis TBAK.',
  },
  rekap: {
    title: 'Panduan History & 5 Rekap Operasional',
    steps: [
      'Gunakan filter periode dan kata kunci pencarian untuk menelusuri riwayat transaksi laboratorium.',
      'Pilih sub-rekap: Log Transaksi, Rekap 9 Kategori, Format NUHA Per Item Test, Analis & Dokter, atau Rujukan & BDRS.',
      'Periksa kolom TAT, kategori usia, status rujukan, dan nilai omzet estimasi tarif Perda.',
      'Gunakan tombol ekspor CSV / PDF lanskap untuk arsip atau lampiran laporan.',
    ],
    tip: 'Tab "Format NUHA Per Item Test" otomatis memisahkan jumlah pemeriksaan per Rawat Jalan, IGD, dan Rawat Inap.',
  },
  shift: {
    title: 'Panduan Tutup Shift, Matriks 14 Hari, PMI/QC & SDM/RTL',
    steps: [
      'Gunakan Pratinjau Otomatis untuk menarik rekap pasien, CITO, item test, nilai kritis, reject, dan rujukan dari transaksi shift terpilih.',
      'Pantau Matriks Kepatuhan 3 Shift & PMI/QC (14 hari terakhir) untuk memastikan tidak ada shift atau log suhu yang terlewat.',
      'Catat hasil PMI/QC 4 alat utama, suhu ruang, suhu kulkas reagen (standar 2–8°C), dan kejadian tertusuk jarum (NSI).',
      'Untuk input kepatuhan SKP 1, 3, 5, dan 6, gunakan tab Audit SKP Petugas melalui tombol pintasan di form PMI/QC.',
    ],
    tip: 'Peringatan dini otomatis muncul bila suhu kulkas reagen berada di luar rentang 2–8°C.',
  },
  nuha: {
    title: 'Panduan Import NUHA File 1 & File 3',
    steps: [
      'Unggah berkas Excel/CSV ekspor dari SIMRS NUHA sesuai jenisnya (File 1 Master atau File 3 Rikjang).',
      'Periksa pratinjau pemetaan kolom sebelum menyimpan ke arsip terpisah.',
      'Gunakan sumber data Arsip NUHA Rikjang di Dashboard untuk membandingkan omzet dan volume pemeriksaan.',
      'Catatan impor disimpan terpisah agar tidak menggandakan input harian analis.',
    ],
    tip: 'Seluruh batch impor dicatat riwayatnya sehingga mudah diaudit atau di-rollback jika salah unggah.',
  },
  report: {
    title: 'Panduan Laporan Eksekutif PDF A4 & PPTX 12 Slide',
    steps: [
      'Pastikan periode dan sumber data di Dashboard sudah sesuai dengan laporan yang akan dicetak.',
      'Lengkapi Kota/Tanggal, Pembuat, Ka. Instalasi, serta Pejabat Mengetahui (opsional kolom tanda tangan ke-3).',
      'Perbarui narasi siklus PDSA (Plan, Do, Study, Act) sesuai evaluasi bulan berjalan.',
      'Klik Unduh PDF A4 atau Unduh PPTX 12 Slide — rincian TAT 8 Kategori dan tanda tangan otomatis ikut tercetak.',
    ],
    tip: 'Gunakan tombol Simpan Draft terlebih dahulu bila ingin menyimpan perubahan penanda tangan tanpa mengunduh berkas.',
  },
  master: {
    title: 'Panduan Master 253 Pemeriksaan Perda Kab. Karawang No. 6/2025',
    steps: [
      'Saring katalog berdasarkan 17 Sub-Kelompok Perda atau cari kode/nama pemeriksaan.',
      'Admin/Ka. Instalasi/Kepala Unit Lab dapat menambah pemeriksaan baru lengkap dengan tarif dan standar TAT.',
      'Gunakan tombol Sinkron Master Perda 6/2025 untuk memulihkan atau memperbarui katalog ke 253 item resmi.',
      'Kelola daftar DPJP Lab, ATLM, Instalasi Asal, Asuransi, Nilai Kritis, dan Target Mutu pada tab Referensi.',
    ],
    tip: 'Sinkronisasi Master Perda tidak menghapus transaksi pasien, log TBAK, rujukan, maupun audit SKP yang sudah tercatat.',
  },
};

export function LabView({
  user,
  refreshTick,
  onOpenTvDisplay,
  onToast,
  externalActiveSubTab,
  externalOpenSubTabs,
  onExternalSubTabChange,
}: LabViewProps) {
  const today = getLabWibToday();
  const [yNow, mNow] = today.split('-').map(Number);

  const [localTab, setLocalTab] = useState<LabTabId>('dashboard');
  const isSubTabControlled =
    externalOpenSubTabs !== undefined && onExternalSubTabChange !== undefined;
  const tab = (isSubTabControlled ? (externalActiveSubTab ?? null) : localTab) as LabTabId | null;
  const openTabs = isSubTabControlled ? externalOpenSubTabs : [localTab];
  const setTab = (next: LabTabId) => {
    if (isSubTabControlled) onExternalSubTabChange(next);
    else setLocalTab(next);
  };
  const [showPanduan, setShowPanduan] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState<LabBootstrapResponse | null>(null);

  const [sumberData, setSumberData] = useState<LabDataSourceMode>('UTILITAS');
  const [periodMode, setPeriodMode] = useState<LabPeriodMode>('BULANAN');
  const [filterYear, setFilterYear] = useState(yNow || 2026);
  const [filterMonth, setFilterMonth] = useState(mNow || 12);
  const [filterQuarter, setFilterQuarter] = useState(getLabQuarter(mNow || 12));

  const canWrite = canWriteLabOperations(user);
  const canDelete = canManageLabMaster(user);
  const canMaster = canManageLabMaster(user);

  const loadData = useCallback(async () => {
    try {
      setError('');
      const res = await apiFetch<LabBootstrapResponse>('/api/lab/bootstrap');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat modul Laboratorium.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData, refreshTick]);

  const stats = useMemo(() => {
    if (!data) return null;
    return computeLabDashboardStats(
      data,
      data.nuha,
      sumberData,
      periodMode,
      filterYear,
      filterMonth,
      filterQuarter
    );
  }, [data, sumberData, periodMode, filterYear, filterMonth, filterQuarter]);

  if (loading && !data) {
    return (
      <div className="rounded-2xl border border-emerald-900/10 bg-white p-12 text-center text-sm text-slate-500 dark:border-white/10 dark:bg-[#0D1A15]">
        Memuat SIM-Laboratorium RSUD Rengasdengklok...
      </div>
    );
  }

  if (error || !data || !stats) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-200">
        {error || 'Data Laboratorium belum tersedia.'}
      </div>
    );
  }

  const activePanduan = tab ? PANDUAN_PER_TAB[tab] : null;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#064E3B] px-5 py-4 text-white">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
            <FlaskConical className="h-6 w-6 text-emerald-200" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight">SIM-Laboratorium Patologi Klinik</h2>
            <p className="text-xs text-emerald-100/90">
              RSUD Rengasdengklok · {data.masterTests.length} Pemeriksaan (Perda Kab. Karawang No. 6/2025) · TAT 8 Kategori · TDD
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPanduan((v) => !v)}
            className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            <BookOpen className="h-3.5 w-3.5 text-emerald-200" />
            Panduan
            {showPanduan ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onOpenTvDisplay}
            className="whitespace-nowrap shrink-0 inline-flex items-center gap-2 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/25"
          >
            <MonitorPlay className="h-4 w-4 text-emerald-200" />
            Layar TV Antrean Lab (Zero-PII)
          </button>
        </div>
      </div>

      {/* Collapsible Contextual Panduan Pengisian */}
      {showPanduan && activePanduan && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs dark:border-emerald-800/50 dark:bg-emerald-950/30">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-bold text-[#064E3B] dark:text-emerald-200">{activePanduan.title}</h3>
            <button
              type="button"
              onClick={() => setShowPanduan(false)}
              className="whitespace-nowrap shrink-0 text-[11px] font-semibold text-emerald-700 hover:underline dark:text-emerald-300"
            >
              Tutup
            </button>
          </div>
          <ol className="mt-2 grid grid-cols-1 gap-1.5 list-decimal list-inside text-slate-700 md:grid-cols-2 dark:text-slate-200">
            {activePanduan.steps.map((s) => (
              <li key={s} className="leading-relaxed">{s}</li>
            ))}
          </ol>
          <p className="mt-2 border-t border-emerald-200/70 pt-2 text-[11px] text-emerald-900 dark:border-emerald-800/40 dark:text-emerald-200">
            <strong>Tips:</strong> {activePanduan.tip}
          </p>
        </div>
      )}

      {/* Horizontal Sub-Menu Tabs (hidden when controlled by sidebar + OpenSubTabsBar) */}
      {!isSubTabControlled && (
        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-emerald-900/10 bg-white p-2 dark:border-white/10 dark:bg-[#0D1A15]">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#064E3B] text-white'
                    : 'text-slate-600 hover:bg-emerald-50 hover:text-[#064E3B] dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-emerald-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      )}

      {isSubTabControlled && openTabs.length === 0 && (
        <EmptySubTabsState
          moduleName="Instalasi Laboratorium"
          tabs={MODULE_SUB_TABS.laboratorium}
          onOpen={(k) => setTab(k as LabTabId)}
        />
      )}

      {/* Active Sub-Menu Panels (Keep-Alive) */}
      <SubTabKeepAlive tabKey="dashboard" activeKey={tab} openKeys={openTabs}>
        <LabDashboardPanel
          stats={stats}
          sumberData={sumberData}
          onSumberChange={setSumberData}
          periodMode={periodMode}
          onPeriodModeChange={setPeriodMode}
          filterYear={filterYear}
          onYearChange={setFilterYear}
          filterMonth={filterMonth}
          onMonthChange={setFilterMonth}
          filterQuarter={filterQuarter}
          onQuarterChange={setFilterQuarter}
          nuhaRowCount={data.nuha.rikjangRows.length}
        />
      </SubTabKeepAlive>

      <SubTabKeepAlive tabKey="input" activeKey={tab} openKeys={openTabs}>
        <LabInputQueuePanel
          state={data}
          canWrite={canWrite}
          canDelete={canDelete}
          onRefresh={loadData}
          onToast={onToast}
        />
      </SubTabKeepAlive>

      <SubTabKeepAlive tabKey="tbak" activeKey={tab} openKeys={openTabs}>
        <LabHistoryPanel
          mode="tbak"
          state={data}
          filterYear={filterYear}
          filterMonth={filterMonth}
          canWrite={canWrite}
          canDelete={canDelete}
          onRefresh={loadData}
          onToast={onToast}
        />
      </SubTabKeepAlive>

      <SubTabKeepAlive tabKey="rujukan" activeKey={tab} openKeys={openTabs}>
        <LabRujukanKeluarPanel
          state={data}
          filterYear={filterYear}
          filterMonth={filterMonth}
          canWrite={canWrite}
          canDelete={canDelete}
          onRefresh={loadData}
          onToast={onToast}
        />
      </SubTabKeepAlive>

      <SubTabKeepAlive tabKey="audit-skp" activeKey={tab} openKeys={openTabs}>
        <LabAuditSkpPanel
          state={data}
          filterYear={filterYear}
          filterMonth={filterMonth}
          canWrite={canWrite}
          canDelete={canDelete}
          onRefresh={loadData}
          onToast={onToast}
        />
      </SubTabKeepAlive>

      <SubTabKeepAlive tabKey="rekap" activeKey={tab} openKeys={openTabs}>
        <LabHistoryPanel
          mode="rekap"
          state={data}
          filterYear={filterYear}
          filterMonth={filterMonth}
          canWrite={canWrite}
          canDelete={canDelete}
          onRefresh={loadData}
          onToast={onToast}
        />
      </SubTabKeepAlive>

      <SubTabKeepAlive tabKey="shift" activeKey={tab} openKeys={openTabs}>
        <LabShiftQcPanel
          state={data}
          canWrite={canWrite}
          onRefresh={loadData}
          onToast={onToast}
          onOpenAuditSkp={() => setTab('audit-skp')}
        />
      </SubTabKeepAlive>

      <SubTabKeepAlive tabKey="nuha" activeKey={tab} openKeys={openTabs}>
        <LabNuhaImportPanel
          state={data}
          nuha={data.nuha}
          filterYear={filterYear}
          filterMonth={filterMonth}
          canWrite={canWrite}
          onRefresh={loadData}
          onToast={onToast}
        />
      </SubTabKeepAlive>

      <SubTabKeepAlive tabKey="report" activeKey={tab} openKeys={openTabs}>
        <LabReportMasterPanel
          mode="report"
          state={data}
          stats={stats}
          canManageMaster={canMaster}
          onRefresh={loadData}
          onToast={onToast}
        />
      </SubTabKeepAlive>

      <SubTabKeepAlive tabKey="master" activeKey={tab} openKeys={openTabs}>
        <LabReportMasterPanel
          mode="master"
          state={data}
          stats={stats}
          canManageMaster={canMaster}
          onRefresh={loadData}
          onToast={onToast}
        />
      </SubTabKeepAlive>
    </div>
  );
}
