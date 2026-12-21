import type {
  IpiAnalyticsResult,
  IpiAnnualImuMonthPoint,
  IpiAnnualImuReport,
  IpiAnnualSeriesMatrix,
  IpiBed,
  IpiEpisode,
  IpiImuItem,
  IpiImuStatus,
  IpiLifeSupportSummary,
  IpiLogRecord,
  IpiPeriodType,
  IpiPublicTvPayload,
  IpiReadmissionCheck,
  IpiReadmissionDetailItem,
  IpiRefItem,
  IpiScopeCode,
  IpiShiftCensus,
  IpiSkpLog,
  IpiSkpSummaryItem,
  IpiUnitCode,
  IpiUnitMetrics,
  UserProfile,
} from './types';

export const IPI_UNIT_ORDER: IpiUnitCode[] = ['ICU', 'PICU', 'NICU', 'PERINA', 'HCU'];

export const IPI_UNIT_LABELS: Record<IpiUnitCode, string> = {
  ICU: 'Intensive Care Unit (ICU)',
  PICU: 'Pediatric Intensive Care Unit (PICU)',
  NICU: 'Neonatal Intensive Care Unit (NICU)',
  PERINA: 'Perinatologi (PERINA)',
  HCU: 'High Care Unit (HCU)',
};

export const IPI_UNIT_SHORT_LABELS: Record<IpiUnitCode, string> = {
  ICU: 'ICU Lt. 3',
  PICU: 'PICU Lt. 5',
  NICU: 'NICU Lt. 3',
  PERINA: 'Perina Lt. 3',
  HCU: 'HCU Lt. 4',
};

export const IPI_ALAT_BANTU_OPTIONS = [
  'Tanpa Alat',
  'O2 Kanul/NRM',
  'HFNC',
  'CPAP',
  'Ventilator Mekanik',
] as const;

export const IPI_BBL_KEYS = [
  'BBL Normal (2500 gr s/d 4000 gr)',
  'BBLR (< 2500 gr)',
  'BBLSR (1000 gr - 1500 gr)',
  'Makrosomia (>4000gr)',
] as const;

export const IPI_APGAR_KEYS = [
  'Normal (7 - 10)',
  'Asfiksia Sedang (4 - 6)',
  'Asfiksia Berat (0 - 3)',
] as const;

export const IPI_RISIKO_JATUH_OPTIONS = ['Rendah', 'Sedang', 'Tinggi'] as const;
export const IPI_UPAYA_CEGAH_JATUH_OPTIONS = ['Patuh', 'Tidak Patuh', 'N/A'] as const;
export const IPI_IDENTIFIKASI_OPTIONS = ['Patuh', 'Tidak Patuh'] as const;
export const IPI_JENIS_INSIDEN_OPTIONS = [
  'Tidak Cedera',
  'Kondisi Potensial Cedera',
  'Kejadian Nyaris Cedera',
  'Kejadian Tidak Cedera',
  'Kejadian Tidak Diharapkan',
  'Sentinel',
] as const;
export const IPI_SASARAN_KESELAMATAN_OPTIONS = [
  'Tidak Ada',
  'Identitas Pasien',
  'Komunikasi Efektif',
  'Keamanan Obat',
  'Tepat Operasi',
  'Risiko Infeksi',
  'Pasien Jatuh',
] as const;
export const IPI_STATUS_INFEKSIUS_OPTIONS = ['Non Infeksius', 'Infeksius'] as const;
export const IPI_SURVEILANS_PPI_OPTIONS = [
  'Tidak Ada',
  'Phlebitis',
  'Infeksi Saluran Darah',
  'Infeksi Saluran Kemih',
  'Infeksi Daerah Operasi',
  'Hospital Acquired Pneumonia',
  'Ventilator Acquired Pneumonia',
] as const;

export const IPI_DEFAULT_BEDS: IpiBed[] = [
  // ICU Lantai 3 (7 Reguler + 2 Isolasi Tekanan Negatif = 9 Bed)
  { idBed: 'BED-ICU-01', kodeUnit: 'ICU', namaUnit: IPI_UNIT_LABELS.ICU, lantai: 'Lantai 3', tipeBed: 'Reguler', noBed: 'ICU-01', isActive: true, statusBed: 'READY', activeEpisodeId: '', catatanBed: '' },
  { idBed: 'BED-ICU-02', kodeUnit: 'ICU', namaUnit: IPI_UNIT_LABELS.ICU, lantai: 'Lantai 3', tipeBed: 'Reguler', noBed: 'ICU-02', isActive: true, statusBed: 'READY', activeEpisodeId: '', catatanBed: '' },
  { idBed: 'BED-ICU-03', kodeUnit: 'ICU', namaUnit: IPI_UNIT_LABELS.ICU, lantai: 'Lantai 3', tipeBed: 'Reguler', noBed: 'ICU-03', isActive: true, statusBed: 'READY', activeEpisodeId: '', catatanBed: '' },
  { idBed: 'BED-ICU-04', kodeUnit: 'ICU', namaUnit: IPI_UNIT_LABELS.ICU, lantai: 'Lantai 3', tipeBed: 'Reguler', noBed: 'ICU-04', isActive: true, statusBed: 'READY', activeEpisodeId: '', catatanBed: '' },
  { idBed: 'BED-ICU-05', kodeUnit: 'ICU', namaUnit: IPI_UNIT_LABELS.ICU, lantai: 'Lantai 3', tipeBed: 'Reguler', noBed: 'ICU-05', isActive: true, statusBed: 'READY', activeEpisodeId: '', catatanBed: '' },
  { idBed: 'BED-ICU-06', kodeUnit: 'ICU', namaUnit: IPI_UNIT_LABELS.ICU, lantai: 'Lantai 3', tipeBed: 'Reguler', noBed: 'ICU-06', isActive: true, statusBed: 'READY', activeEpisodeId: '', catatanBed: '' },
  { idBed: 'BED-ICU-07', kodeUnit: 'ICU', namaUnit: IPI_UNIT_LABELS.ICU, lantai: 'Lantai 3', tipeBed: 'Reguler', noBed: 'ICU-07', isActive: true, statusBed: 'READY', activeEpisodeId: '', catatanBed: '' },
  { idBed: 'BED-ISO-ICU-01', kodeUnit: 'ICU', namaUnit: IPI_UNIT_LABELS.ICU, lantai: 'Lantai 3', tipeBed: 'Isolasi', noBed: 'ISO-ICU-01', isActive: true, statusBed: 'READY', activeEpisodeId: '', catatanBed: 'Tekanan Negatif' },
  { idBed: 'BED-ISO-ICU-02', kodeUnit: 'ICU', namaUnit: IPI_UNIT_LABELS.ICU, lantai: 'Lantai 3', tipeBed: 'Isolasi', noBed: 'ISO-ICU-02', isActive: true, statusBed: 'READY', activeEpisodeId: '', catatanBed: 'Tekanan Negatif' },
  // PICU Lantai 5 (2 Bed)
  { idBed: 'BED-PICU-01', kodeUnit: 'PICU', namaUnit: IPI_UNIT_LABELS.PICU, lantai: 'Lantai 5', tipeBed: 'Reguler', noBed: 'PICU-01', isActive: true, statusBed: 'READY', activeEpisodeId: '', catatanBed: '' },
  { idBed: 'BED-PICU-02', kodeUnit: 'PICU', namaUnit: IPI_UNIT_LABELS.PICU, lantai: 'Lantai 5', tipeBed: 'Reguler', noBed: 'PICU-02', isActive: true, statusBed: 'READY', activeEpisodeId: '', catatanBed: '' },
  // NICU Lantai 3 (2 Bed)
  { idBed: 'BED-NICU-01', kodeUnit: 'NICU', namaUnit: IPI_UNIT_LABELS.NICU, lantai: 'Lantai 3', tipeBed: 'Inkubator', noBed: 'NICU-01', isActive: true, statusBed: 'READY', activeEpisodeId: '', catatanBed: 'Ventilator Neonatal' },
  { idBed: 'BED-NICU-02', kodeUnit: 'NICU', namaUnit: IPI_UNIT_LABELS.NICU, lantai: 'Lantai 3', tipeBed: 'Inkubator', noBed: 'NICU-02', isActive: true, statusBed: 'READY', activeEpisodeId: '', catatanBed: 'Ventilator Neonatal' },
  // Perinatologi Lantai 3 (6 Bed)
  { idBed: 'BED-PERINA-01', kodeUnit: 'PERINA', namaUnit: IPI_UNIT_LABELS.PERINA, lantai: 'Lantai 3', tipeBed: 'Box Bayi', noBed: 'PERINA-01', isActive: true, statusBed: 'READY', activeEpisodeId: '', catatanBed: '' },
  { idBed: 'BED-PERINA-02', kodeUnit: 'PERINA', namaUnit: IPI_UNIT_LABELS.PERINA, lantai: 'Lantai 3', tipeBed: 'Box Bayi', noBed: 'PERINA-02', isActive: true, statusBed: 'READY', activeEpisodeId: '', catatanBed: '' },
  { idBed: 'BED-PERINA-03', kodeUnit: 'PERINA', namaUnit: IPI_UNIT_LABELS.PERINA, lantai: 'Lantai 3', tipeBed: 'Box Bayi', noBed: 'PERINA-03', isActive: true, statusBed: 'READY', activeEpisodeId: '', catatanBed: '' },
  { idBed: 'BED-PERINA-04', kodeUnit: 'PERINA', namaUnit: IPI_UNIT_LABELS.PERINA, lantai: 'Lantai 3', tipeBed: 'Box Bayi', noBed: 'PERINA-04', isActive: true, statusBed: 'READY', activeEpisodeId: '', catatanBed: '' },
  { idBed: 'BED-PERINA-05', kodeUnit: 'PERINA', namaUnit: IPI_UNIT_LABELS.PERINA, lantai: 'Lantai 3', tipeBed: 'Box Bayi', noBed: 'PERINA-05', isActive: true, statusBed: 'READY', activeEpisodeId: '', catatanBed: '' },
  { idBed: 'BED-PERINA-06', kodeUnit: 'PERINA', namaUnit: IPI_UNIT_LABELS.PERINA, lantai: 'Lantai 3', tipeBed: 'Box Bayi', noBed: 'PERINA-06', isActive: true, statusBed: 'READY', activeEpisodeId: '', catatanBed: '' },
  // HCU Lantai 4 (5 Bed Ekspansi Opsional — Default Non-Aktif)
  { idBed: 'BED-HCU-01', kodeUnit: 'HCU', namaUnit: IPI_UNIT_LABELS.HCU, lantai: 'Lantai 4', tipeBed: 'Reguler', noBed: 'HCU-01', isActive: false, statusBed: 'READY', activeEpisodeId: '', catatanBed: 'Ekspansi Opsional' },
  { idBed: 'BED-HCU-02', kodeUnit: 'HCU', namaUnit: IPI_UNIT_LABELS.HCU, lantai: 'Lantai 4', tipeBed: 'Reguler', noBed: 'HCU-02', isActive: false, statusBed: 'READY', activeEpisodeId: '', catatanBed: 'Ekspansi Opsional' },
  { idBed: 'BED-HCU-03', kodeUnit: 'HCU', namaUnit: IPI_UNIT_LABELS.HCU, lantai: 'Lantai 4', tipeBed: 'Reguler', noBed: 'HCU-03', isActive: false, statusBed: 'READY', activeEpisodeId: '', catatanBed: 'Ekspansi Opsional' },
  { idBed: 'BED-HCU-04', kodeUnit: 'HCU', namaUnit: IPI_UNIT_LABELS.HCU, lantai: 'Lantai 4', tipeBed: 'Reguler', noBed: 'HCU-04', isActive: false, statusBed: 'READY', activeEpisodeId: '', catatanBed: 'Ekspansi Opsional' },
  { idBed: 'BED-HCU-05', kodeUnit: 'HCU', namaUnit: IPI_UNIT_LABELS.HCU, lantai: 'Lantai 4', tipeBed: 'Reguler', noBed: 'HCU-05', isActive: false, statusBed: 'READY', activeEpisodeId: '', catatanBed: 'Ekspansi Opsional' },
];

export const IPI_DEFAULT_REFERENCES: IpiRefItem[] = [
  // DPJP (diselaraskan dengan Master Dokter Terpusat RSUD Rengasdengklok)
  { id: 'REF-DPJP-01', kategori: 'DPJP', kode: 'DPJP-01', nilai: 'dr. Muhammad Husain, Sp.An', subInfo: 'Anestesi & Intensivis' },
  { id: 'REF-DPJP-02', kategori: 'DPJP', kode: 'DPJP-02', nilai: 'dr. Fuad Nashrullhaq Mulyana, Sp.An-TI', subInfo: 'Anestesi & Terapi Intensif' },
  { id: 'REF-DPJP-03', kategori: 'DPJP', kode: 'DPJP-03', nilai: 'dr. Erick Kristianto Adityatama, Sp.A', subInfo: 'Anak / PICU-NICU' },
  { id: 'REF-DPJP-04', kategori: 'DPJP', kode: 'DPJP-04', nilai: 'dr. Ryan Tresna Putra, Sp.PD', subInfo: 'Penyakit Dalam' },
  { id: 'REF-DPJP-05', kategori: 'DPJP', kode: 'DPJP-05', nilai: 'dr. Rury Maharani Adna, Sp.PD', subInfo: 'Penyakit Dalam' },
  { id: 'REF-DPJP-06', kategori: 'DPJP', kode: 'DPJP-06', nilai: 'dr. Ditto Ruldifar Pribadi, Sp.B', subInfo: 'Bedah' },
  { id: 'REF-DPJP-07', kategori: 'DPJP', kode: 'DPJP-07', nilai: 'dr. Yandi Jayaprana, Sp.OG', subInfo: 'Kebidanan & Kandungan' },
  { id: 'REF-DPJP-08', kategori: 'DPJP', kode: 'DPJP-08', nilai: 'dr. Jeffri Syahputra, Sp.OG', subInfo: 'Kebidanan & Kandungan' },
  { id: 'REF-DPJP-09', kategori: 'DPJP', kode: 'DPJP-09', nilai: 'dr. Pasca Alfajra, Sp.OG', subInfo: 'Kebidanan & Kandungan' },
  { id: 'REF-DPJP-10', kategori: 'DPJP', kode: 'DPJP-10', nilai: 'dr. Fitriani Tri Rahayu, Sp.N', subInfo: 'Saraf' },
  // Alat Kritis
  { id: 'REF-ALAT-01', kategori: 'ALAT_KRITIS', kode: 'VENTILATOR', nilai: '8', subInfo: 'Ventilator Mekanik' },
  { id: 'REF-ALAT-02', kategori: 'ALAT_KRITIS', kode: 'INCUBATOR', nilai: '7', subInfo: 'Baby Incubator' },
  { id: 'REF-ALAT-03', kategori: 'ALAT_KRITIS', kode: 'INFANT_WARMER', nilai: '2', subInfo: 'Infant Warmer' },
  { id: 'REF-ALAT-04', kategori: 'ALAT_KRITIS', kode: 'CPAP', nilai: '3', subInfo: 'CPAP Neonatal' },
  { id: 'REF-ALAT-05', kategori: 'ALAT_KRITIS', kode: 'MONITOR', nilai: '19', subInfo: 'Patient Monitor' },
  { id: 'REF-ALAT-06', kategori: 'ALAT_KRITIS', kode: 'SYRINGE_PUMP', nilai: '12', subInfo: 'Syringe Pump' },
  { id: 'REF-ALAT-07', kategori: 'ALAT_KRITIS', kode: 'INFUSION_PUMP', nilai: '8', subInfo: 'Infusion Pump' },
  // Jaminan
  { id: 'REF-JAM-01', kategori: 'JAMINAN', kode: 'JAM-01', nilai: 'BPJS Kesehatan', subInfo: 'JKN' },
  { id: 'REF-JAM-02', kategori: 'JAMINAN', kode: 'JAM-02', nilai: 'UHC / Karawang Sehat', subInfo: 'Pemda Karawang' },
  { id: 'REF-JAM-03', kategori: 'JAMINAN', kode: 'JAM-03', nilai: 'Umum', subInfo: 'Mandiri' },
  { id: 'REF-JAM-04', kategori: 'JAMINAN', kode: 'JAM-04', nilai: 'Jasa Raharja', subInfo: 'Kecelakaan' },
  { id: 'REF-JAM-05', kategori: 'JAMINAN', kode: 'JAM-05', nilai: 'Asuransi Swasta', subInfo: 'Komersial' },
  { id: 'REF-JAM-06', kategori: 'JAMINAN', kode: 'JAM-06', nilai: 'Perusahaan', subInfo: 'Korporasi' },
  { id: 'REF-JAM-07', kategori: 'JAMINAN', kode: 'JAM-07', nilai: 'Kemenkes RI', subInfo: 'Program Pemerintah' },
  // Asal Masuk
  { id: 'REF-ASAL-01', kategori: 'ASAL_MASUK', kode: 'ASAL-01', nilai: 'IGD', subInfo: 'Instalasi Gawat Darurat' },
  { id: 'REF-ASAL-02', kategori: 'ASAL_MASUK', kode: 'ASAL-02', nilai: 'PONEK / VK', subInfo: 'Kamar Bersalin & PONEK' },
  { id: 'REF-ASAL-03', kategori: 'ASAL_MASUK', kode: 'ASAL-03', nilai: 'IBS / Kamar Operasi', subInfo: 'Bedah Sentral' },
  { id: 'REF-ASAL-04', kategori: 'ASAL_MASUK', kode: 'ASAL-04', nilai: 'Rawat Inap (Step-Up)', subInfo: 'Perburukan dari Ranap' },
  { id: 'REF-ASAL-05', kategori: 'ASAL_MASUK', kode: 'ASAL-05', nilai: 'NICU (Step-Down)', subInfo: 'Turun Intensitas dari NICU' },
  { id: 'REF-ASAL-06', kategori: 'ASAL_MASUK', kode: 'ASAL-06', nilai: 'Perinatologi (Step-Up)', subInfo: 'Naik Intensitas ke NICU' },
  { id: 'REF-ASAL-07', kategori: 'ASAL_MASUK', kode: 'ASAL-07', nilai: 'Rujukan Faskes Lain', subInfo: 'SISRUTE / Rujukan RS' },
  // Cara Keluar
  { id: 'REF-KLR-01', kategori: 'CARA_KELUAR', kode: 'KLR-01', nilai: 'Pindah Ruang Rawat Inap', subInfo: 'Step-down Ranap' },
  { id: 'REF-KLR-02', kategori: 'CARA_KELUAR', kode: 'KLR-02', nilai: 'Pindah NICU / Perinatologi', subInfo: 'Mutasi Klaster Neonatal' },
  { id: 'REF-KLR-03', kategori: 'CARA_KELUAR', kode: 'KLR-03', nilai: 'Pulang Sembuh / Perbaikan', subInfo: 'Hidup' },
  { id: 'REF-KLR-04', kategori: 'CARA_KELUAR', kode: 'KLR-04', nilai: 'Pulang Paksa (APS)', subInfo: 'Atas Permintaan Sendiri' },
  { id: 'REF-KLR-05', kategori: 'CARA_KELUAR', kode: 'KLR-05', nilai: 'Dirujuk RS Lain', subInfo: 'Rujukan Lanjut' },
  { id: 'REF-KLR-06', kategori: 'CARA_KELUAR', kode: 'KLR-06', nilai: 'Meninggal < 48 Jam', subInfo: 'GDR' },
  { id: 'REF-KLR-07', kategori: 'CARA_KELUAR', kode: 'KLR-07', nilai: 'Meninggal >= 48 Jam', subInfo: 'NDR & GDR' },
  // 25 ICD-10 Kritis & Neonatal
  { id: 'REF-ICD-01', kategori: 'ICD10', kode: 'J96.0', nilai: 'Gagal Napas Akut (Acute Respiratory Failure)', subInfo: 'ICU/PICU' },
  { id: 'REF-ICD-02', kategori: 'ICD10', kode: 'R57.2', nilai: 'Syok Septik (Septic Shock)', subInfo: 'ICU/PICU' },
  { id: 'REF-ICD-03', kategori: 'ICD10', kode: 'I50.0', nilai: 'Gagal Jantung Kongestif (CHF)', subInfo: 'ICU' },
  { id: 'REF-ICD-04', kategori: 'ICD10', kode: 'I61.9', nilai: 'Stroke Hemoragik (Intracerebral Hemorrhage)', subInfo: 'ICU' },
  { id: 'REF-ICD-05', kategori: 'ICD10', kode: 'I63.9', nilai: 'Stroke Iskemik Akut', subInfo: 'ICU' },
  { id: 'REF-ICD-06', kategori: 'ICD10', kode: 'E10.1', nilai: 'Ketoasidosis Diabetikum (KAD)', subInfo: 'ICU/PICU' },
  { id: 'REF-ICD-07', kategori: 'ICD10', kode: 'G41.9', nilai: 'Status Epileptikus', subInfo: 'ICU/PICU' },
  { id: 'REF-ICD-08', kategori: 'ICD10', kode: 'A91', nilai: 'Dengue Shock Syndrome (DSS) / DHF Berat', subInfo: 'PICU/ICU' },
  { id: 'REF-ICD-09', kategori: 'ICD10', kode: 'J18.0', nilai: 'Bronkopneumonia Berat', subInfo: 'PICU/ICU' },
  { id: 'REF-ICD-10', kategori: 'ICD10', kode: 'R57.1', nilai: 'Syok Hipovolemik', subInfo: 'ICU/PICU' },
  { id: 'REF-ICD-11', kategori: 'ICD10', kode: 'I21.9', nilai: 'Infark Miokard Akut (STEMI/NSTEMI)', subInfo: 'ICU' },
  { id: 'REF-ICD-12', kategori: 'ICD10', kode: 'O15.0', nilai: 'Eklampsia / Preeklampsia Berat Pasca SC', subInfo: 'ICU' },
  { id: 'REF-ICD-13', kategori: 'ICD10', kode: 'N17.9', nilai: 'Acute Kidney Injury (AKI) Berat', subInfo: 'ICU' },
  { id: 'REF-ICD-14', kategori: 'ICD10', kode: 'S06.9', nilai: 'Cedera Kepala Berat (TBI)', subInfo: 'ICU/PICU' },
  { id: 'REF-ICD-15', kategori: 'ICD10', kode: 'K65.0', nilai: 'Peritonitis Generalisata Pasca Laparotomi', subInfo: 'ICU' },
  { id: 'REF-ICD-16', kategori: 'ICD10', kode: 'P07.1', nilai: 'Berat Badan Lahir Rendah (BBLR 1500-2500g)', subInfo: 'NICU/PERINA' },
  { id: 'REF-ICD-17', kategori: 'ICD10', kode: 'P07.0', nilai: 'Berat Badan Lahir Sangat Rendah (BBLSR <1500g)', subInfo: 'NICU' },
  { id: 'REF-ICD-18', kategori: 'ICD10', kode: 'P07.3', nilai: 'Bayi Prematur / Kurang Bulan', subInfo: 'NICU/PERINA' },
  { id: 'REF-ICD-19', kategori: 'ICD10', kode: 'P21.0', nilai: 'Asfiksia Neonatorum Berat', subInfo: 'NICU' },
  { id: 'REF-ICD-20', kategori: 'ICD10', kode: 'P21.1', nilai: 'Asfiksia Neonatorum Ringan-Sedang', subInfo: 'NICU/PERINA' },
  { id: 'REF-ICD-21', kategori: 'ICD10', kode: 'P22.0', nilai: 'Respiratory Distress Syndrome (RDS / HMD)', subInfo: 'NICU' },
  { id: 'REF-ICD-22', kategori: 'ICD10', kode: 'P22.1', nilai: 'Transient Tachypnea of the Newborn (TTN)', subInfo: 'PERINA/NICU' },
  { id: 'REF-ICD-23', kategori: 'ICD10', kode: 'P59.9', nilai: 'Ikterus Neonatorum / Hiperbilirubinemia', subInfo: 'PERINA' },
  { id: 'REF-ICD-24', kategori: 'ICD10', kode: 'P36.9', nilai: 'Sepsis Neonatorum', subInfo: 'NICU/PERINA' },
  { id: 'REF-ICD-25', kategori: 'ICD10', kode: 'P70.4', nilai: 'Hipoglikemia Neonatal', subInfo: 'PERINA' },
];

export const IPI_MENU_GUIDES: Record<string, { title: string; steps: string[] }> = {
  board: {
    title: 'Panduan Bed & Life-Support Board',
    steps: [
      'Pantau strip ketersediaan alat kritis (Ventilator 8, Baby Incubator 7, CPAP 3, Monitor 19) sebelum menerima rujukan IGD/PONEK.',
      'Klik kartu bed berstatus READY untuk membuka Formulir Admisi Adaptif sesuai unit ruang tersebut.',
      'Pada bed OCCUPIED, gunakan aksi cepat Edit Mutu, Mutasi 1-Klik (Step-Up/Step-Down), atau Discharge.',
      'Setelah pasien pulang/pindah, bed otomatis menjadi CLEANING — klik Tandai Ready setelah dekontaminasi selesai.',
    ],
  },
  patients: {
    title: 'Panduan Manajemen Pasien, Readmission & Mutasi 1-Klik',
    steps: [
      'Saat input No. RM pada ICU atau PICU, detektor otomatis mengecek riwayat keluar <72 jam (ICU) atau <48 jam (PICU).',
      'Gunakan tombol Mutasi 1-Klik untuk memindahkan pasien NICU <-> Perinatologi atau ICU <-> HCU secara terhubung tanpa input ulang.',
      'Saat Discharge pasien PICU pindah Ranap, wajib mengisi Kondisi Stabil/Belum Stabil; untuk kasus Asfiksia NICU wajib mengisi Outcome.',
    ],
  },
  dashboard: {
    title: 'Panduan Dashboard Barber-Johnson & 9 Indikator Mutu Unit (IMU)',
    steps: [
      'Pilih cakupan unit (Semua Intensif, ICU, PICU, NICU, Perinatologi, Klaster NICU+Perina, atau HCU) dan periode (Bulanan/Triwulanan/Tahunan).',
      'Indikator BOR ideal 60-85% dan TOI ideal 1-3 hari; VUR mengukur proporsi hari pemakaian Ventilator terhadap Hari Perawatan.',
      'Jika denominator suatu IMU bernilai 0 pada periode terpilih, sistem otomatis memberi status TDD (Tidak Dapat Dinilai).',
    ],
  },
  rekap: {
    title: 'Panduan Rekapitulasi 12 Bulan (15 Tab Jan-Des)',
    steps: [
      'Pilih tahun laporan dan salah satu dari 15 tab dimensi (termasuk Keselamatan, Neonatal, dan Readmisi ICU/PICU) untuk membandingkan tren Januari-Desember.',
      'Klik angka bulan pada Kartu Rekapan Readmisi 12 Bulan untuk memfilter tabel detail 11 kolom kasus readmisi secara instan.',
      'Gunakan tombol Export CSV atau Export Excel (.xlsx) 15 Tab + Detail Readmisi + 10 IMU untuk pelaporan Bidang Yanmed / Rekam Medis.',
    ],
  },
  sensus: {
    title: 'Panduan Sensus Shift (3x Shift), Rasio Perawat & 6 SKP',
    steps: [
      'Klik Tarik Data Otomatis untuk menghitung Pasien Awal, Masuk, Keluar, Sisa Akhir, dan Ventilator aktif dari Bed Board.',
      'Standar rasio perawat: 1:1 untuk pasien berventilator, 1:2 untuk ICU/PICU/NICU non-ventilator, dan 1:3 untuk Perinatologi/HCU.',
      'Klik sel merah pada Kalender Kepatuhan 31 Hari untuk langsung melompat dan melengkapi shift yang belum terkonfirmasi.',
      'Catat observasi harian 6 SKP (Numerator/Denominator) untuk menghitung capaian keselamatan pasien berstatus TERCAPAI/EVALUASI/TDD.',
    ],
  },
  sdm: {
    title: 'Panduan Log SDM Unit & Kendala Alkes/Sarpras',
    steps: [
      'Catat komposisi SDM per unit pada tab SDM Unit agar otomatis muncul pada dokumen laporan resmi bulanan/tahunan.',
      'Laporkan kendala ventilator, inkubator, monitor, atau sarpras lengkap dengan Rencana Tindak Lanjut (RTL) dan status penyelesaian.',
    ],
  },
  laporan: {
    title: 'Panduan Pratinjau Langsung Laporan PDF A4 & PPTX 10 Slide',
    steps: [
      'Atur Cakupan Unit, Periode, Pejabat Penandatangan (tersimpan otomatis di perangkat), dan sunting narasi RTL PDSA di panel kiri.',
      'Pratinjau dokumen PDF A4 atau 10-Slide PPTX diperbarui secara langsung di panel kanan sebelum Anda mengunduh berkas.',
    ],
  },
  master: {
    title: 'Panduan Master Data & Saklar Ekspansi 5 Bed HCU',
    steps: [
      'Aktifkan saklar 5 Bed HCU Lantai 4 kapan saja saat ekspansi layanan; HCU otomatis masuk Bed Board, Layar TV, dan pembagi BOR.',
      'Sistem melindungi data pasien: HCU tidak dapat dinonaktifkan apabila masih ada bed HCU berstatus OCCUPIED.',
      'Daftar DPJP tersinkron otomatis dari Master Data Dokter RSUD; kelola Bed, Alat Kritis, Jaminan, Asal Masuk, Cara Keluar, dan ICD-10 di sini.',
    ],
  },
};

export function canAccessIpiModule(user: UserProfile | null): boolean {
  if (!user) return false;
  if (user.role === 'SUPER_ADMIN' || user.role === 'MANAJEMEN') return true;
  return user.unitCode === 'ICU';
}

export function canManageIpiMaster(user: UserProfile | null): boolean {
  if (!user) return false;
  if (user.role === 'SUPER_ADMIN' || user.role === 'MANAJEMEN') return true;
  return user.role === 'KEPALA_UNIT' && user.unitCode === 'ICU';
}

export function calcIpiUsia(
  tglLahirStr: string,
  kodeUnit: IpiUnitCode,
  refDateStr?: string
): { usiaTeks: string; kategoriUsia: string } {
  if (!tglLahirStr) return { usiaTeks: '-', kategoriUsia: 'Tidak Diketahui' };
  const dob = new Date(`${tglLahirStr.slice(0, 10)}T00:00:00`);
  const ref = refDateStr ? new Date(`${refDateStr.slice(0, 10)}T00:00:00`) : new Date();
  if (isNaN(dob.getTime()) || isNaN(ref.getTime())) {
    return { usiaTeks: '-', kategoriUsia: 'Tidak Diketahui' };
  }
  const diffDays = Math.max(0, Math.floor((ref.getTime() - dob.getTime()) / 86400000));
  const years = Math.floor(diffDays / 365.25);
  const months = Math.floor((diffDays % 365.25) / 30.4375);

  let kategori = 'Dewasa (19-59 th)';
  if (diffDays <= 28) kategori = 'Neonatus (0-28 hr)';
  else if (years < 1) kategori = 'Bayi (<1 th)';
  else if (years <= 18) kategori = 'Anak/Remaja (1-18 th)';
  else if (years >= 60) kategori = 'Lansia (>=60 th)';

  let usiaTeks = '';
  if (kodeUnit === 'NICU' || kodeUnit === 'PERINA' || diffDays <= 60) {
    usiaTeks = `${diffDays} Hari`;
  } else if (years < 2) {
    usiaTeks = `${Math.floor(diffDays / 30.4375)} Bulan`;
  } else {
    usiaTeks = `${years} Th ${months} Bln`;
  }
  return { usiaTeks, kategoriUsia: kategori };
}

export function calcIpiKategoriBbl(gram: number | null | undefined): string {
  const g = Number(gram || 0);
  if (!g || isNaN(g) || g <= 0) return 'N/A';
  if (g > 4000) return 'Makrosomia (>4000gr)';
  if (g >= 2500) return 'BBL Normal (2500 gr s/d 4000 gr)';
  if (g >= 1500) return 'BBLR (< 2500 gr)';
  return 'BBLSR (1000 gr - 1500 gr)';
}

export function parseIpiApgarScores(
  input:
    | string
    | {
        apgarMenit1?: number | null;
        apgarMenit5?: number | null;
        apgar15?: string;
      }
    | null
    | undefined
): { m1: number | null; m5: number | null } {
  if (!input) return { m1: null, m5: null };
  const ep = typeof input === 'string' ? { apgar15: input } : input;
  let m1: number | null =
    ep.apgarMenit1 !== undefined && ep.apgarMenit1 !== null && !isNaN(Number(ep.apgarMenit1))
      ? Number(ep.apgarMenit1)
      : null;
  let m5: number | null =
    ep.apgarMenit5 !== undefined && ep.apgarMenit5 !== null && !isNaN(Number(ep.apgarMenit5))
      ? Number(ep.apgarMenit5)
      : null;

  if ((m1 === null || m5 === null) && ep.apgar15 && ep.apgar15 !== 'N/A') {
    const parts = String(ep.apgar15)
      .split(/[\/,-]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (m1 === null && parts[0] !== undefined && !isNaN(Number(parts[0]))) {
      m1 = Number(parts[0]);
    }
    if (m5 === null && parts[1] !== undefined && !isNaN(Number(parts[1]))) {
      m5 = Number(parts[1]);
    }
  }
  return { m1, m5 };
}

export function classifyIpiApgarBucket(score: number | null | undefined): string {
  if (score === null || score === undefined || isNaN(Number(score))) return '';
  const n = Number(score);
  if (n >= 7) return 'Normal (7 - 10)';
  if (n >= 4) return 'Asfiksia Sedang (4 - 6)';
  return 'Asfiksia Berat (0 - 3)';
}

export function normalizeIpiEpisode(ep: Partial<IpiEpisode> & Pick<IpiEpisode, 'idEpisode' | 'kodeUnit'>): IpiEpisode {
  const isNeo = ep.kodeUnit === 'NICU' || ep.kodeUnit === 'PERINA';
  const gram =
    isNeo && ep.beratLahirGram !== undefined && ep.beratLahirGram !== null && !isNaN(Number(ep.beratLahirGram))
      ? Number(ep.beratLahirGram)
      : null;
  const kategoriBbl = isNeo && gram ? calcIpiKategoriBbl(gram) : ep.kategoriBbl || 'N/A';
  const parsedApgar = parseIpiApgarScores(ep);
  const apgarMenit1 = isNeo ? parsedApgar.m1 : null;
  const apgarMenit5 = isNeo ? parsedApgar.m5 : null;
  const apgar15 =
    isNeo && (apgarMenit1 !== null || apgarMenit5 !== null)
      ? `${apgarMenit1 ?? '-'}/${apgarMenit5 ?? '-'}`
      : ep.apgar15 || 'N/A';
  const kriteriaAsfiksiaApgar =
    ep.kriteriaAsfiksiaApgar ||
    (isNeo && apgarMenit1 !== null ? (apgarMenit1 < 7 ? 'Iya' : 'Tidak') : 'N/A');
  const surveilansPpi =
    ep.surveilansPpi || (ep.kejadianVapHais ? 'Ventilator Acquired Pneumonia' : 'Tidak Ada');
  const kejadianVapHais = Boolean(ep.kejadianVapHais || surveilansPpi === 'Ventilator Acquired Pneumonia');

  return {
    ...(ep as IpiEpisode),
    beratLahirGram: gram,
    kategoriBbl,
    keteranganBbl: ep.keteranganBbl ?? (isNeo && gram ? kategoriBbl : ''),
    statusPenangananBblr: ep.statusPenangananBblr || 'N/A',
    kriteriaInklusiBblr:
      ep.kriteriaInklusiBblr ||
      (isNeo && gram && gram >= 1500 && gram <= 2500
        ? ep.eksklusiKongenitalFatal
          ? 'Eksklusi'
          : 'Inklusi'
        : 'N/A'),
    apgarMenit1,
    kriteriaAsfiksiaApgar,
    terpasangAlatNapasAsf:
      ep.terpasangAlatNapasAsf ||
      (isNeo && (ep.kasusAsfiksia === 'Ya' || kriteriaAsfiksiaApgar === 'Iya')
        ? ep.alatBantuNapas && ep.alatBantuNapas !== 'Tanpa Alat'
          ? 'Iya'
          : 'Tidak'
        : 'N/A'),
    apgarMenit5,
    kriteriaInklusiAsfiksia:
      ep.kriteriaInklusiAsfiksia ||
      (isNeo && (ep.kasusAsfiksia === 'Ya' || kriteriaAsfiksiaApgar === 'Iya') ? 'Inklusi' : 'N/A'),
    apgar15,
    risikoJatuh: ep.risikoJatuh || 'Sedang',
    upayaCegahJatuh: ep.upayaCegahJatuh || 'Patuh',
    identifikasiPasien: ep.identifikasiPasien || 'Patuh',
    jenisInsiden: ep.jenisInsiden || 'Tidak Cedera',
    sasaranKeselamatan: ep.sasaranKeselamatan || 'Tidak Ada',
    statusInfeksius: ep.statusInfeksius || 'Non Infeksius',
    surveilansPpi,
    kejadianVapHais,
    alasanMasukKembali: ep.alasanMasukKembali || '',
    dpjpSebelumnya: ep.dpjpSebelumnya || '',
  };
}

export function calcIpiDaysBetween(startStr: string, endStr?: string): number {
  if (!startStr) return 0;
  const d1 = new Date(`${startStr.slice(0, 10)}T00:00:00`);
  const today = new Date().toISOString().slice(0, 10);
  const d2 = new Date(`${(endStr || today).slice(0, 10)}T00:00:00`);
  if (isNaN(d1.getTime()) || isNaN(d2.getTime())) return 1;
  const diff = Math.round((d2.getTime() - d1.getTime()) / 86400000);
  return Math.max(1, diff === 0 ? 1 : diff);
}

export function calcIpiKebutuhanPerawat(kodeUnit: IpiUnitCode, jmlPasien: number, jmlVent: number): number {
  const p = Math.max(0, Number(jmlPasien || 0));
  const v = Math.min(p, Math.max(0, Number(jmlVent || 0)));
  if (p === 0) return 1;
  if (kodeUnit === 'ICU' || kodeUnit === 'PICU' || kodeUnit === 'NICU') {
    return v + Math.ceil((p - v) / 2);
  }
  return Math.ceil(p / 3);
}

export function toIpiQuarter(monthStr: string): 'Q1' | 'Q2' | 'Q3' | 'Q4' {
  const m = Number(monthStr);
  if (m <= 3) return 'Q1';
  if (m <= 6) return 'Q2';
  if (m <= 9) return 'Q3';
  return 'Q4';
}

export function getActiveIpiUnits(beds: IpiBed[]): IpiUnitCode[] {
  const activeSet = new Set<IpiUnitCode>();
  beds.forEach((b) => {
    if (b.isActive) activeSet.add(b.kodeUnit);
  });
  return IPI_UNIT_ORDER.filter((u) => activeSet.has(u));
}

export function detectIpiReadmission(
  episodes: IpiEpisode[],
  noRm: string,
  kodeUnit: IpiUnitCode,
  tglMasuk: string,
  jamMasuk: string
): IpiReadmissionCheck {
  const rmClean = String(noRm || '').trim().toUpperCase();
  const thresholdHours = kodeUnit === 'ICU' ? 72 : 48;
  if (!rmClean || (kodeUnit !== 'ICU' && kodeUnit !== 'PICU')) {
    return { isReadmission: false, thresholdHours, jamSelisih: null };
  }

  const masukMs = new Date(`${tglMasuk.slice(0, 10)}T${(jamMasuk || '00:00').slice(0, 5)}:00`).getTime();
  if (isNaN(masukMs)) return { isReadmission: false, thresholdHours, jamSelisih: null };

  let closest: IpiEpisode | null = null;
  let minDiffHours = Infinity;

  episodes.forEach((r) => {
    if (String(r.noRm || '').trim().toUpperCase() !== rmClean) return;
    if (r.kodeUnit !== kodeUnit) return;
    if (r.statusRawat === 'DIRAWAT' || r.statusRawat === 'RENCANA_PINDAH') return;
    if (String(r.caraKeluar || '').includes('Meninggal')) return;
    if (!r.tglKeluar) return;

    const keluarMs = new Date(`${r.tglKeluar.slice(0, 10)}T${(r.jamKeluar || '12:00').slice(0, 5)}:00`).getTime();
    if (isNaN(keluarMs) || keluarMs > masukMs) return;
    const diffHours = Math.round(((masukMs - keluarMs) / 3600000) * 10) / 10;
    if (diffHours >= 0 && diffHours <= thresholdHours && diffHours < minDiffHours) {
      minDiffHours = diffHours;
      closest = r;
    }
  });

  if (closest) {
    const found = closest as IpiEpisode;
    return {
      isReadmission: true,
      thresholdHours,
      jamSelisih: minDiffHours,
      idEpisodeSebelumnya: found.idEpisode,
      tglKeluarSebelumnya: found.tglKeluar,
      diagnosisSebelumnya: `${found.kodeIcd10 ? `${found.kodeIcd10} - ` : ''}${found.diagnosisKeluar || found.diagnosisMasuk || '-'}`,
      dpjpSebelumnya: found.dpjpUtama || '',
    };
  }
  return { isReadmission: false, thresholdHours, jamSelisih: null };
}

export function computeIpiLifeSupport(
  beds: IpiBed[],
  episodes: IpiEpisode[],
  references: IpiRefItem[]
): IpiLifeSupportSummary {
  const alatMap: Record<string, { total: number; nama: string }> = {
    VENTILATOR: { total: 8, nama: 'Ventilator Mekanik' },
    INCUBATOR: { total: 7, nama: 'Baby Incubator' },
    CPAP: { total: 3, nama: 'CPAP Neonatal' },
    MONITOR: { total: 19, nama: 'Patient Monitor' },
    INFANT_WARMER: { total: 2, nama: 'Infant Warmer' },
    SYRINGE_PUMP: { total: 12, nama: 'Syringe Pump' },
    INFUSION_PUMP: { total: 8, nama: 'Infusion Pump' },
  };
  references
    .filter((r) => r.kategori === 'ALAT_KRITIS')
    .forEach((r) => {
      alatMap[r.kode] = {
        total: Math.max(0, Number(r.nilai) || 0),
        nama: r.subInfo || r.kode,
      };
    });

  const activeEps = episodes.filter((e) => e.statusRawat === 'DIRAWAT' || e.statusRawat === 'RENCANA_PINDAH');
  let ventUsed = 0;
  let incUsed = 0;
  let cpapUsed = 0;
  let monUsed = 0;
  let warmerUsed = 0;
  let syringeUsed = 0;
  let infusionUsed = 0;

  activeEps.forEach((ep) => {
    if (ep.alatBantuNapas === 'Ventilator Mekanik') ventUsed++;
    if (ep.alatBantuNapas === 'CPAP') cpapUsed++;
    if (ep.pakaiInkubator) incUsed++;
    if (ep.pakaiMonitor) monUsed++;
    if (ep.kodeUnit === 'NICU' && !ep.pakaiInkubator) warmerUsed++;
    if (ep.kodeUnit === 'ICU' || ep.kodeUnit === 'PICU' || ep.kodeUnit === 'NICU') {
      syringeUsed++;
      infusionUsed++;
    }
  });

  const activeBeds = beds.filter((b) => b.isActive);
  let ready = 0;
  let occupied = 0;
  let cleaning = 0;
  let maintenance = 0;
  activeBeds.forEach((b) => {
    if (b.statusBed === 'READY') ready++;
    else if (b.statusBed === 'OCCUPIED') occupied++;
    else if (b.statusBed === 'CLEANING') cleaning++;
    else maintenance++;
  });

  const makeItem = (kode: string, used: number) => {
    const def = alatMap[kode] || { total: 0, nama: kode };
    return {
      kode,
      nama: def.nama,
      used,
      total: def.total,
      available: Math.max(0, def.total - used),
    };
  };

  return {
    ventilator: makeItem('VENTILATOR', ventUsed),
    incubator: makeItem('INCUBATOR', incUsed),
    cpap: makeItem('CPAP', cpapUsed),
    monitor: makeItem('MONITOR', monUsed),
    infantWarmer: makeItem('INFANT_WARMER', warmerUsed),
    syringePump: makeItem('SYRINGE_PUMP', Math.min(alatMap.SYRINGE_PUMP.total, syringeUsed)),
    infusionPump: makeItem('INFUSION_PUMP', Math.min(alatMap.INFUSION_PUMP.total, infusionUsed)),
    beds: {
      ready,
      occupied,
      cleaning,
      maintenance,
      total: activeBeds.length,
    },
  };
}

export function buildIpiPublicTvPayload(
  beds: IpiBed[],
  episodes: IpiEpisode[],
  references: IpiRefItem[]
): IpiPublicTvPayload {
  const lifeSupport = computeIpiLifeSupport(beds, episodes, references);
  const activeUnits = getActiveIpiUnits(beds);
  const hcuActive = activeUnits.includes('HCU');

  const units = activeUnits.map((u) => {
    const unitBeds = beds.filter((b) => b.isActive && b.kodeUnit === u);
    const ready = unitBeds.filter((b) => b.statusBed === 'READY').length;
    const occupied = unitBeds.filter((b) => b.statusBed === 'OCCUPIED').length;
    const cleaning = unitBeds.filter((b) => b.statusBed === 'CLEANING').length;
    const maintenance = unitBeds.filter((b) => b.statusBed === 'MAINTENANCE').length;
    const total = unitBeds.length;
    return {
      kodeUnit: u,
      namaUnit: IPI_UNIT_LABELS[u],
      lantai: unitBeds[0]?.lantai || '-',
      total,
      ready,
      occupied,
      cleaning,
      maintenance,
      borPercent: total > 0 ? Math.round((occupied / total) * 1000) / 10 : 0,
      beds: unitBeds.map((b) => ({
        idBed: b.idBed,
        noBed: b.noBed,
        tipeBed: b.tipeBed,
        statusBed: b.statusBed,
      })),
    };
  });

  return {
    updatedAt: new Date().toISOString(),
    hcuActive,
    lifeSupport,
    units,
  };
}

export function aggregateIpiSkp(rows: IpiSkpLog[]): IpiSkpSummaryItem[] {
  const defs = [
    { key: 'SKP1', nama: 'SKP 1: Ketepatan Identifikasi Pasien', target: 100, num: (r: IpiSkpLog) => r.skp1Num, den: (r: IpiSkpLog) => r.skp1Den },
    { key: 'SKP2', nama: 'SKP 2: Komunikasi Efektif (SBAR/TBAK)', target: 95, num: (r: IpiSkpLog) => r.skp2Num, den: (r: IpiSkpLog) => r.skp2Den },
    { key: 'SKP3', nama: 'SKP 3: Keamanan Obat High Alert', target: 100, num: (r: IpiSkpLog) => r.skp3Num, den: (r: IpiSkpLog) => r.skp3Den },
    { key: 'SKP4', nama: 'SKP 4: Kepastian Tepat Prosedur & Pasien', target: 100, num: (r: IpiSkpLog) => r.skp4Num, den: (r: IpiSkpLog) => r.skp4Den },
    { key: 'SKP5', nama: 'SKP 5: Kepatuhan Kebersihan Tangan (PPI)', target: 85, num: (r: IpiSkpLog) => r.skp5Num, den: (r: IpiSkpLog) => r.skp5Den },
    { key: 'SKP6', nama: 'SKP 6: Pengurangan Risiko Pasien Jatuh', target: 100, num: (r: IpiSkpLog) => r.skp6Num, den: (r: IpiSkpLog) => r.skp6Den },
  ];

  return defs.map((d) => {
    let num = 0;
    let den = 0;
    rows.forEach((r) => {
      num += Number(d.num(r) || 0);
      den += Number(d.den(r) || 0);
    });
    if (den === 0) {
      return { key: d.key, nama: d.nama, num: 0, den: 0, capaian: null, target: d.target, status: 'TDD' };
    }
    const pct = Math.round((num / den) * 1000) / 10;
    return {
      key: d.key,
      nama: d.nama,
      num,
      den,
      capaian: pct,
      target: d.target,
      status: pct >= d.target ? 'TERCAPAI' : 'EVALUASI',
    };
  });
}

function buildImuItem(
  kode: string,
  unit: IpiUnitCode,
  nama: string,
  numerator: number,
  denominator: number,
  targetOp: '>=' | '<' | '<=' | '==',
  targetVal: number,
  targetText: string
): IpiImuItem {
  if (denominator === 0) {
    return {
      kode,
      unit,
      nama,
      numerator: 0,
      denominator: 0,
      capaian: null,
      targetText,
      targetVal,
      targetOp,
      status: 'TDD',
      keterangan: 'TDD - Tidak ada kasus denominator pada periode ini',
    };
  }
  const pct = Math.round((numerator / denominator) * 1000) / 10;
  let passed = false;
  if (targetOp === '>=') passed = pct >= targetVal;
  else if (targetOp === '<') passed = pct < targetVal;
  else if (targetOp === '<=') passed = pct <= targetVal;
  else if (targetOp === '==') passed = pct === targetVal;

  return {
    kode,
    unit,
    nama,
    numerator,
    denominator,
    capaian: pct,
    targetText,
    targetVal,
    targetOp,
    status: passed ? 'TERCAPAI' : 'EVALUASI',
    keterangan: passed
      ? 'Memenuhi standar mutu PMKP RSUD'
      : 'Di bawah/melampaui ambang target — perlu RTL PDSA',
  };
}

function getPeriodRange(tipePeriode: IpiPeriodType, tahun: number, bulan: string, triwulan: 'Q1' | 'Q2' | 'Q3' | 'Q4') {
  const monthNames = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  let startStr: string;
  let endStr: string;
  let label: string;
  let monthsIncluded: string[];

  if (tipePeriode === 'TRIWULAN') {
    const qMap: Record<'Q1' | 'Q2' | 'Q3' | 'Q4', string[]> = {
      Q1: ['01', '02', '03'],
      Q2: ['04', '05', '06'],
      Q3: ['07', '08', '09'],
      Q4: ['10', '11', '12'],
    };
    monthsIncluded = qMap[triwulan] || qMap.Q1;
    const lastM = Number(monthsIncluded[2]);
    const lastD = new Date(tahun, lastM, 0).getDate();
    startStr = `${tahun}-${monthsIncluded[0]}-01`;
    endStr = `${tahun}-${monthsIncluded[2]}-${String(lastD).padStart(2, '0')}`;
    label = `Triwulan ${triwulan} Tahun ${tahun}`;
  } else if (tipePeriode === 'TAHUNAN') {
    monthsIncluded = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
    startStr = `${tahun}-01-01`;
    endStr = `${tahun}-12-31`;
    label = `Tahun ${tahun}`;
  } else {
    const mo = String(bulan || '01').padStart(2, '0');
    monthsIncluded = [mo];
    const ld = new Date(tahun, Number(mo), 0).getDate();
    startStr = `${tahun}-${mo}-01`;
    endStr = `${tahun}-${mo}-${String(ld).padStart(2, '0')}`;
    label = `${monthNames[Number(mo) - 1] || 'Januari'} ${tahun}`;
  }

  const days =
    Math.round(
      (new Date(`${endStr}T00:00:00`).getTime() - new Date(`${startStr}T00:00:00`).getTime()) / 86400000
    ) + 1;
  return { startStr, endStr, days, label, monthsIncluded, tahun };
}

function computeUnitMetrics(
  unitCode: IpiUnitCode,
  bedCount: number,
  period: ReturnType<typeof getPeriodRange>,
  episodes: IpiEpisode[],
  census: IpiShiftCensus[]
): IpiUnitMetrics {
  let hpFromSensus = 0;
  const sensusByDate: Record<string, number> = {};
  census.forEach((s) => {
    if (s.kodeUnit !== unitCode) return;
    if (s.tanggal < period.startStr || s.tanggal > period.endStr) return;
    if (sensusByDate[s.tanggal] === undefined || s.sif === 'SIF 3') {
      sensusByDate[s.tanggal] = Number(s.pasienSisaAkhir || 0);
    }
  });
  Object.values(sensusByDate).forEach((v) => {
    hpFromSensus += v;
  });

  let masuk = 0;
  let keluar = 0;
  let ld = 0;
  let hpFallback = 0;
  let ventDays = 0;
  let meninggalKurang48 = 0;
  let meninggalLebih48 = 0;

  const pStartMs = new Date(`${period.startStr}T00:00:00`).getTime();
  const pEndMs = new Date(`${period.endStr}T00:00:00`).getTime();
  const todayStr = new Date().toISOString().slice(0, 10);

  episodes.forEach((r) => {
    if (r.kodeUnit !== unitCode) return;
    const tM = String(r.tglMasuk || '').slice(0, 10);
    const tK = String(r.tglKeluar || '').slice(0, 10);
    if (!tM) return;

    if (tM >= period.startStr && tM <= period.endStr) masuk++;
    if (tK && tK >= period.startStr && tK <= period.endStr) {
      keluar++;
      ld += Math.max(1, Number(r.lamaDirawatLos || 0) || calcIpiDaysBetween(tM, tK));
      if (r.caraKeluar === 'Meninggal < 48 Jam') meninggalKurang48++;
      if (r.caraKeluar === 'Meninggal >= 48 Jam') meninggalLebih48++;
    }

    const eStart = new Date(`${tM}T00:00:00`).getTime();
    const effEndStr = tK || (todayStr < period.endStr ? todayStr : period.endStr);
    const eEnd = new Date(`${effEndStr}T00:00:00`).getTime();
    const ovStart = Math.max(pStartMs, eStart);
    const ovEnd = Math.min(pEndMs, eEnd);
    if (ovEnd >= ovStart) {
      hpFallback += Math.round((ovEnd - ovStart) / 86400000) + 1;
      if (r.tglMulaiVentilator) {
        const vStart = new Date(`${r.tglMulaiVentilator.slice(0, 10)}T00:00:00`).getTime();
        const vEndStr = (r.tglLepasVentilator || effEndStr).slice(0, 10);
        const vEnd = new Date(`${vEndStr}T00:00:00`).getTime();
        const vOvS = Math.max(pStartMs, vStart);
        const vOvE = Math.min(pEndMs, vEnd);
        if (vOvE >= vOvS) ventDays += Math.round((vOvE - vOvS) / 86400000) + 1;
      }
    }
  });

  const hp =
    hpFromSensus > 0 ? Math.max(hpFromSensus, Math.min(hpFallback, bedCount * period.days)) : hpFallback;
  const denomBedDays = bedCount * period.days;
  const bor = denomBedDays > 0 ? Math.min(100, Math.round((hp / denomBedDays) * 1000) / 10) : 0;
  const alos = keluar > 0 ? Math.round((ld / keluar) * 10) / 10 : 0;
  const toi = keluar > 0 ? Math.max(0, Math.round(((denomBedDays - hp) / keluar) * 10) / 10) : 0;
  const bto = bedCount > 0 ? Math.round((keluar / bedCount) * 10) / 10 : 0;
  const ndr = keluar > 0 ? Math.round((meninggalLebih48 / keluar) * 10000) / 10 : 0;
  const gdr = keluar > 0 ? Math.round(((meninggalKurang48 + meninggalLebih48) / keluar) * 10000) / 10 : 0;
  const vur = hp > 0 ? Math.min(100, Math.round((ventDays / hp) * 1000) / 10) : 0;

  return {
    kodeUnit: unitCode,
    namaUnit: IPI_UNIT_LABELS[unitCode],
    kapasitasBed: bedCount,
    hariPeriode: period.days,
    hp,
    ld,
    masuk,
    keluar,
    meninggalKurang48,
    meninggalLebih48,
    bor,
    alos,
    toi,
    bto,
    ndr,
    gdr,
    ventDays,
    vur,
  };
}

export function computeIpiAnalytics(params: {
  beds: IpiBed[];
  episodes: IpiEpisode[];
  census: IpiShiftCensus[];
  skpLogs: IpiSkpLog[];
  logs: IpiLogRecord[];
  cakupan: IpiScopeCode;
  tipePeriode: IpiPeriodType;
  tahun: number;
  bulan: string;
  triwulan: 'Q1' | 'Q2' | 'Q3' | 'Q4';
}): IpiAnalyticsResult {
  const { beds, episodes, census, skpLogs, logs, cakupan, tipePeriode, tahun, bulan, triwulan } = params;
  const period = getPeriodRange(tipePeriode, tahun, bulan, triwulan);
  const activeUnits = getActiveIpiUnits(beds);
  const selectedUnits: IpiUnitCode[] =
    cakupan === 'ALL'
      ? activeUnits
      : cakupan === 'NICU_PERINA'
        ? (['NICU', 'PERINA'] as IpiUnitCode[])
        : [cakupan];

  const bedCountByUnit: Record<string, number> = {};
  beds.forEach((b) => {
    if (b.isActive) {
      bedCountByUnit[b.kodeUnit] = (bedCountByUnit[b.kodeUnit] || 0) + 1;
    }
  });

  const unitComparison: IpiUnitMetrics[] = [];
  const agg = {
    kapasitasBed: 0,
    hp: 0,
    ld: 0,
    masuk: 0,
    keluar: 0,
    meninggalKurang48: 0,
    meninggalLebih48: 0,
    ventDays: 0,
  };

  activeUnits.forEach((u) => {
    const m = computeUnitMetrics(u, bedCountByUnit[u] || 0, period, episodes, census);
    unitComparison.push(m);
    if (selectedUnits.includes(u)) {
      agg.kapasitasBed += m.kapasitasBed;
      agg.hp += m.hp;
      agg.ld += m.ld;
      agg.masuk += m.masuk;
      agg.keluar += m.keluar;
      agg.meninggalKurang48 += m.meninggalKurang48;
      agg.meninggalLebih48 += m.meninggalLebih48;
      agg.ventDays += m.ventDays;
    }
  });

  const denomBD = agg.kapasitasBed * period.days;
  const bor = denomBD > 0 ? Math.min(100, Math.round((agg.hp / denomBD) * 1000) / 10) : 0;
  const summary = {
    kapasitasBed: agg.kapasitasBed,
    hariPeriode: period.days,
    hp: agg.hp,
    ld: agg.ld,
    masuk: agg.masuk,
    keluar: agg.keluar,
    bor,
    borStatus: (bor >= 60 && bor <= 85 ? 'IDEAL' : bor < 60 ? 'UNDER' : 'OVERLOAD') as 'IDEAL' | 'UNDER' | 'OVERLOAD',
    alos: agg.keluar > 0 ? Math.round((agg.ld / agg.keluar) * 10) / 10 : 0,
    toi: agg.keluar > 0 ? Math.max(0, Math.round(((denomBD - agg.hp) / agg.keluar) * 10) / 10) : 0,
    bto: agg.kapasitasBed > 0 ? Math.round((agg.keluar / agg.kapasitasBed) * 10) / 10 : 0,
    ndr: agg.keluar > 0 ? Math.round((agg.meninggalLebih48 / agg.keluar) * 10000) / 10 : 0,
    gdr:
      agg.keluar > 0
        ? Math.round(((agg.meninggalKurang48 + agg.meninggalLebih48) / agg.keluar) * 10000) / 10
        : 0,
    ventDays: agg.ventDays,
    vur: agg.hp > 0 ? Math.min(100, Math.round((agg.ventDays / agg.hp) * 1000) / 10) : 0,
  };

  const periodTrx = episodes.filter((r) => {
    if (!selectedUnits.includes(r.kodeUnit)) return false;
    const inMasuk = r.tglMasuk >= period.startStr && r.tglMasuk <= period.endStr;
    const inKeluar = Boolean(r.tglKeluar && r.tglKeluar >= period.startStr && r.tglKeluar <= period.endStr);
    return inMasuk || inKeluar;
  });

  // 9 Indikator Mutu Unit (IMU) Resmi PMKP dengan Logika TDD
  const imuList: IpiImuItem[] = [];
  const readmissionCases: IpiAnalyticsResult['readmissionCases'] = [];

  if (selectedUnits.includes('ICU')) {
    const icuTrx = periodTrx.filter((r) => r.kodeUnit === 'ICU');
    const icuKeluarHidup = icuTrx.filter(
      (r) =>
        r.tglKeluar &&
        r.tglKeluar >= period.startStr &&
        r.tglKeluar <= period.endStr &&
        !String(r.caraKeluar || '').includes('Meninggal')
    );
    const icuReadm = icuTrx.filter(
      (r) => r.tglMasuk >= period.startStr && r.tglMasuk <= period.endStr && r.isReadmissionIcu72j
    );
    icuReadm.forEach((c) => {
      readmissionCases.push({
        unit: 'ICU (<72j)',
        idEpisode: c.idEpisode,
        noRm: c.noRm,
        nama: c.namaPasien,
        tglMasuk: c.tglMasuk,
        jamSelisih: c.jamSejakKeluarSebelumnya,
        kodeIcd10: c.kodeIcd10 || '',
        diagnosis: c.diagnosisMasuk || c.diagnosisKeluar || '-',
        dpjpUtama: c.dpjpUtama || '-',
        dpjpSebelumnya: c.dpjpSebelumnya || '',
        alasanMasukKembali: c.alasanMasukKembali || '',
      });
    });
    const icuJatuh = icuTrx.filter((r) => r.kejadianJatuhCacat);
    imuList.push(buildImuItem('ICU_READM_72', 'ICU', 'Pasien Kembali ke ICU Kasus Sama <72 Jam', icuReadm.length, icuKeluarHidup.length, '<', 3, '< 3%'));
    imuList.push(buildImuItem('ICU_JATUH', 'ICU', 'Kejadian Pasien Jatuh Berakibat Cacat/Kematian', icuJatuh.length, icuTrx.length, '==', 0, '0%'));
  }

  if (selectedUnits.includes('PICU')) {
    const picuTrx = periodTrx.filter((r) => r.kodeUnit === 'PICU');
    const picuPindahRanap = picuTrx.filter(
      (r) =>
        r.tglKeluar &&
        r.tglKeluar >= period.startStr &&
        r.tglKeluar <= period.endStr &&
        r.caraKeluar === 'Pindah Ruang Rawat Inap'
    );
    const picuStabil = picuPindahRanap.filter((r) => r.kondisiPindahRanap === 'Stabil');
    const picuKeluarHidup = picuTrx.filter(
      (r) =>
        r.tglKeluar &&
        r.tglKeluar >= period.startStr &&
        r.tglKeluar <= period.endStr &&
        !String(r.caraKeluar || '').includes('Meninggal')
    );
    const picuReadm = picuTrx.filter(
      (r) => r.tglMasuk >= period.startStr && r.tglMasuk <= period.endStr && r.isReadmissionPicu48j
    );
    picuReadm.forEach((c) => {
      readmissionCases.push({
        unit: 'PICU (<48j)',
        idEpisode: c.idEpisode,
        noRm: c.noRm,
        nama: c.namaPasien,
        tglMasuk: c.tglMasuk,
        jamSelisih: c.jamSejakKeluarSebelumnya,
        kodeIcd10: c.kodeIcd10 || '',
        diagnosis: c.diagnosisMasuk || c.diagnosisKeluar || '-',
        dpjpUtama: c.dpjpUtama || '-',
        dpjpSebelumnya: c.dpjpSebelumnya || '',
        alasanMasukKembali: c.alasanMasukKembali || '',
      });
    });
    imuList.push(buildImuItem('PICU_STABIL', 'PICU', 'Pasien PICU Pindah ke Ranap dalam Keadaan Stabil', picuStabil.length, picuPindahRanap.length, '>=', 85, '>= 85%'));
    imuList.push(buildImuItem('PICU_READM_48', 'PICU', 'Pasien Kembali ke PICU Kasus Sama <48 Jam', picuReadm.length, picuKeluarHidup.length, '<', 3, '< 3%'));
  }

  if (selectedUnits.includes('NICU')) {
    const nicuTrx = periodTrx.filter((r) => r.kodeUnit === 'NICU');
    const nicuBblrDen = nicuTrx.filter((r) => {
      if (r.kriteriaInklusiBblr === 'Eksklusi' || r.eksklusiKongenitalFatal) return false;
      const g = Number(r.beratLahirGram || 0);
      return (g >= 1500 && g <= 2500) || r.kriteriaInklusiBblr === 'Inklusi';
    });
    const nicuBblrNum = nicuBblrDen.filter((r) => {
      if (r.statusPenangananBblr === 'Berhasil') return true;
      if (r.statusPenangananBblr === 'Tidak Berhasil') return false;
      return r.statusRawat !== 'MENINGGAL' && !String(r.caraKeluar || '').includes('Meninggal');
    });
    const nicuAsfDen = nicuTrx.filter(
      (r) =>
        (r.kasusAsfiksia === 'Ya' || r.kasusAsfiksia === 'Iya Asfiksia' || r.kriteriaAsfiksiaApgar === 'Iya') &&
        r.kriteriaInklusiAsfiksia !== 'Eksklusi'
    );
    const nicuAsfNum = nicuAsfDen.filter((r) => {
      if (r.outcomeAsfiksia === 'Berhasil' || r.outcomeAsfiksia === 'Iya') return true;
      if (r.outcomeAsfiksia === 'Gagal' || r.outcomeAsfiksia === 'Tidak') return false;
      return r.statusRawat === 'DIRAWAT';
    });
    imuList.push(buildImuItem('NICU_BBLR', 'NICU', 'Kemampuan Menangani BBLR (1.500-2.500g)', nicuBblrNum.length, nicuBblrDen.length, '>=', 80, '>= 80%'));
    imuList.push(buildImuItem('NICU_ASFIKSIA', 'NICU', 'Keberhasilan Penanganan Asfiksia Neonatorum', nicuAsfNum.length, nicuAsfDen.length, '>=', 80, '>= 80%'));
  }

  if (selectedUnits.includes('PERINA')) {
    const perinaTrx = periodTrx.filter((r) => r.kodeUnit === 'PERINA');
    const imdDen = perinaTrx.filter(
      (r) =>
        r.tempatLahir === 'Dalam RSUD' &&
        r.pelaksanaanImd1Jam !== 'Eksklusi' &&
        r.pelaksanaanImd1Jam !== 'N/A'
    );
    const imdNum = imdDen.filter((r) => r.pelaksanaanImd1Jam === 'Ya');
    const pmkDen = perinaTrx.filter((r) => r.pelaksanaanPmk === 'Ya' || r.pelaksanaanPmk === 'Tidak');
    const pmkNum = pmkDen.filter((r) => r.pelaksanaanPmk === 'Ya');
    const asiDen = perinaTrx.filter(
      (r) => r.edukasiAsiEksklusif === 'Ya' || r.edukasiAsiEksklusif === 'Tidak'
    );
    const asiNum = asiDen.filter((r) => r.edukasiAsiEksklusif === 'Ya');
    imuList.push(buildImuItem('PERINA_IMD', 'PERINA', 'Pelaksanaan IMD Segera Setelah Lahir 1 Jam', imdNum.length, imdDen.length, '>=', 80, '>= 80%'));
    imuList.push(buildImuItem('PERINA_PMK', 'PERINA', 'Pelaksanaan Perawatan Metode Kanguru (PMK)', pmkNum.length, pmkDen.length, '>=', 80, '>= 80%'));
    imuList.push(buildImuItem('PERINA_ASI', 'PERINA', 'Edukasi Pemberian ASI Eksklusif', asiNum.length, asiDen.length, '>=', 80, '>= 80%'));
  }

  const distJaminan: Record<string, number> = {};
  const distAsal: Record<string, number> = {};
  const distKeluar: Record<string, number> = {};
  const distGender = { L: 0, P: 0 };
  const distUsia: Record<string, number> = {};
  const icdMap: Record<string, number> = {};

  periodTrx.forEach((r) => {
    const j = r.jenisJaminan || 'Lainnya';
    distJaminan[j] = (distJaminan[j] || 0) + 1;
    const a = r.asalMasuk || 'Lainnya';
    distAsal[a] = (distAsal[a] || 0) + 1;
    if (r.caraKeluar) distKeluar[r.caraKeluar] = (distKeluar[r.caraKeluar] || 0) + 1;
    if (r.jenisKelamin === 'P') distGender.P++;
    else distGender.L++;
    const u = r.kategoriUsia || 'Lainnya';
    distUsia[u] = (distUsia[u] || 0) + 1;
    if (r.kodeIcd10 || r.diagnosisMasuk) {
      const k = `${r.kodeIcd10 || 'N/A'} - ${r.diagnosisMasuk || '-'}`;
      icdMap[k] = (icdMap[k] || 0) + 1;
    }
  });

  const top10Icd = Object.entries(icdMap)
    .map(([label, jumlah]) => ({ label, jumlah }))
    .sort((a, b) => b.jumlah - a.jumlah)
    .slice(0, 10);

  // Trend
  const trendLabels: string[] = [];
  const trendMasuk: number[] = [];
  const trendVent: number[] = [];
  if (tipePeriode === 'BULANAN') {
    for (let d = 1; d <= period.days; d++) {
      const ds = `${period.startStr.slice(0, 8)}${String(d).padStart(2, '0')}`;
      trendLabels.push(String(d));
      let cM = 0;
      let cV = 0;
      periodTrx.forEach((r) => {
        if (r.tglMasuk === ds) cM++;
        if (r.tglMulaiVentilator && r.tglMulaiVentilator <= ds && (!r.tglLepasVentilator || r.tglLepasVentilator >= ds)) {
          cV++;
        }
      });
      trendMasuk.push(cM);
      trendVent.push(cV);
    }
  } else {
    const mShort = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
    period.monthsIncluded.forEach((m) => {
      trendLabels.push(mShort[Number(m) - 1]);
      let cM = 0;
      let cV = 0;
      periodTrx.forEach((r) => {
        if (String(r.periodeBulan).padStart(2, '0') === m && Number(r.tahun) === period.tahun) {
          cM++;
          cV += Number(r.totalHariVentilator || 0);
        }
      });
      trendMasuk.push(cM);
      trendVent.push(cV);
    });
  }

  const periodSkp = skpLogs.filter(
    (r) =>
      Number(r.tahun) === period.tahun &&
      period.monthsIncluded.includes(String(r.periodeBulan).padStart(2, '0')) &&
      selectedUnits.includes(r.kodeUnit)
  );
  const skpSummary = aggregateIpiSkp(periodSkp);

  const todayStr = new Date().toISOString().slice(0, 10);
  const effEnd = period.endStr < todayStr ? period.endStr : todayStr;
  const effDays =
    period.startStr <= effEnd
      ? Math.round(
          (new Date(`${effEnd}T00:00:00`).getTime() - new Date(`${period.startStr}T00:00:00`).getTime()) / 86400000
        ) + 1
      : 0;
  const expectedShifts = effDays * 3 * selectedUnits.length;
  const filledShifts = census.filter(
    (s) => s.tanggal >= period.startStr && s.tanggal <= effEnd && selectedUnits.includes(s.kodeUnit)
  ).length;
  const shiftCompliancePct =
    expectedShifts > 0 ? Math.min(100, Math.round((filledShifts / expectedShifts) * 1000) / 10) : 100;

  const periodLogs = logs.filter((r) => {
    if (Number(r.tahun) !== period.tahun) return false;
    if (r.kodeUnit !== 'ALL' && !selectedUnits.includes(r.kodeUnit)) return false;
    return period.monthsIncluded.includes(String(r.periodeBulan).padStart(2, '0')) || r.tipeRecord === 'SDM_UNIT';
  });
  const sdmList = periodLogs.filter((r) => r.tipeRecord === 'SDM_UNIT');
  const kendalaList = periodLogs.filter((r) => r.tipeRecord === 'KENDALA_RTL');

  const pdsaPoints: string[] = [];
  if (summary.bor < 60) {
    pdsaPoints.push(`BOR tercatat ${summary.bor}% (di bawah standar ideal 60-85%). Optimalisasi alur rujukan IGD/PONEK/SISRUTE dan kesiapan alat bantu hidup.`);
  } else if (summary.bor > 85) {
    pdsaPoints.push(`BOR mencapai ${summary.bor}% (overload >85%). Perkuat percepatan step-down (NICU->Perina, ICU->Ranap/HCU) sesuai kriteria stabilitas.`);
  } else {
    pdsaPoints.push(`BOR berada pada rentang ideal (${summary.bor}%) dengan ALOS ${summary.alos} hari dan TOI ${summary.toi} hari.`);
  }

  const imuEval = imuList.filter((x) => x.status === 'EVALUASI');
  const imuTdd = imuList.filter((x) => x.status === 'TDD');
  if (imuEval.length > 0) {
    pdsaPoints.push(
      `Indikator Mutu perlu evaluasi PDSA: ${imuEval
        .map((x) => `${x.unit} - ${x.nama} (${x.capaian}%, target ${x.targetText})`)
        .join('; ')}.`
    );
  } else {
    pdsaPoints.push('Seluruh Indikator Mutu Unit yang memiliki kasus denominator telah mencapai target resmi PMKP RSUD.');
  }
  if (imuTdd.length > 0) {
    pdsaPoints.push(`Terdapat ${imuTdd.length} indikator berstatus TDD (Tidak Dapat Dinilai karena denominator = 0 pada periode ini).`);
  }
  if (shiftCompliancePct < 90) {
    pdsaPoints.push(`Kepatuhan pelaporan sensus shift (${shiftCompliancePct}%) perlu ditingkatkan melalui supervisi PJ Shift.`);
  }

  // Annual 12-month breakdown
  const mNamesFull = ['JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI', 'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER'];
  const mShortCap = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGT', 'SEP', 'OKT', 'NOV', 'DES'];
  const yearScopeTrx = episodes.filter(
    (r) => Number(r.tahun) === period.tahun && selectedUnits.includes(r.kodeUnit)
  );

  const buildSeries12 = (baseKeys: string[], getter: (r: IpiEpisode) => string): IpiAnnualSeriesMatrix => {
    const keys = [...baseKeys];
    const counts: Record<string, number[]> = {};
    keys.forEach((k) => {
      counts[k] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    });
    yearScopeTrx.forEach((r) => {
      const mi = Number(r.periodeBulan) - 1;
      if (mi < 0 || mi > 11) return;
      const k = String(getter(r) || '').trim();
      if (!k) return;
      if (!counts[k]) {
        keys.push(k);
        counts[k] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      }
      counts[k][mi]++;
    });
    return { keys, counts };
  };

  const annualMutuPelayanan = [];
  for (let mIdx = 0; mIdx < 12; mIdx++) {
    const mStr = String(mIdx + 1).padStart(2, '0');
    const mp = getPeriodRange('BULANAN', period.tahun, mStr, 'Q1');
    let mHp = 0;
    let mLd = 0;
    let mKel = 0;
    let mM48l = 0;
    let mM48g = 0;
    let mBed = 0;
    selectedUnits.forEach((u) => {
      const um = computeUnitMetrics(u, bedCountByUnit[u] || 0, mp, episodes, census);
      mBed += um.kapasitasBed;
      mHp += um.hp;
      mLd += um.ld;
      mKel += um.keluar;
      mM48l += um.meninggalKurang48;
      mM48g += um.meninggalLebih48;
    });
    const mDen = mBed * mp.days;
    annualMutuPelayanan.push({
      bor: mDen > 0 ? Math.min(100, Math.round((mHp / mDen) * 1000) / 10) : 0,
      alos: mKel > 0 ? Math.round((mLd / mKel) * 10) / 10 : 0,
      toi: mKel > 0 ? Math.max(0, Math.round(((mDen - mHp) / mKel) * 10) / 10) : 0,
      bto: mBed > 0 ? Math.round((mKel / mBed) * 10) / 10 : 0,
      ndr: mKel > 0 ? Math.round((mM48g / mKel) * 10000) / 10 : 0,
      gdr: mKel > 0 ? Math.round(((mM48l + mM48g) / mKel) * 10000) / 10 : 0,
    });
  }

  const bblKeys = [...IPI_BBL_KEYS];
  const apgarKeys = [...IPI_APGAR_KEYS];

  const bblSeries12 = buildSeries12(bblKeys, (r) => {
    const g = Number(r.beratLahirGram || 0);
    return g > 0 ? calcIpiKategoriBbl(g) : '';
  });
  const apgar1Series12 = buildSeries12(apgarKeys, (r) => {
    const sc = parseIpiApgarScores(r);
    return classifyIpiApgarBucket(sc.m1);
  });
  const apgar5Series12 = buildSeries12(apgarKeys, (r) => {
    const sc = parseIpiApgarScores(r);
    return classifyIpiApgarBucket(sc.m5);
  });

  const bblTotals: Record<string, number> = {};
  bblKeys.forEach((k) => {
    bblTotals[k] = (bblSeries12.counts[k] || []).reduce((a, b) => a + b, 0);
  });
  const apgar1Totals: Record<string, number> = {};
  const apgar5Totals: Record<string, number> = {};
  apgarKeys.forEach((k) => {
    apgar1Totals[k] = (apgar1Series12.counts[k] || []).reduce((a, b) => a + b, 0);
    apgar5Totals[k] = (apgar5Series12.counts[k] || []).reduce((a, b) => a + b, 0);
  });

  const insidenSeries12 = buildSeries12([...IPI_JENIS_INSIDEN_OPTIONS], (r) => r.jenisInsiden || 'Tidak Cedera');
  const sasaranSeries12 = buildSeries12(
    ['Identitas Pasien', 'Komunikasi Efektif', 'Keamanan Obat', 'Tepat Operasi', 'Risiko Infeksi', 'Pasien Jatuh', 'Tidak Ada'],
    (r) => r.sasaranKeselamatan || 'Tidak Ada'
  );
  const statusInfSeries12 = buildSeries12([...IPI_STATUS_INFEKSIUS_OPTIONS], (r) => r.statusInfeksius || 'Non Infeksius');
  const ppiSeries12 = buildSeries12(
    ['Phlebitis', 'Infeksi Saluran Darah', 'Infeksi Saluran Kemih', 'Infeksi Daerah Operasi', 'Hospital Acquired Pneumonia', 'Ventilator Acquired Pneumonia', 'Tidak Ada'],
    (r) => r.surveilansPpi || (r.kejadianVapHais ? 'Ventilator Acquired Pneumonia' : 'Tidak Ada')
  );
  const jatuhSeries12 = buildSeries12([...IPI_RISIKO_JATUH_OPTIONS], (r) => r.risikoJatuh || 'Sedang');

  // 10 Matriks IMU PMKP 12 Bulan (9 IMU Unit + 1 Lintas Unit Pencegahan Risiko Jatuh)
  const evalAnnualStatus = (pct: number, op: '>=' | '<' | '<=' | '==', targetVal: number): IpiImuStatus => {
    if (op === '>=') return pct >= targetVal ? 'TERCAPAI' : 'EVALUASI';
    if (op === '<') return pct < targetVal ? 'TERCAPAI' : 'EVALUASI';
    if (op === '<=') return pct <= targetVal ? 'TERCAPAI' : 'EVALUASI';
    return pct === targetVal ? 'TERCAPAI' : 'EVALUASI';
  };

  const buildAnnualImuMatrix = (
    kode: string,
    unit: IpiUnitCode | 'KESELAMATAN',
    nama: string,
    numLabel: string,
    denLabel: string,
    targetOp: '>=' | '<' | '<=' | '==',
    targetVal: number,
    targetText: string,
    calcFn: (rows: IpiEpisode[], mp: ReturnType<typeof getPeriodRange>) => { num: number; den: number }
  ): IpiAnnualImuReport => {
    const monthsArr: IpiAnnualImuMonthPoint[] = [];
    let totNum = 0;
    let totDen = 0;
    for (let m = 0; m < 12; m++) {
      const mStr = String(m + 1).padStart(2, '0');
      const mp = getPeriodRange('BULANAN', period.tahun, mStr, 'Q1');
      const mTrx = yearScopeTrx.filter((r) => {
        if (unit !== 'KESELAMATAN' && r.kodeUnit !== unit) return false;
        const inM = r.tglMasuk >= mp.startStr && r.tglMasuk <= mp.endStr;
        const inK = Boolean(r.tglKeluar && r.tglKeluar >= mp.startStr && r.tglKeluar <= mp.endStr);
        return inM || inK;
      });
      const res = calcFn(mTrx, mp);
      totNum += res.num;
      totDen += res.den;
      if (res.den === 0) {
        monthsArr.push({ num: 0, den: 0, pct: null, status: 'TDD' });
      } else {
        const pct = Math.round((res.num / res.den) * 10000) / 100;
        monthsArr.push({ num: res.num, den: res.den, pct, status: evalAnnualStatus(pct, targetOp, targetVal) });
      }
    }
    const totPct = totDen > 0 ? Math.round((totNum / totDen) * 10000) / 100 : null;
    const total: IpiAnnualImuMonthPoint =
      totPct === null
        ? { num: 0, den: 0, pct: null, status: 'TDD' }
        : { num: totNum, den: totDen, pct: totPct, status: evalAnnualStatus(totPct, targetOp, targetVal) };
    return {
      kode,
      unit,
      nama,
      numLabel,
      denLabel,
      targetOp,
      targetVal,
      targetText,
      months: monthsArr,
      total,
    };
  };

  const annualImuReports: IpiAnnualImuReport[] = [];
  if (selectedUnits.includes('ICU')) {
    annualImuReports.push(
      buildAnnualImuMatrix(
        'ICU_READM_72',
        'ICU',
        'Pasien Kembali ke ICU Kasus Sama <72 Jam',
        'Jumlah pasien readmission ICU <72 jam (Num)',
        'Total pasien keluar hidup dari ICU (Denum)',
        '<',
        3,
        '< 3,00%',
        (rows, mp) => {
          const den = rows.filter(
            (r) =>
              r.tglKeluar &&
              r.tglKeluar >= mp.startStr &&
              r.tglKeluar <= mp.endStr &&
              !String(r.caraKeluar || '').includes('Meninggal')
          ).length;
          const num = rows.filter(
            (r) => r.tglMasuk >= mp.startStr && r.tglMasuk <= mp.endStr && r.isReadmissionIcu72j
          ).length;
          return { num, den };
        }
      ),
      buildAnnualImuMatrix(
        'ICU_JATUH',
        'ICU',
        'Kejadian Pasien Jatuh Berakibat Cacat/Kematian',
        'Jumlah kejadian pasien jatuh cacat/meninggal (Num)',
        'Total pasien dirawat di ICU (Denum)',
        '==',
        0,
        '0,00%',
        (rows) => ({
          num: rows.filter((r) => r.kejadianJatuhCacat).length,
          den: rows.length,
        })
      )
    );
  }
  if (selectedUnits.includes('PICU')) {
    annualImuReports.push(
      buildAnnualImuMatrix(
        'PICU_STABIL',
        'PICU',
        'Pasien PICU Pindah ke Ranap dalam Keadaan Stabil',
        'Jumlah pasien PICU pindah ranap kondisi stabil (Num)',
        'Total pasien PICU pindah ke rawat inap (Denum)',
        '>=',
        85,
        '>= 85,00%',
        (rows, mp) => {
          const pr = rows.filter(
            (r) =>
              r.tglKeluar &&
              r.tglKeluar >= mp.startStr &&
              r.tglKeluar <= mp.endStr &&
              r.caraKeluar === 'Pindah Ruang Rawat Inap'
          );
          return { num: pr.filter((r) => r.kondisiPindahRanap === 'Stabil').length, den: pr.length };
        }
      ),
      buildAnnualImuMatrix(
        'PICU_READM_48',
        'PICU',
        'Pasien Kembali ke PICU Kasus Sama <48 Jam',
        'Jumlah pasien readmission PICU <48 jam (Num)',
        'Total pasien keluar hidup dari PICU (Denum)',
        '<',
        3,
        '< 3,00%',
        (rows, mp) => {
          const den = rows.filter(
            (r) =>
              r.tglKeluar &&
              r.tglKeluar >= mp.startStr &&
              r.tglKeluar <= mp.endStr &&
              !String(r.caraKeluar || '').includes('Meninggal')
          ).length;
          const num = rows.filter(
            (r) => r.tglMasuk >= mp.startStr && r.tglMasuk <= mp.endStr && r.isReadmissionPicu48j
          ).length;
          return { num, den };
        }
      )
    );
  }
  if (selectedUnits.includes('NICU')) {
    annualImuReports.push(
      buildAnnualImuMatrix(
        'NICU_BBLR',
        'NICU',
        'Kemampuan Menangani BBLR (1.500-2.500g)',
        'Jumlah bayi BBLR inklusi berhasil ditangani (Num)',
        'Total bayi BBLR inklusi dirawat di NICU (Denum)',
        '>=',
        80,
        '>= 80,00%',
        (rows) => {
          const denRows = rows.filter((r) => {
            if (r.kriteriaInklusiBblr === 'Eksklusi' || r.eksklusiKongenitalFatal) return false;
            const g = Number(r.beratLahirGram || 0);
            return (g >= 1500 && g <= 2500) || r.kriteriaInklusiBblr === 'Inklusi';
          });
          const numRows = denRows.filter((r) => {
            if (r.statusPenangananBblr === 'Berhasil') return true;
            if (r.statusPenangananBblr === 'Tidak Berhasil') return false;
            return r.statusRawat !== 'MENINGGAL' && !String(r.caraKeluar || '').includes('Meninggal');
          });
          return { num: numRows.length, den: denRows.length };
        }
      ),
      buildAnnualImuMatrix(
        'NICU_ASFIKSIA',
        'NICU',
        'Keberhasilan Penanganan Asfiksia Neonatorum',
        'Jumlah bayi asfiksia inklusi berhasil ditangani (Num)',
        'Total kasus asfiksia inklusi di NICU (Denum)',
        '>=',
        80,
        '>= 80,00%',
        (rows) => {
          const denRows = rows.filter(
            (r) =>
              (r.kasusAsfiksia === 'Ya' || r.kasusAsfiksia === 'Iya Asfiksia' || r.kriteriaAsfiksiaApgar === 'Iya') &&
              r.kriteriaInklusiAsfiksia !== 'Eksklusi'
          );
          const numRows = denRows.filter((r) => {
            if (r.outcomeAsfiksia === 'Berhasil' || r.outcomeAsfiksia === 'Iya') return true;
            if (r.outcomeAsfiksia === 'Gagal' || r.outcomeAsfiksia === 'Tidak') return false;
            return r.statusRawat === 'DIRAWAT';
          });
          return { num: numRows.length, den: denRows.length };
        }
      )
    );
  }
  if (selectedUnits.includes('PERINA')) {
    annualImuReports.push(
      buildAnnualImuMatrix(
        'PERINA_IMD',
        'PERINA',
        'Pelaksanaan IMD Segera Setelah Lahir (1 Jam)',
        'Jumlah bayi lahir dalam RSUD terlaksana IMD 1 jam (Num)',
        'Total bayi lahir dalam RSUD inklusi IMD (Denum)',
        '>=',
        80,
        '>= 80,00%',
        (rows) => {
          const d = rows.filter(
            (r) =>
              r.tempatLahir === 'Dalam RSUD' &&
              r.pelaksanaanImd1Jam !== 'Eksklusi' &&
              r.pelaksanaanImd1Jam !== 'N/A'
          );
          return { num: d.filter((r) => r.pelaksanaanImd1Jam === 'Ya').length, den: d.length };
        }
      ),
      buildAnnualImuMatrix(
        'PERINA_PMK',
        'PERINA',
        'Pelaksanaan Perawatan Metode Kanguru (PMK)',
        'Jumlah bayi terlaksana PMK / Metode Kanguru (Num)',
        'Total bayi memenuhi indikasi PMK (Denum)',
        '>=',
        80,
        '>= 80,00%',
        (rows) => {
          const d = rows.filter((r) => r.pelaksanaanPmk === 'Ya' || r.pelaksanaanPmk === 'Tidak');
          return { num: d.filter((r) => r.pelaksanaanPmk === 'Ya').length, den: d.length };
        }
      ),
      buildAnnualImuMatrix(
        'PERINA_ASI',
        'PERINA',
        'Edukasi Pemberian ASI Eksklusif',
        'Jumlah pasien bayi mendapat edukasi ASI Eksklusif (Num)',
        'Total pasien bayi di Perinatologi (Denum)',
        '>=',
        80,
        '>= 80,00%',
        (rows) => {
          const d = rows.filter((r) => r.edukasiAsiEksklusif === 'Ya' || r.edukasiAsiEksklusif === 'Tidak');
          return { num: d.filter((r) => r.edukasiAsiEksklusif === 'Ya').length, den: d.length };
        }
      )
    );
  }
  annualImuReports.push(
    buildAnnualImuMatrix(
      'SKP_CEGAH_JATUH',
      'KESELAMATAN',
      'Kepatuhan Upaya Pencegahan Risiko Pasien Jatuh',
      'Jumlah pasien patuh upaya pencegahan risiko jatuh (Num)',
      'Total pasien risiko jatuh yang diobservasi (Denum)',
      '>=',
      100,
      '100,00%',
      (rows) => {
        const d = rows.filter((r) => r.upayaCegahJatuh !== 'N/A');
        return { num: d.filter((r) => (r.upayaCegahJatuh || 'Patuh') === 'Patuh').length, den: d.length };
      }
    )
  );

  const readmMonthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
  const readmIcuCounts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const readmPicuCounts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const readmDetails: IpiReadmissionDetailItem[] = [];

  yearScopeTrx.forEach((r) => {
    const isIcuR = r.kodeUnit === 'ICU' && Boolean(r.isReadmissionIcu72j);
    const isPicuR = r.kodeUnit === 'PICU' && Boolean(r.isReadmissionPicu48j);
    if (!isIcuR && !isPicuR) return;
    const mi = Number(r.periodeBulan) - 1;
    if (mi < 0 || mi > 11) return;
    if (isIcuR) readmIcuCounts[mi]++;
    if (isPicuR) readmPicuCounts[mi]++;
    readmDetails.push({
      idEpisode: r.idEpisode,
      monthIndex: mi,
      bulanLabel: mNamesFull[mi] ? mNamesFull[mi][0] + mNamesFull[mi].slice(1).toLowerCase() : readmMonthLabels[mi],
      unit: isIcuR ? 'ICU (<72j)' : 'PICU (<48j)',
      kodeUnit: isIcuR ? 'ICU' : 'PICU',
      tglMasuk: r.tglMasuk,
      jamMasuk: r.jamMasuk || '',
      namaPasien: r.namaPasien,
      noRm: r.noRm,
      alasanMasukKembali: r.alasanMasukKembali || '',
      jamSelisih: r.jamSejakKeluarSebelumnya,
      kodeIcd10: r.kodeIcd10 || '',
      diagnosis: r.diagnosisMasuk || r.diagnosisKeluar || '-',
      dpjpUtama: r.dpjpUtama || '-',
      dpjpSebelumnya: r.dpjpSebelumnya || '',
    });
  });

  readmDetails.sort((a, b) => {
    const cmpDate = b.tglMasuk.localeCompare(a.tglMasuk);
    if (cmpDate !== 0) return cmpDate;
    return b.jamMasuk.localeCompare(a.jamMasuk);
  });

  const readmTotalCounts = readmIcuCounts.map((c, idx) => c + readmPicuCounts[idx]);
  const readmTotalIcu = readmIcuCounts.reduce((a, b) => a + b, 0);
  const readmTotalPicu = readmPicuCounts.reduce((a, b) => a + b, 0);
  const readmissionSeries12: IpiAnnualSeriesMatrix = {
    keys: ['ICU (<72 Jam)', 'PICU (<48 Jam)'],
    counts: {
      'ICU (<72 Jam)': [...readmIcuCounts],
      'PICU (<48 Jam)': [...readmPicuCounts],
    },
  };

  return {
    meta: {
      cakupan,
      cakupanLabel:
        cakupan === 'ALL'
          ? 'Gabungan Seluruh Unit Intensif & Perinatologi'
          : cakupan === 'NICU_PERINA'
            ? 'Klaster Neonatal (NICU & Perinatologi)'
            : IPI_UNIT_LABELS[cakupan],
      tipePeriode,
      periodeLabel: period.label,
      tahun: period.tahun,
      generatedAt: new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }),
    },
    summary,
    shiftCompliance: { filled: filledShifts, expected: expectedShifts, persen: shiftCompliancePct },
    unitComparison,
    imuList,
    annualImuReports,
    readmissionCases,
    readmissionAnnual: {
      year: period.tahun,
      months: readmMonthLabels,
      icuCounts: readmIcuCounts,
      picuCounts: readmPicuCounts,
      totalCounts: readmTotalCounts,
      totalIcu: readmTotalIcu,
      totalPicu: readmTotalPicu,
      grandTotal: readmTotalIcu + readmTotalPicu,
      details: readmDetails,
    },
    skpSummary,
    trends: { labels: trendLabels, masuk: trendMasuk, ventDays: trendVent },
    distributions: {
      jaminan: distJaminan,
      asalMasuk: distAsal,
      caraKeluar: distKeluar,
      gender: distGender,
      usia: distUsia,
    },
    top10Icd,
    sdmList,
    kendalaList,
    pdsaNarrative: pdsaPoints.join('\n'),
    neonatalAnalytics: {
      bblKeys,
      bblTotals,
      bblSeries12: bblSeries12.counts,
      apgarKeys,
      apgar1Totals,
      apgar5Totals,
      apgar1Series12: apgar1Series12.counts,
      apgar5Series12: apgar5Series12.counts,
    },
    annualBreakdown: {
      year: period.tahun,
      months: mNamesFull.map((label, i) => ({ label, shortLabel: mShortCap[i] })),
      series: {
        sif: buildSeries12(['SIF 1', 'SIF 2', 'SIF 3'], (r) => r.sifMasuk || 'SIF 1'),
        unit: buildSeries12(selectedUnits, (r) => r.kodeUnit),
        gender: buildSeries12(['Laki-laki', 'Perempuan'], (r) => (r.jenisKelamin === 'P' ? 'Perempuan' : 'Laki-laki')),
        jaminan: buildSeries12(['BPJS Kesehatan', 'UHC / Karawang Sehat', 'Umum', 'Jasa Raharja'], (r) => r.jenisJaminan || 'Lainnya'),
        asal: buildSeries12(['IGD', 'PONEK / VK', 'IBS / Kamar Operasi', 'Rawat Inap (Step-Up)'], (r) => r.asalMasuk || 'IGD'),
        caraKeluar: buildSeries12(
          ['Pindah Ruang Rawat Inap', 'Pulang Sembuh / Perbaikan', 'Dirujuk RS Lain', 'Meninggal < 48 Jam', 'Meninggal >= 48 Jam'],
          (r) => r.caraKeluar
        ),
        jenisInsiden: insidenSeries12,
        sasaranKeselamatan: sasaranSeries12,
        risikoJatuh: jatuhSeries12,
        statusPasien: statusInfSeries12,
        surveilansPpi: ppiSeries12,
        bbl: bblSeries12,
        apgar1: apgar1Series12,
        apgar5: apgar5Series12,
        readmission: readmissionSeries12,
      },
      mutuPelayanan: annualMutuPelayanan,
    },
  };
}
