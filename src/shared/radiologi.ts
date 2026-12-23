import type { PeriodFilter, UserProfile } from './types';
import { formatDmy } from './dateUtils';

export type RadiologiSubTab = 'dashboard' | 'transaksi' | 'laporan' | 'master';

export interface RadiologiMenuGuide {
  title: string;
  summary: string;
  steps: string[];
  tips: string;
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

export const RAD_MENU_GUIDES: Record<RadiologiSubTab, RadiologiMenuGuide> = {
  dashboard: {
    title: 'Panduan Dashboard Analitik & Indikator Mutu Radiologi',
    summary:
      'Pantau tren kunjungan harian, 2 tabel & 2 grafik Indikator Mutu (Thorax & Reject), 5 grafik bulanan, serta Tabel Rekapan lengkap.',
    steps: [
      'Pilih periode (Bulanan, Triwulan, Tahunan, atau Rentang Kustom) untuk menyaring KPI utama dan tahun grafik 12 bulan.',
      'Gunakan tombol Total Harian / Rincian SIF 1–3 pada grafik Tren Kunjungan Harian untuk mendeteksi lonjakan pasien.',
      'Tinjau 2 tabel Laporan Indikator Mutu (Thorax >= target dan Reject <= batas maks) dengan status TERCAPAI dan EVALUASI.',
      'Buka tab Tabel Rekapan Bulanan di bagian bawah untuk membaca angka mentah Januari–Desember per kategori.',
    ],
    tips: 'Seluruh angka dihitung real-time langsung dari data transaksi unit RAD yang tersimpan di SIM-YANMED.',
  },
  transaksi: {
    title: 'Panduan Pengisian Data & Log Pemeriksaan Radiologi',
    summary:
      'Catat pemeriksaan harian dengan 146 katalog tindakan, input waktu ekspertise 2-tahap, dan pantau mutu Thorax serta reject film.',
    steps: [
      'Klik "+ Input Pemeriksaan" untuk mencatat pasien baru; katalog 146 tindakan dan modalitas otomatis tersinkron dari Master Data.',
      'Saat hasil bacaan Sp.Rad terbit, buka sub-tab "Antrean Ekspertise" lalu klik tombol "Ekspertise" (mendukung lintas tengah malam SIF 3).',
      'Gunakan sub-tab "Monitoring Mutu Thorax" dan "Rekap & Reject Film" untuk evaluasi fokus per indikator.',
    ],
    tips: 'Format tanggal menggunakan dd/mm/yyyy dan jam dalam format 24 jam WIB.',
  },
  laporan: {
    title: 'Panduan Generator Laporan PDF A4 & PowerPoint (8 Slide)',
    summary:
      'Tinjau pratinjau dokumen formal berkop RSUD Rengasdengklok dan 8 slide presentasi rapat mutu sebelum mengunduh.',
    steps: [
      'Pilih tipe periode dan rentang waktu di kontrol filter atas.',
      'Beralih antara "Pratinjau PDF (A4)" dan "Pratinjau PPTX (8 Slide)" untuk memeriksa isi laporan.',
      'Klik Unduh PDF atau Unduh PPTX; setiap unduhan otomatis tercatat di Riwayat Generate Laporan.',
    ],
    tips: 'Laporan hanya memuat statistik agregat tanpa nama atau No. RM pasien (patuh UU PDP).',
  },
  master: {
    title: 'Panduan Master Data Radiologi & Target Mutu',
    summary:
      'Kelola daftar Dokter DPJP, Radiografer unit RAD, 146 Jenis Pemeriksaan, Modalitas & Ruangan, serta parameter Target Mutu.',
    steps: [
      'Pilih sub-tab yang ingin dikelola: Dokter DPJP, Radiografer, Pemeriksaan, Modalitas, atau Target Mutu & Rekap.',
      'Gunakan formulir di atas tabel untuk menambah data baru atau klik "Edit" pada baris untuk memperbarui.',
      'Setiap perubahan langsung menyinkron ke formulir Input Pemeriksaan dan seluruh modul RSUD.',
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
