export type TabbedModuleKey =
  | 'rajal'
  | 'igd'
  | 'ponek'
  | 'ranap'
  | 'ipi'
  | 'bdrs'
  | 'radiologi'
  | 'ibs'
  | 'laboratorium'
  | 'rm'
  | 'pmkp'
  | 'master';

export interface SubTabDefinition {
  key: string;
  label: string;
  shortLabel?: string;
}

export const MODULE_SUB_TABS: Record<TabbedModuleKey, SubTabDefinition[]> = {
  rajal: [
    { key: 'dashboard', label: 'Dashboard' },
    { key: 'pelayanan', label: 'Pelayanan & Jam Buka', shortLabel: 'Pelayanan' },
    { key: 'riwayat', label: 'Riwayat Pasien' },
    { key: 'identifikasi', label: 'Survey INM Identifikasi', shortLabel: 'Survey INM' },
    { key: 'kepatuhan', label: 'Kepatuhan & 6 SKP', shortLabel: 'Kepatuhan' },
    { key: 'laporan', label: 'Laporan PDF / PPTX', shortLabel: 'Laporan' },
    { key: 'master', label: 'Master Data' },
  ],
  igd: [
    { key: 'board', label: 'Track Board' },
    { key: 'beds', label: 'Peta Bed' },
    { key: 'boarding', label: 'Boarding & Penunjang', shortLabel: 'Boarding' },
    { key: 'analytics', label: 'Analitik Mutu', shortLabel: 'Analitik' },
    { key: 'masters', label: 'Master Bed & Nakes', shortLabel: 'Master' },
  ],
  ponek: [
    { key: 'dashboard', label: 'Dashboard & 8 Mutu', shortLabel: 'Dashboard' },
    { key: 'board', label: 'Papan Bed (Dual-Board)', shortLabel: 'Papan Bed' },
    { key: 'asuhan', label: 'Asuhan Kebidanan', shortLabel: 'Asuhan' },
    { key: 'history', label: 'Riwayat & 7 Rekap', shortLabel: 'Riwayat' },
    { key: 'compliance', label: 'Shift, Kit, 6 SKP & SDM', shortLabel: 'Shift & SKP' },
    { key: 'report', label: 'Laporan PDF & PPTX', shortLabel: 'Laporan' },
  ],
  ranap: [
    { key: 'board', label: 'Bed Board' },
    { key: 'pasien', label: 'Data Pasien' },
    { key: 'fatmawati', label: 'Asuhan & Kinerja Fatmawati', shortLabel: 'Fatmawati' },
    { key: 'sensus', label: 'Sensus Shift' },
    { key: 'analitik', label: 'Analitik & 16 Grafik', shortLabel: 'Analitik' },
    { key: 'laporan', label: 'Laporan PDF & PPTX', shortLabel: 'Laporan' },
    { key: 'master', label: 'Target & Master', shortLabel: 'Master' },
  ],
  ipi: [
    { key: 'board', label: 'Bed & Alat Board', shortLabel: 'Bed Board' },
    { key: 'patients', label: 'Pasien & Mutasi', shortLabel: 'Pasien' },
    { key: 'dashboard', label: 'Dashboard & 10 IMU', shortLabel: 'Dashboard' },
    { key: 'rekap', label: 'Rekap 12 Bulan (15 Tab)', shortLabel: 'Rekap 12 Bln' },
    { key: 'sensus', label: 'Sensus & 6 SKP', shortLabel: 'Sensus & SKP' },
    { key: 'sdm', label: 'SDM & Kendala' },
    { key: 'laporan', label: 'Laporan A4 & PPTX', shortLabel: 'Laporan' },
    { key: 'master', label: 'Master & HCU', shortLabel: 'Master' },
  ],
  bdrs: [
    { key: 'permintaan', label: 'Permintaan & Crossmatch', shortLabel: 'Permintaan' },
    { key: 'stok', label: 'Stok Kantong (FEFO)', shortLabel: 'Stok Darah' },
    { key: 'restok', label: 'Restok UTD PMI', shortLabel: 'Restok PMI' },
    { key: 'rekap', label: 'Rekap & Keuangan', shortLabel: 'Rekap' },
    { key: 'pengaturan', label: 'Pengaturan & Master', shortLabel: 'Master' },
  ],
  radiologi: [
    { key: 'dashboard', label: 'Dashboard' },
    { key: 'transaksi', label: 'Data & Log' },
    { key: 'laporan', label: 'Laporan PDF/PPT', shortLabel: 'Laporan' },
    { key: 'master', label: 'Master Data' },
  ],
  ibs: [
    { key: 'dashboard', label: 'Dashboard & 10 Mutu', shortLabel: 'Dashboard' },
    { key: 'live_ok', label: 'Live OK & Jadwal', shortLabel: 'Live OK' },
    { key: 'history', label: 'History & 7 Rekap', shortLabel: 'History' },
    { key: 'compliance', label: 'Shift, OK & SDM', shortLabel: 'Shift & SDM' },
    { key: 'reports', label: 'Laporan PDF & PPTX', shortLabel: 'Laporan' },
    { key: 'master', label: 'Master Data IBS', shortLabel: 'Master' },
  ],
  laboratorium: [
    { key: 'dashboard', label: 'Dashboard 6 Mutu', shortLabel: 'Dashboard' },
    { key: 'input', label: 'Input & Antrean' },
    { key: 'tbak', label: 'Nilai Kritis TBAK', shortLabel: 'TBAK' },
    { key: 'rujukan', label: 'Rujukan Keluar' },
    { key: 'audit-skp', label: 'Audit SKP Petugas', shortLabel: 'Audit SKP' },
    { key: 'rekap', label: 'History & 5 Rekap', shortLabel: 'History' },
    { key: 'shift', label: 'Shift, PMI/QC & SDM', shortLabel: 'Shift & QC' },
    { key: 'nuha', label: 'Import NUHA F1/F3', shortLabel: 'Import NUHA' },
    { key: 'report', label: 'Laporan PDF/PPTX', shortLabel: 'Laporan' },
    { key: 'master', label: 'Master 253 Perda', shortLabel: 'Master' },
  ],
  rm: [
    { key: 'dashboard', label: 'Ringkasan Dashboard', shortLabel: 'Dashboard' },
    { key: 'monitoring', label: 'Tabel Monitoring', shortLabel: 'Monitoring' },
    { key: 'konsul', label: 'Konsul 2 DPJP' },
    { key: 'pending', label: 'Pending T1 & T2' },
    { key: 'import', label: 'Import Cerdas' },
    { key: 'locks', label: 'Kunci Periode' },
  ],
  pmkp: [
    { key: 'INM', label: 'INM Kemenkes' },
    { key: 'IMP_RS', label: 'IMP-RS & SKP' },
    { key: 'IMU', label: 'IMU (20 Unit)' },
    { key: 'IKP', label: 'Laporan IKP (5×5)', shortLabel: 'Laporan IKP' },
    { key: 'AHRQ', label: 'Survei Budaya AHRQ', shortLabel: 'Budaya AHRQ' },
  ],
  master: [
    { key: 'doctor', label: 'Dokter DPJP' },
    { key: 'staff', label: 'Petugas Unit' },
    { key: 'exam', label: 'Tindakan' },
    { key: 'modality', label: 'Modalitas' },
    { key: 'icd', label: 'Kamus ICD' },
    { key: 'targets', label: 'Target SLA' },
  ],
};

export const TABBED_MODULE_KEYS: TabbedModuleKey[] = Object.keys(
  MODULE_SUB_TABS
) as TabbedModuleKey[];

export function isTabbedModule(key: string): key is TabbedModuleKey {
  return key in MODULE_SUB_TABS;
}

export function getDefaultSubTab(moduleKey: TabbedModuleKey, allowedKeys?: string[]): string | null {
  const defs = MODULE_SUB_TABS[moduleKey] || [];
  if (allowedKeys) {
    const first = defs.find((d) => allowedKeys.includes(d.key));
    return first ? first.key : null;
  }
  return defs[0]?.key ?? null;
}

export function getSubTabLabel(moduleKey: TabbedModuleKey, subTabKey: string): string {
  const found = MODULE_SUB_TABS[moduleKey]?.find((d) => d.key === subTabKey);
  return found ? found.label : subTabKey;
}
