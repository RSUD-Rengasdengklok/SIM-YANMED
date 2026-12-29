import type { PeriodFilter, RadiologiSurveyIdentifikasiRecord, UserProfile } from './types';
import { formatDmy } from './dateUtils';

export type RadiologiSubTab =
  | 'dashboard'
  | 'transaksi'
  | 'survey_identifikasi'
  | 'laporan'
  | 'master';

export interface RadiologiMenuGuide {
  title: string;
  summary: string;
  steps: string[];
  tips: string;
}

export interface RadiologiSignatories {
  mengetahuiJabatan: string;
  mengetahuiNama: string;
  mengetahuiNip: string;
  pembuatJabatan: string;
  pembuatNama: string;
  pembuatNip: string;
}

export const RAD_DEFAULT_SIGNATORIES: RadiologiSignatories = {
  mengetahuiJabatan: 'Kepala Seksi Pelayanan dan Penunjang Medik',
  mengetahuiNama: 'dr. Dina Sekar',
  mengetahuiNip: 'NIP. 198010012014122002',
  pembuatJabatan: 'Kepala Unit Instalasi Radiologi',
  pembuatNama: 'dr. B Rexy Apriandi Wijaya, Sp.Rad',
  pembuatNip: '',
};

export const RAD_SURVEY_MOMEN_LIST: string[] = [
  'Sebelum Pemasangan Gelang Identitas Pasien',
  'Sebelum Pemberian Obat',
  'Sebelum Pemberian Darah/Produk Darah',
  'Sebelum Mengantarkan Pasien ke Ruang Operasi',
  'Sebelum Pemberian Cairan Intravena',
  'Sebelum Pengambilan Darah/Spesimen',
  'Sebelum Pemberian Diet',
  'Sebelum Melakukan Prosedur Diagnostik dan Terapi',
  'Sebelum Pemeriksaan Pasien',
];

export const RAD_SURVEY_MOMEN_SHORT: string[] = [
  '1. Pasang Gelang',
  '2. Beri Obat',
  '3. Beri Darah',
  '4. Antar Operasi',
  '5. Cairan IV',
  '6. Ambil Spesimen',
  '7. Beri Diet',
  '8. Prosedur Diagnostik',
  '9. Pemeriksaan Pasien',
];

export const RAD_SURVEY_PROFESI_LIST: string[] = [
  'Petugas Radiologi',
  'Dokter',
  'Perawat',
  'Admision',
  'Analis',
  'Apoteker/Asisten',
  'Penyaji',
];

export const RAD_SURVEY_UNIT_LIST: string[] = [
  'Radiologi',
  'Ruang DR-01 (X-Ray)',
  'Ruang CT-Scan',
  'Ruang USG',
  'Portable / Mobile IGD-ICU',
  'Loket Pendaftaran Radiologi',
];

export function evaluateRadSurveyStatus(
  tanyaNama: boolean,
  tanyaTglLahir: boolean,
  metodeVerbal: boolean,
  metodeVisual: boolean
): { catatanVerbalVisual: string; statusKepatuhan: 'Patuh' | 'Tidak Patuh' } {
  const okNama = Boolean(tanyaNama);
  const okTgl = Boolean(tanyaTglLahir);
  const okVerbal = Boolean(metodeVerbal);
  const okVisual = Boolean(metodeVisual);
  let catatanVerbalVisual = 'Tidak Dilakukan';
  if (okVerbal && okVisual) catatanVerbalVisual = 'Verbal & Visual';
  else if (okVerbal) catatanVerbalVisual = 'Verbal';
  else if (okVisual) catatanVerbalVisual = 'Visual';
  const statusKepatuhan = okNama && okTgl && okVerbal && okVisual ? 'Patuh' : 'Tidak Patuh';
  return { catatanVerbalVisual, statusKepatuhan };
}

export function computeRadSurveyPmkpSync(
  records: RadiologiSurveyIdentifikasiRecord[] | undefined,
  year: number,
  month: number
): { numerator: number; denominator: number; hasData: boolean } {
  if (!Array.isArray(records) || records.length === 0) {
    return { numerator: 0, denominator: 0, hasData: false };
  }
  const targetYm = `${year}-${String(month).padStart(2, '0')}`;
  let num = 0;
  let den = 0;
  for (const r of records) {
    const ym = (r.periodeBulan || String(r.tanggalObservasi || '').slice(0, 7)).trim();
    if (ym !== targetYm) continue;
    den++;
    if (r.statusKepatuhan === 'Patuh') num++;
  }
  return { numerator: num, denominator: den, hasData: den > 0 };
}

export function formatRupiah(value: number): string {
  const n = Math.round(Number(value || 0));
  return `Rp ${n.toLocaleString('id-ID')}`;
}

export function formatRupiahCompact(value: number): string {
  const n = Number(value || 0);
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1).replace(/\.0$/, '')} M`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')} jt`;
  if (n >= 1_000) return `${Math.round(n / 1_000)} rb`;
  return String(Math.round(n));
}

/**
 * Hak akses modul khusus Radiologi:
 * Diizinkan untuk SUPER_ADMIN, MANAJEMEN, KA_INSTALASI, dan petugas/kepala unit RAD.
 * Peran MOD secara eksplisit TIDAK diberi akses (walau unitCode === 'ALL').
 */
export function canAccessRadiologiModule(user: UserProfile | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'MOD') return false;
  if (
    user.role === 'SUPER_ADMIN' ||
    user.role === 'MANAJEMEN' ||
    user.role === 'KA_INSTALASI'
  ) {
    return true;
  }
  return user.unitCode === 'RAD';
}

/**
 * Hak akses khusus tab Survey Identifikasi Pasien (INM) Radiologi:
 * Hanya SUPER_ADMIN, MANAJEMEN, KA_INSTALASI, dan KEPALA_UNIT (Koordinator) RAD.
 */
export function canAccessRadiologiSurvey(user: UserProfile | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'MOD') return false;
  if (
    user.role === 'SUPER_ADMIN' ||
    user.role === 'MANAJEMEN' ||
    user.role === 'KA_INSTALASI'
  ) {
    return true;
  }
  return user.role === 'KEPALA_UNIT' && user.unitCode === 'RAD';
}

export const RAD_MENU_GUIDES: Record<RadiologiSubTab, RadiologiMenuGuide> = {
  dashboard: {
    title: 'Panduan Dashboard Analitik, Mutu & Pendapatan Radiologi',
    summary:
      'Pantau tren kunjungan harian, total pendapatan Perda 2025, 2 tabel & 2 grafik Indikator Mutu (Thorax & Reject), 5 grafik bulanan, serta Tabel Rekapan lengkap.',
    steps: [
      'Pilih periode (Bulanan, Triwulan, Tahunan, atau Rentang Kustom) untuk menyaring KPI utama, estimasi pendapatan, dan tahun grafik 12 bulan.',
      'Gunakan tombol Total Harian / Rincian SIF 1–3 pada grafik Tren Kunjungan Harian untuk mendeteksi lonjakan pasien.',
      'Tinjau grafik Tren Pendapatan Bulanan serta rincian Pendapatan per Modalitas & Jenis Jaminan.',
      'Buka tab Tabel Rekapan Bulanan di bagian bawah termasuk tab Pendapatan (Rp) dan Pemeriksaan Aktif.',
    ],
    tips: 'Perhitungan tarif otomatis mengacu pada 260 tindakan resmi Perda Kab. Karawang No. 6 Tahun 2025 lengkap dengan alias untuk transaksi lama.',
  },
  transaksi: {
    title: 'Panduan Pengisian Data & Log Pemeriksaan Radiologi',
    summary:
      'Catat pemeriksaan harian dengan 260 katalog tindakan Perda 2025, input waktu ekspertise 2-tahap, dan pantau mutu Thorax serta reject film.',
    steps: [
      'Klik "+ Input Pemeriksaan" untuk mencatat pasien baru; katalog 260 tindakan dan modalitas otomatis tersinkron dari Master Data.',
      'Saat hasil bacaan Sp.Rad terbit, buka sub-tab "Antrean Ekspertise" lalu klik tombol "Ekspertise" (mendukung lintas tengah malam SIF 3).',
      'Gunakan sub-tab "Monitoring Mutu Thorax" dan "Rekap & Reject Film" untuk evaluasi fokus per indikator.',
    ],
    tips: 'Format tanggal menggunakan dd/mm/yyyy dan jam dalam format 24 jam WIB.',
  },
  survey_identifikasi: {
    title: 'Panduan Survey Identifikasi Pasien (INM-03)',
    summary:
      'Catat observasi kepatuhan identifikasi pasien pada 9 momen PMKP, 7 profesi, dan 6 unit/ruangan Radiologi. Otomatis terakumulasi ke indikator INM-03 & IMPRS-01 di modul PMKP.',
    steps: [
      'Gunakan tombol "Ambil Pasien RAD" pada formulir inline untuk mengisi No. RM dan nama pasien secara cepat dari transaksi terbaru.',
      'Centang satu atau beberapa Momen Identifikasi (multi-momen saat tambah baru) dan atur 4 sakelar Ya/Tidak (Tanya Nama, Tanya Tanggal Lahir, Verbal, Visual).',
      'Status PATUH otomatis diberikan hanya jika keempat kriteria bernilai Ya.',
      'Gunakan tombol CSV INM atau Form PMKP PDF (A4 lanskap) untuk pelaporan komite mutu.',
    ],
    tips: 'Akses tab ini dibatasi khusus Super Admin, Manajemen, Kepala Instalasi, dan Koordinator Unit Radiologi. Identitas pasien otomatis disamarkan saat mode privasi UU PDP aktif.',
  },
  laporan: {
    title: 'Panduan Generator Laporan PDF A4 & PowerPoint (8 Slide)',
    summary:
      'Tinjau pratinjau dokumen formal berkop RSUD Rengasdengklok dan 8 slide presentasi rapat mutu lengkap dengan pendapatan dan editor analisis sebelum mengunduh.',
    steps: [
      'Pilih tipe periode dan rentang waktu di kontrol filter atas.',
      'Edit teks Analisis Mutu & Rekomendasi (1 baris = 1 poin) serta nama/NIP penandatangan bila diperlukan; pratinjau diperbarui secara langsung.',
      'Beralih antara "Pratinjau PDF (A4)" dan "Pratinjau PPTX (8 Slide)" lalu klik Unduh PDF atau Unduh PPTX.',
    ],
    tips: 'Laporan hanya memuat statistik agregat tanpa nama atau No. RM pasien (patuh UU PDP).',
  },
  master: {
    title: 'Panduan Master Data Radiologi, Tarif Perda 2025 & Target Mutu',
    summary:
      'Kelola daftar Dokter DPJP, Radiografer unit RAD, 260 Jenis Pemeriksaan & Tarif Perda Kab. Karawang No. 6 Tahun 2025, Modalitas, serta parameter Target Mutu.',
    steps: [
      'Pilih sub-tab yang ingin dikelola: Dokter DPJP, Radiografer, Pemeriksaan, Modalitas, atau Target Mutu & Rekap.',
      'Klik "Sync Tarif Perda 2025 (260)" pada tab Pemeriksaan untuk memperbarui katalog & tarif secara aman tanpa menghapus data lama.',
      'Gunakan filter Kelompok Tarif untuk meninjau tarif per kategori layanan.',
    ],
    tips: 'Tandai pemeriksaan dengan opsi "Indikator Mutu Foto Thorax" agar otomatis masuk perhitungan waktu tunggu Thorax.',
  },
};

export function getRadiologiPeriodLabel(filter: PeriodFilter): string {
  if (filter.periodeTipe === 'Bulanan') return `Bulan ${filter.periodeBulan}`;
  if (filter.periodeTipe === 'Triwulan') return `Triwulan ${filter.triwulan} Tahun ${filter.tahun}`;
  if (filter.periodeTipe === 'Tahunan') return `Tahun ${filter.tahun}`;
  return `${formatDmy(filter.startDate)} s.d. ${formatDmy(filter.endDate)}`;
}
