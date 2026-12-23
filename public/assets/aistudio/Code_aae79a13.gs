/**
 * ============================================================================
 * SIM-IBS | RSUD RENGASDENGKLOK — GOOGLE APPS SCRIPT BACKEND (Code.gs)
 * ============================================================================
 * Berbasis Struktur Data Resmi:
 *   09. DATA UTILITAS & PENILAIAN MUTU IBS 2025
 *   Standar 10 Indikator Mutu IBS & Laporan Bulanan IBS RSUD Rengasdengklok 2025
 *
 * Fitur Lengkap (Single-File Backend — Siap Copy-Paste):
 *   1. SetupDB (initDatabaseIBS): 8 Sheet Resmi IBS + Sheet ROLE_PERMISSIONS
 *   2. Autentikasi & Hak Akses Granular per Role (dapat diklik/centang dari UI)
 *   3. CRUD Lengkap Operasi (LockService, lintas tengah malam, auto-sinkron OK)
 *   4. Engine 10 Indikator Mutu IBS 2025 + Logika Anti-Bug TDD (Valid Nihil)
 *   5. History Operasi, 7 Format Rekap Resmi (22 Item KSM) & Log Validasi INM
 *   6. Kepatuhan Tutup Shift, Cek Lingkungan OK & 6 SKP, SDM & Permasalahan/RTL
 *   7. Otomatisasi Pengingat Shift (Email/Telegram), Rekap 23:55 & Dummy Data TDD
 * ============================================================================
 */

var IBS_TZ = 'Asia/Jakarta';
var TELEGRAM_BOT_TOKEN = 'ISI_BOT_TOKEN_TELEGRAM_ANDA';
var TELEGRAM_CHAT_ID = 'ISI_CHAT_ID_GRUP_IBS_ANDA';
var EMAIL_NOTIF_IBS = ''; // Opsional: isi email Koordinator / Ka. Instalasi IBS

var SHEET_NAMES = {
  TRX: 'TRX_OPERASI_IBS',
  SENSUS: 'SENSUS_SHIFT_IBS',
  LINGKUNGAN: 'LOG_LINGKUNGAN_SKP_IBS',
  SDM_KENDALA: 'LOG_SDM_KENDALA_IBS',
  KAMAR_OK: 'MASTER_KAMAR_OK',
  TINDAKAN: 'MASTER_TINDAKAN_ICD',
  REFERENSI: 'MASTER_REFERENSI',
  USERS: 'USERS_PETUGAS',
  ROLE_PERMISSIONS: 'ROLE_PERMISSIONS'
};

var FEATURE_KEYS = [
  'menu_dashboard',
  'menu_live_ok',
  'menu_history',
  'menu_compliance',
  'menu_reports',
  'menu_master_data',
  'menu_access_control',
  'act_input_operasi',
  'act_edit_operasi',
  'act_delete_operasi',
  'act_update_ok',
  'act_tutup_shift',
  'act_lingkungan_skp',
  'act_manage_sdm_rtl',
  'act_export_report'
];

var TRX_HEADERS = [
  'ID_Operasi', 'Timestamp_Input', 'Tgl_Daftar_Rencana', 'Tgl_Operasi',
  'Periode_Bulan', 'Periode_Triwulan', 'Tahun', 'SIF_Pelaksanaan', 'Petugas_Input',
  'No_RM', 'Nama_Pasien', 'NIK', 'Jenis_Kelamin', 'Tanggal_Lahir', 'Usia_Thn',
  'Kategori_Usia', 'Ruangan_Asal', 'Cara_Bayar', 'Kamar_OK', 'KSM_SMF',
  'Sifat_Operasi', 'Is_SC_Emergensi_Kat1', 'Status_Infeksi', 'Klasifikasi_Luka',
  'Golongan_Operasi', 'Jenis_Anestesi', 'Dokter_Operator', 'Dokter_Anestesi',
  'Dokter_Anak_Standby', 'Perawat_Instrumen', 'Perawat_Sirkuler', 'Penata_Anestesi',
  'Kode_ICD10', 'Diagnosis_Pre_Op', 'Diagnosis_Post_Op', 'Kesesuaian_Diag_Pre_Post',
  'Nama_Tindakan_Operasi', 'Pemeriksaan_PA', 'Jam_Jadwal_Rencana',
  'Jam_Keputusan_Cito_T1', 'Jam_Masuk_Holding', 'Jam_Masuk_OK', 'Jam_Mulai_Anestesi',
  'Jam_Insisi_Mulai_T2', 'Jam_Selesai_Op', 'Jam_Keluar_PACU',
  'Waktu_Tunggu_Elektif_Hari', 'Durasi_Tanggap_SC_Cito_Menit',
  'Keterlambatan_Mulai_Menit', 'Durasi_Operasi_Menit', 'Durasi_PACU_Menit',
  'Status_Pelaksanaan', 'Is_Ditunda_Lebih_1Jam', 'Kategori_Alasan_Tunda_Batal',
  'Alasan_Detail_Tunda_Batal', 'Betul_Pasien_Identitas', 'Site_Marking_Betul_Sayatan',
  'Checklist_Sign_In', 'Checklist_Time_Out', 'Checklist_Sign_Out',
  'Status_SSC_Lengkap', 'Jenis_Skor_PACU', 'Nilai_Skor_PACU',
  'Ketepatan_Penilaian_Aldrette', 'Insiden_Salah_Sisi', 'Insiden_Salah_Tindakan',
  'Insiden_Tertinggal_Instrumen', 'Insiden_Tertinggal_Kassa_BendaAsing',
  'Komplikasi_Anestesi', 'Tujuan_Pasca_Op', 'Meninggal_Meja_Op', 'Catatan_Klinis'
];

var SENSUS_HEADERS = [
  'ID_Sensus', 'Tanggal', 'Periode_Bulan', 'Periode_Triwulan', 'Tahun', 'SIF',
  'Petugas_PJ', 'Total_Op_Terlaksana', 'Op_Elektif', 'Op_Cito_JamKerja',
  'Op_Cito_LuarJam', 'Op_Ditunda', 'Op_Dibatalkan', 'Status_Konfirmasi',
  'Catatan_Operan', 'Timestamp_Konfirmasi'
];

var LINGKUNGAN_HEADERS = [
  'ID_Log', 'Tanggal', 'Periode_Bulan', 'Periode_Triwulan', 'Tahun', 'SIF',
  'Kamar_OK', 'Suhu_OK_C', 'Kelembapan_Persen', 'Status_Suhu_Kelembapan',
  'Cek_HEPA_Tekanan', 'Cek_Mesin_Anestesi', 'Cek_Crash_Cart',
  'Status_Dekontaminasi_Kultur', 'SKP1_Identifikasi_Num', 'SKP1_Identifikasi_Denum',
  'SKP2_Komunikasi_Num', 'SKP2_Komunikasi_Denum', 'SKP3_HighAlert_Num',
  'SKP3_HighAlert_Denum', 'SKP4_TepatLokasiOp_Num', 'SKP4_TepatLokasiOp_Denum',
  'SKP5_HandHygiene_Num', 'SKP5_HandHygiene_Denum', 'SKP6_CegahJatuh_Num',
  'SKP6_CegahJatuh_Denum', 'Petugas_Input'
];

var SDM_KENDALA_HEADERS = [
  'ID_Record', 'Timestamp', 'Tipe_Record', 'Periode_Bulan', 'Tahun', 'Pembuat',
  'Nama_Atau_Masalah', 'Jabatan_Atau_Kategori', 'Hari_Kerja', 'Sakit', 'Izin',
  'Alpa', 'Cuti', 'Keterlambatan', 'Jml_Operasi_Atau_Upaya',
  'Dinas_Cito_LuarJam', 'Jaga_OnCall_Atau_TargetWaktu', 'Status_RTL'
];

var KAMAR_OK_HEADERS = [
  'Kode_OK', 'Nama_OK', 'Tipe_Layanan', 'Status_Aktif',
  'Status_OK_Saat_Ini', 'ID_Operasi_Aktif', 'Catatan_OK'
];

var TINDAKAN_HEADERS = [
  'Kode_Tindakan', 'Nama_Tindakan', 'KSM_SMF', 'Default_Golongan',
  'Default_Luka', 'Default_ICD10', 'Default_Diagnosis'
];

var REFERENSI_HEADERS = ['Kategori', 'Kode', 'Nilai', 'Sub_Info'];

var USERS_HEADERS = ['Username', 'PIN', 'Nama_Lengkap', 'Jabatan', 'Role', 'Status_Aktif'];

var ROLE_PERM_HEADERS = ['Role'].concat(FEATURE_KEYS);

// ============================================================================
// 1. MENU SPREADSHEET & WEB APP ENTRYPOINT
// ============================================================================

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('SIM-IBS RSUD')
    .addItem('1. Inisialisasi Database (9 Sheet)', 'initDatabaseIBS')
    .addItem('2. Generate Data Dummy & Uji TDD', 'generateDummyDataIBS')
    .addItem('3. Pasang Trigger Pengingat Otomatis', 'pasangTriggerIBSOtomatis')
    .addToUi();
}

function doGet(e) {
  var tpl = HtmlService.createTemplateFromFile('Index');
  return tpl.evaluate()
    .setTitle('SIM-IBS | RSUD RENGASDENGKLOK')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

// ============================================================================
// 2. SETUP DATABASE (8 SHEET RESMI + ROLE_PERMISSIONS)
// ============================================================================

function initDatabaseIBS() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var created = [];

  ensureSheet_(ss, SHEET_NAMES.TRX, TRX_HEADERS, null, created);
  ensureSheet_(ss, SHEET_NAMES.SENSUS, SENSUS_HEADERS, null, created);
  ensureSheet_(ss, SHEET_NAMES.LINGKUNGAN, LINGKUNGAN_HEADERS, null, created);
  ensureSheet_(ss, SHEET_NAMES.SDM_KENDALA, SDM_KENDALA_HEADERS, null, created);

  ensureSheet_(ss, SHEET_NAMES.KAMAR_OK, KAMAR_OK_HEADERS, [
    ['OK-1', 'Kamar Operasi 1 (Bedah Sentral I)', 'Mayor / Umum / Obgyn', true, 'READY', '', 'HVAC HEPA Aktif (19-24 C, 40-60%)'],
    ['OK-2', 'Kamar Operasi 2 (Bedah Sentral II)', 'Minor / Umum / Obgyn / Cito', true, 'READY', '', 'Siap Elektif & Cito Paralel'],
    ['OK-3', 'Kamar Operasi 3 (Ekspansi)', 'Cadangan / Spesialistik', false, 'READY', '', 'Non-aktif default, aktifkan bila perlu']
  ], created);

  ensureSheet_(ss, SHEET_NAMES.TINDAKAN, TINDAKAN_HEADERS, getDefaultMasterTindakan_(), created);
  ensureSheet_(ss, SHEET_NAMES.REFERENSI, REFERENSI_HEADERS, getDefaultMasterReferensi_(), created);
  ensureSheet_(ss, SHEET_NAMES.USERS, USERS_HEADERS, getDefaultUsers_(), created);
  ensureSheet_(ss, SHEET_NAMES.ROLE_PERMISSIONS, ROLE_PERM_HEADERS, getDefaultRolePermissions_(), created);

  return {
    success: true,
    message: 'Database SIM-IBS RSUD Rengasdengklok siap (' + Object.keys(SHEET_NAMES).length + ' sheet terverifikasi).',
    createdSheets: created
  };
}

function ensureSheet_(ss, name, headers, seedRows, createdTracker) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    createdTracker.push(name);
  }

  var lastRow = sheet.getLastRow();
  if (lastRow === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    styleHeaderRow_(sheet, headers.length);
    if (seedRows && seedRows.length > 0) {
      sheet.getRange(2, 1, seedRows.length, headers.length).setValues(seedRows);
    }
    sheet.setFrozenRows(1);
    autoResizeSafe_(sheet, headers.length);
  } else {
    // Pastikan header baris 1 terformat rapih tanpa menimpa data yang sudah ada
    styleHeaderRow_(sheet, Math.min(sheet.getLastColumn(), headers.length));
    if (lastRow === 1 && seedRows && seedRows.length > 0) {
      sheet.getRange(2, 1, seedRows.length, headers.length).setValues(seedRows);
    }
  }
  return sheet;
}

function styleHeaderRow_(sheet, numCols) {
  if (numCols <= 0) return;
  var range = sheet.getRange(1, 1, 1, numCols);
  range.setBackground('#059669')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold')
    .setVerticalAlignment('middle')
    .setWrap(true);
  sheet.setRowHeight(1, 32);
}

function autoResizeSafe_(sheet, numCols) {
  try {
    sheet.autoResizeColumns(1, Math.min(numCols, 25));
  } catch (e) {
    // Abaikan jika terlalu banyak kolom
  }
}

function getDefaultMasterTindakan_() {
  return [
    ['TND-001', 'Sectio Caesarea (SC) Transperitonealis Profunda', 'Bedah Kebidanan', 'Operasi Besar', 'Operasi Bersih Tercemar', 'O82', 'Persalinan dengan Sectio Caesarea'],
    ['TND-002', 'Sectio Caesarea (SC) + MOW (Tubektomi)', 'Bedah Kebidanan', 'Operasi Besar', 'Operasi Bersih Tercemar', 'O82.1', 'SC Emergensi / Elektif + Kontrasepsi Mantap'],
    ['TND-003', 'Kistektomi Ovarium / Salpingo-Ooforektomi', 'Bedah Kebidanan', 'Operasi Besar', 'Operasi Bersih', 'D27', 'Kista Ovarium'],
    ['TND-004', 'Laparotomi Kehamilan Ektopik Terganggu (KET)', 'Bedah Kebidanan', 'Operasi Besar', 'Operasi Bersih Tercemar', 'O00.1', 'Kehamilan Ektopik Terganggu'],
    ['TND-005', 'Histerektomi Abdominal Total / Subtotal', 'Bedah Kebidanan', 'Operasi Khusus', 'Operasi Bersih Tercemar', 'D25.9', 'Mioma Uteri / Perdarahan Uterus Abnormal'],
    ['TND-006', 'Kuretase Diagnostik / Evakuasi Abortus Inkomplit', 'Bedah Kebidanan', 'Operasi Sedang', 'Operasi Bersih Tercemar', 'O06.4', 'Abortus Inkomplit / Blighted Ovum'],
    ['TND-007', 'Repair Ruptur Perineum Grade III / IV', 'Bedah Kebidanan', 'Operasi Sedang', 'Operasi Tercemar', 'O70.2', 'Ruptur Perineum Berat Pascapersalinan'],
    ['TND-008', 'Marsupialisasi Kista Bartholin', 'Bedah Kebidanan', 'Operasi Kecil', 'Operasi Tercemar', 'N75.0', 'Kista / Abses Kelenjar Bartholin'],
    ['TND-009', 'Miomektomi Abdominal', 'Bedah Kebidanan', 'Operasi Besar', 'Operasi Bersih', 'D25.1', 'Mioma Uteri Intramural'],
    ['TND-010', 'Eksterpasi Polip Serviks / Endometrium', 'Bedah Kebidanan', 'Operasi Kecil', 'Operasi Bersih Tercemar', 'N84.1', 'Polip Serviks'],
    ['TND-011', 'Apendektomi Terbuka (Appendicitis Akut)', 'Bedah Umum', 'Operasi Sedang', 'Operasi Bersih Tercemar', 'K35.8', 'Apendisitis Akut'],
    ['TND-012', 'Apendektomi Perforata + Laparotomi Pencucian', 'Bedah Umum', 'Operasi Besar', 'Operasi Kotor', 'K35.2', 'Apendisitis Perforata dengan Peritonitis'],
    ['TND-013', 'Herniotomi & Herniorafi (Mesh / Lichtenstein)', 'Bedah Umum', 'Operasi Sedang', 'Operasi Bersih', 'K40.9', 'Hernia Inguinalis Lateralis Reponibilis'],
    ['TND-014', 'Herniotomi Inkarserata / Strangulata', 'Bedah Umum', 'Operasi Besar', 'Operasi Tercemar', 'K40.3', 'Hernia Inguinalis Inkarserata'],
    ['TND-015', 'Hemoroidektomi (Milligan-Morgan)', 'Bedah Umum', 'Operasi Sedang', 'Operasi Tercemar', 'K64.3', 'Hemoroid Interna Grade III/IV'],
    ['TND-016', 'Eksisi Lipoma / Soft Tissue Tumor (STT)', 'Bedah Umum', 'Operasi Kecil', 'Operasi Bersih', 'D17.9', 'Lipoma / Tumor Jaringan Lunak'],
    ['TND-017', 'Eksisi Fibroadenoma Mammae (FAM)', 'Bedah Umum', 'Operasi Sedang', 'Operasi Bersih', 'D24', 'Fibroadenoma Mammae'],
    ['TND-018', 'Insisi dan Drainase Abses (Perianal / Gluteus / Mammae)', 'Bedah Umum', 'Operasi Kecil', 'Operasi Kotor', 'L02.9', 'Abses Kutis / Subkutis'],
    ['TND-019', 'Debridement Ulkus Diabetikum / Gangren Pedis', 'Bedah Umum', 'Operasi Sedang', 'Operasi Kotor', 'E11.5', 'Ulkus Diabetikum Terinfeksi'],
    ['TND-020', 'Laparotomi Eksplorasi (Ileus / Peritonitis / Trauma)', 'Bedah Umum', 'Operasi Khusus', 'Operasi Kotor', 'K65.0', 'Peritonitis Generalisata / Ileus Obstruktif'],
    ['TND-021', 'Fistulektomi / Fistulotomi Perianal', 'Bedah Umum', 'Operasi Sedang', 'Operasi Tercemar', 'K60.3', 'Fistula Ani'],
    ['TND-022', 'Eksisi Kista Ateroma / Ganglion', 'Bedah Umum', 'Operasi Kecil', 'Operasi Bersih', 'L72.1', 'Kista Epidermoid / Ganglion'],
    ['TND-023', 'Sirkumsisi dengan Penyulit (Fimosis / Parafimosis)', 'Bedah Umum', 'Operasi Kecil', 'Operasi Bersih', 'N47.1', 'Fimosis / Parafimosis'],
    ['TND-024', 'Amputasi Digiti / Transmetatarsal (Gangren)', 'Bedah Umum', 'Operasi Sedang', 'Operasi Kotor', 'I96', 'Gangren Digiti Pedis'],
    ['TND-025', 'Repair Vulnus Laceratum Luas / Eksplorasi Tendon', 'Bedah Umum', 'Operasi Sedang', 'Operasi Tercemar', 'T14.1', 'Vulnus Laceratum Ekstremitas']
  ];
}

function getDefaultMasterReferensi_() {
  return [
    // KSM / SMF
    ['KSM', 'KSM-01', 'Bedah Umum', 'SMF Bedah Umum'],
    ['KSM', 'KSM-02', 'Bedah Kebidanan', 'SMF Obstetri & Ginekologi (Obgyn)'],
    ['KSM', 'KSM-03', 'Bedah Ortopedi', 'Ekspansi Layanan'],
    ['KSM', 'KSM-04', 'Bedah THT', 'Ekspansi Layanan'],
    ['KSM', 'KSM-05', 'Bedah Mata', 'Ekspansi Layanan'],
    ['KSM', 'KSM-06', 'Bedah Urologi', 'Ekspansi Layanan'],
    ['KSM', 'KSM-07', 'Bedah Mulut', 'Ekspansi Layanan'],

    // Dokter Spesialis RSUD Rengasdengklok (2025)
    ['DOKTER_OPERATOR', 'DR-01', 'dr. Ditto Rudifar Pribadi, Sp.B', 'Bedah Umum'],
    ['DOKTER_OPERATOR', 'DR-02', 'dr. Yandi Jayaprana, Sp.OG', 'Bedah Kebidanan'],
    ['DOKTER_OPERATOR', 'DR-03', 'dr. Jeffri Syahputra, Sp.OG', 'Bedah Kebidanan'],
    ['DOKTER_ANESTESI', 'AN-01', 'dr. M. Husain, Sp.An', 'Anestesiologi'],
    ['DOKTER_ANAK', 'PA-01', 'dr. Nia Kaniasari Definingsih, Sp.A', 'Dokter Anak Standby'],
    ['DOKTER_ANAK', 'PA-02', 'dr. Erick Kristianto Adityatama, Sp.A', 'Dokter Anak Standby'],

    // 10 SDM IBS Resmi 2025
    ['SDM_IBS', 'SDM-01', 'Asep Saepudin, S.Kep., Ners', 'Ka. Inst | Ners | NIP 197709112005011005'],
    ['SDM_IBS', 'SDM-02', 'Sudali Dayu, S.Kep., Ners', 'PJ Perawat Bedah | Ners'],
    ['SDM_IBS', 'SDM-03', 'Tia Ariesta Afrilia, S.Kep., Ners', 'PJ Perawat Bedah | Ners'],
    ['SDM_IBS', 'SDM-04', 'Nugi Aprilliana Subandar, A.Md.Kep', 'Perawat Bedah | DIII'],
    ['SDM_IBS', 'SDM-05', 'Siti Aisah Hermawan, A.Md.Kep', 'Perawat Bedah | DIII'],
    ['SDM_IBS', 'SDM-06', 'Cahyudin, A.Md.Kep', 'Perawat Bedah | DIII'],
    ['SDM_IBS', 'SDM-07', 'Gina Aprilia, A.Md.Kep', 'Perawat Bedah | DIII'],
    ['SDM_IBS', 'SDM-08', 'Andini Nur Maslahatunnisa, A.Md.Kep', 'Perawat Bedah | DIII'],
    ['SDM_IBS', 'SDM-09', 'Sistri Wiladinata, S.Kep., Ners', 'Perawat Bedah | Ners'],
    ['SDM_IBS', 'SDM-10', 'Zulia Nurfauziah, S.Tr.Kes', 'PJ Penata Anestesi | DIV'],

    // Sifat Operasi
    ['SIFAT_OPERASI', 'SFT-01', 'Elektif', 'Terjadwal (Senin-Jumat 08:00-16:00)'],
    ['SIFAT_OPERASI', 'SFT-02', 'Cito (Dalam Jam Kerja)', 'Darurat pada jam kerja reguler'],
    ['SIFAT_OPERASI', 'SFT-03', 'Cito (Di Luar Jam Kerja / On-Call)', 'Darurat luar jam kerja / piket On-Call'],
    ['SIFAT_OPERASI', 'SFT-04', 'ODCS', 'One Day Care Surgery'],

    // Status Infeksi
    ['STATUS_INFEKSI', 'INF-01', 'Non-Infeksius', 'Kasus standar non-infeksius'],
    ['STATUS_INFEKSI', 'INF-02', 'Infeksius', 'Kasus menular / dekontaminasi khusus'],

    // Klasifikasi Luka
    ['KLASIFIKASI_LUKA', 'LK-01', 'Operasi Bersih', 'Clean'],
    ['KLASIFIKASI_LUKA', 'LK-02', 'Operasi Bersih Tercemar', 'Clean-Contaminated'],
    ['KLASIFIKASI_LUKA', 'LK-03', 'Operasi Tercemar', 'Contaminated'],
    ['KLASIFIKASI_LUKA', 'LK-04', 'Operasi Kotor', 'Dirty / Infected'],

    // Golongan Operasi (Perbup Karawang No. 6/2025)
    ['GOLONGAN_OPERASI', 'GOL-01', 'Operasi Kecil', 'Perbup Karawang No. 6/2025'],
    ['GOLONGAN_OPERASI', 'GOL-02', 'Operasi Sedang', 'Perbup Karawang No. 6/2025'],
    ['GOLONGAN_OPERASI', 'GOL-03', 'Operasi Besar', 'Perbup Karawang No. 6/2025'],
    ['GOLONGAN_OPERASI', 'GOL-04', 'Operasi Khusus', 'Perbup Karawang No. 6/2025'],

    // Jenis Anestesi
    ['JENIS_ANESTESI', 'ANS-01', 'Anestesi Umum (General)', 'GA / TIVA / Inhalasi'],
    ['JENIS_ANESTESI', 'ANS-02', 'Anestesi Regional', 'Spinal / Epidural / Blok'],
    ['JENIS_ANESTESI', 'ANS-03', 'Anestesi Lokal', 'Infiltrasi Lokal'],
    ['JENIS_ANESTESI', 'ANS-04', 'Anestesi Konversi', 'Regional ke Umum'],

    // Cara Bayar / Jaminan
    ['CARA_BAYAR', 'CB-01', 'BPJS Kesehatan', 'Jaminan Kesehatan Nasional / BPJS'],
    ['CARA_BAYAR', 'CB-02', 'UHC', 'Universal Health Coverage / Karawang Sehat'],
    ['CARA_BAYAR', 'CB-03', 'Umum', 'Biaya Pribadi / Tunai'],
    ['CARA_BAYAR', 'CB-04', 'Asuransi', 'Asuransi Kesehatan Swasta / Komersial'],
    ['CARA_BAYAR', 'CB-05', 'Perusahaan', 'Jaminan Perusahaan / Rekanan'],
    ['CARA_BAYAR', 'CB-06', 'Jaminan', 'Jaminan Lainnya / Program Pemerintah'],

    // Ruangan Asal Pasien (Transfer / Booking Operasi)
    ['RUANGAN_ASAL', 'RG-01', 'IGD', 'Instalasi Gawat Darurat'],
    ['RUANGAN_ASAL', 'RG-02', 'Rawat Jalan', 'Poliklinik / Rawat Jalan'],
    ['RUANGAN_ASAL', 'RG-03', 'Ranap Fatmawati', 'Ruang Rawat Inap Fatmawati'],
    ['RUANGAN_ASAL', 'RG-04', 'Ranap Sutan Syahrir', 'Ruang Rawat Inap Sutan Syahrir'],
    ['RUANGAN_ASAL', 'RG-05', 'Ranap M. Hatta', 'Ruang Rawat Inap M. Hatta'],
    ['RUANGAN_ASAL', 'RG-06', 'Ranap Soekarni', 'Ruang Rawat Inap Soekarni'],
    ['RUANGAN_ASAL', 'RG-07', 'Ranap Soekarno', 'Ruang Rawat Inap Soekarno'],
    ['RUANGAN_ASAL', 'RG-08', 'VK', 'Kamar Bersalin / VK'],
    ['RUANGAN_ASAL', 'RG-09', 'ICU', 'Intensive Care Unit'],
    ['RUANGAN_ASAL', 'RG-10', 'PICU', 'Pediatric Intensive Care Unit'],
    ['RUANGAN_ASAL', 'RG-11', 'NICU', 'Neonatal Intensive Care Unit'],
    ['RUANGAN_ASAL', 'RG-12', 'Perina', 'Perinatologi'],
    ['RUANGAN_ASAL', 'RG-13', 'Ponek', 'Pelayanan Obstetri Neonatal Emergensi Komprehensif'],

    // Cara Keluar / Tujuan Pasca-Operasi dari IBS
    ['TUJUAN_PASCA_OP', 'TJ-01', 'ODC (One Day Care)', 'Pulang Langsung / One Day Care'],
    ['TUJUAN_PASCA_OP', 'TJ-02', 'Ranap Soekarno', 'Transfer ke Ruang Rawat Inap Soekarno'],
    ['TUJUAN_PASCA_OP', 'TJ-03', 'Ranap M. Hatta', 'Transfer ke Ruang Rawat Inap M. Hatta'],
    ['TUJUAN_PASCA_OP', 'TJ-04', 'Ranap Sutan Syahrir', 'Transfer ke Ruang Rawat Inap Sutan Syahrir'],
    ['TUJUAN_PASCA_OP', 'TJ-05', 'Ranap Fatmawati', 'Transfer ke Ruang Rawat Inap Fatmawati'],
    ['TUJUAN_PASCA_OP', 'TJ-06', 'Ranap Soekarni', 'Transfer ke Ruang Rawat Inap Soekarni'],
    ['TUJUAN_PASCA_OP', 'TJ-07', 'IGD', 'Transfer ke Instalasi Gawat Darurat'],
    ['TUJUAN_PASCA_OP', 'TJ-08', 'Perinatologi', 'Transfer ke Ruang Perinatologi'],
    ['TUJUAN_PASCA_OP', 'TJ-09', 'PICU', 'Transfer ke Ruang PICU'],
    ['TUJUAN_PASCA_OP', 'TJ-10', 'NICU', 'Transfer ke Ruang NICU'],
    ['TUJUAN_PASCA_OP', 'TJ-11', 'ICU', 'Transfer ke Ruang ICU'],
    ['TUJUAN_PASCA_OP', 'TJ-12', 'HCU', 'Transfer ke Ruang HCU'],
    ['TUJUAN_PASCA_OP', 'TJ-13', 'IBS', 'Observasi / Penanganan Lanjutan di IBS'],
    ['TUJUAN_PASCA_OP', 'TJ-14', 'Meninggal', 'Pasien Meninggal'],

    // Alasan Penundaan / Pembatalan
    ['ALASAN_TUNDA_BATAL', 'AL-01', 'Kondisi Klinis Pasien Tidak Stabil / Belum Puasa', 'Faktor Pasien'],
    ['ALASAN_TUNDA_BATAL', 'AL-02', 'Permintaan / Penolakan Pasien atau Keluarga', 'Faktor Pasien'],
    ['ALASAN_TUNDA_BATAL', 'AL-03', 'Keterlambatan / Jadwal Dokter Operator', 'Faktor Operator'],
    ['ALASAN_TUNDA_BATAL', 'AL-04', 'Keterlambatan / Clearance Dokter Anestesi', 'Faktor Anestesi'],
    ['ALASAN_TUNDA_BATAL', 'AL-05', 'Ketersediaan Darah / Penunjang / Administrasi', 'Faktor Penunjang'],
    ['ALASAN_TUNDA_BATAL', 'AL-06', 'Ketersediaan Kamar OK / Instrumen / Alkes', 'Faktor Sarana'],
    ['ALASAN_TUNDA_BATAL', 'AL-07', 'Prioritas Kasus Cito Darurat', 'Faktor Operasional'],

    // Target 10 Indikator Mutu Resmi IBS 2025 & Lingkungan OK
    ['TARGET_MUTU', 'Target_SC_Cito_Menit', '30', 'Menit maksimal (T2-T1)'],
    ['TARGET_MUTU', 'Target_SC_Cito_Persen', '80', 'Minimal 80%'],
    ['TARGET_MUTU', 'Target_Penundaan_Max_Persen', '5', 'Maksimal 5%'],
    ['TARGET_MUTU', 'Target_Tunggu_Elektif_Hari', '2', 'Maksimal 2 hari'],
    ['TARGET_MUTU', 'Target_Tunggu_Elektif_Persen', '100', 'Target 100%'],
    ['TARGET_MUTU', 'Target_SSC_Persen', '100', 'Target 100%'],
    ['TARGET_MUTU', 'Target_Aldrette_Persen', '100', 'Target 100%'],
    ['TARGET_MUTU', 'Target_BebasBendaAsing_Persen', '100', 'Target 100%'],
    ['TARGET_MUTU', 'Target_KematianMejaOp_Max', '0', 'Target 0%'],
    ['TARGET_MUTU', 'Target_TidakSalahSisi_Persen', '100', 'Target 100%'],
    ['TARGET_MUTU', 'Target_TidakSalahTindakan_Persen', '100', 'Target 100%'],
    ['TARGET_MUTU', 'Target_SiteMarking_Persen', '100', 'Target 100%'],
    ['TARGET_MUTU', 'Suhu_OK_Min', '19', 'Derajat Celsius'],
    ['TARGET_MUTU', 'Suhu_OK_Max', '24', 'Derajat Celsius'],
    ['TARGET_MUTU', 'Lembap_OK_Min', '40', 'Persen RH'],
    ['TARGET_MUTU', 'Lembap_OK_Max', '60', 'Persen RH']
  ];
}

function getDefaultUsers_() {
  return [
    ['superadmin', '999999', 'Super Admin SIM-IBS', 'Super Admin Sistem', 'SUPER_ADMIN', true],
    ['ka_inst_ibs', '112233', 'Asep Saepudin, S.Kep., Ners', 'Kepala Instalasi IBS', 'KEPALA_INSTALASI', true],
    ['koord_ibs', '123456', 'Koordinator / IPCLN IBS', 'Koordinator IBS / IPCLN', 'KOORDINATOR_IBS', true],
    ['pj_bedah', '111111', 'Sudali Dayu, S.Kep., Ners', 'PJ Perawat Bedah', 'PJ_SHIFT_IBS', true],
    ['pj_anestesi', '111111', 'Zulia Nurfauziah, S.Tr.Kes', 'PJ Penata Anestesi', 'PJ_SHIFT_IBS', true],
    ['perawat_ok', '000000', 'Perawat Jaga Kamar Operasi IBS', 'Perawat Bedah / Anestesi', 'PERAWAT_OK', true],
    ['mod_mpp', '222222', 'MOD / MPP RSUD Rengasdengklok', 'MOD / MPP', 'MOD_MPP', true],
    ['manajemen', '333333', 'Manajemen / Yanmed / PMKP RSUD', 'Manajemen RSUD', 'MANAJEMEN', true]
  ];
}

function getDefaultRolePermissions_() {
  // Urutan kolom: Role, menu_dashboard, menu_live_ok, menu_history, menu_compliance, menu_reports, menu_master_data, menu_access_control,
  // act_input_operasi, act_edit_operasi, act_delete_operasi, act_update_ok, act_tutup_shift, act_lingkungan_skp, act_manage_sdm_rtl, act_export_report
  return [
    ['SUPER_ADMIN',      true, true, true, true, true, true,  true,  true,  true,  true,  true,  true,  true,  true,  true],
    ['KEPALA_INSTALASI', true, true, true, true, true, true,  true,  true,  true,  true,  true,  true,  true,  true,  true],
    ['KOORDINATOR_IBS',  true, true, true, true, true, true,  false, true,  true,  false, true,  true,  true,  true,  true],
    ['PJ_SHIFT_IBS',     true, true, true, true, true, false, false, true,  true,  false, true,  true,  true,  true,  true],
    ['PERAWAT_OK',       true, true, true, true, true, false, false, true,  true,  false, true,  true,  true,  false, true],
    ['MOD_MPP',          true, true, true, true, true, false, false, false, false, false, false, false, false, true,  true],
    ['MANAJEMEN',        true, true, true, true, true, false, false, false, false, false, false, false, false, false, true]
  ];
}

// ============================================================================
// 3. HELPER DATABASE, KONVERSI TANGGAL & RBAC DINAMIS
// ============================================================================

function getSheet_(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    initDatabaseIBS();
    sh = ss.getSheetByName(name);
  }
  return sh;
}

function readSheetObjects_(sheetName) {
  var sh = getSheet_(sheetName);
  var values = sh.getDataRange().getValues();
  if (values.length <= 1) return [];
  var headers = values[0];
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    if (isEmptyRow_(row)) continue;
    var obj = { _rowIndex: i + 1 };
    for (var j = 0; j < headers.length; j++) {
      var key = String(headers[j]).trim();
      obj[key] = serializeCell_(row[j]);
    }
    rows.push(obj);
  }
  return rows;
}

function isEmptyRow_(row) {
  for (var i = 0; i < row.length; i++) {
    if (row[i] !== '' && row[i] !== null && row[i] !== undefined) return false;
  }
  return true;
}

function serializeCell_(val) {
  if (val instanceof Date) {
    // Jika tanggal murni vs timestamp
    var hh = Utilities.formatDate(val, IBS_TZ, 'HH:mm:ss');
    if (hh === '00:00:00') {
      return Utilities.formatDate(val, IBS_TZ, 'yyyy-MM-dd');
    }
    var yr = val.getFullYear();
    if (yr === 1899 || yr === 1900) {
      return Utilities.formatDate(val, IBS_TZ, 'HH:mm:ss');
    }
    return Utilities.formatDate(val, IBS_TZ, 'yyyy-MM-dd HH:mm:ss');
  }
  if (val === null || val === undefined) return '';
  return val;
}

function nowWibString_(fmt) {
  return Utilities.formatDate(new Date(), IBS_TZ, fmt || 'yyyy-MM-dd HH:mm:ss');
}

function toBool_(v) {
  if (v === true || v === 1) return true;
  if (typeof v === 'string') {
    var s = v.trim().toUpperCase();
    return s === 'TRUE' || s === 'YA' || s === '1' || s === 'AKTIF';
  }
  return false;
}

function toNumber_(v, fallback) {
  if (v === '' || v === null || v === undefined) return fallback === undefined ? 0 : fallback;
  var n = Number(v);
  return isNaN(n) ? (fallback === undefined ? 0 : fallback) : n;
}

function pad2_(n) {
  return (n < 10 ? '0' : '') + n;
}

function getQuarterFromMonth_(m) {
  var monthNum = Number(m);
  if (monthNum <= 3) return 'Q1';
  if (monthNum <= 6) return 'Q2';
  if (monthNum <= 9) return 'Q3';
  return 'Q4';
}

function parseDateParts_(dateStr) {
  if (!dateStr) {
    var today = nowWibString_('yyyy-MM-dd');
    return parseDateParts_(today);
  }
  var raw = String(dateStr).trim().slice(0, 10);
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) {
    var dp = raw.split('/');
    var isoFromId = dp[2] + '-' + dp[1] + '-' + dp[0];
    return { str: isoFromId, year: Number(dp[2]), month: Number(dp[1]), day: Number(dp[0]) };
  }
  var p = raw.split('-');
  if (p.length !== 3) {
    var d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      return {
        str: Utilities.formatDate(d, IBS_TZ, 'yyyy-MM-dd'),
        year: Number(Utilities.formatDate(d, IBS_TZ, 'yyyy')),
        month: Number(Utilities.formatDate(d, IBS_TZ, 'MM')),
        day: Number(Utilities.formatDate(d, IBS_TZ, 'dd'))
      };
    }
    var fallback = nowWibString_('yyyy-MM-dd').split('-');
    return { str: fallback.join('-'), year: Number(fallback[0]), month: Number(fallback[1]), day: Number(fallback[2]) };
  }
  return { str: raw, year: Number(p[0]), month: Number(p[1]), day: Number(p[2]) };
}

function diffDays_(dateStartStr, dateEndStr) {
  if (!dateStartStr || !dateEndStr) return '';
  var a = parseDateParts_(dateStartStr);
  var b = parseDateParts_(dateEndStr);
  var utcA = Date.UTC(a.year, a.month - 1, a.day);
  var utcB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((utcB - utcA) / 86400000);
}

/**
 * Menghitung selisih menit antar dua jam HH:mm.
 * Mendukung operasi Cito lintas tengah malam (misal 23:45 -> 00:12 = +27 menit).
 */
function diffMinutesOvernight_(timeStart, timeEnd, allowNegativeSmall) {
  if (!timeStart || !timeEnd) return '';
  var s = String(timeStart).trim().slice(0, 5);
  var e = String(timeEnd).trim().slice(0, 5);
  var sp = s.split(':');
  var ep = e.split(':');
  if (sp.length < 2 || ep.length < 2) return '';
  var m1 = Number(sp[0]) * 60 + Number(sp[1]);
  var m2 = Number(ep[0]) * 60 + Number(ep[1]);
  if (isNaN(m1) || isNaN(m2)) return '';
  var diff = m2 - m1;
  if (diff < 0) {
    // Jika allowNegativeSmall (misal operasi mulai 15 menit lebih awal dari jadwal)
    if (allowNegativeSmall && diff >= -180) {
      return diff;
    }
    diff += 1440;
  }
  return diff;
}

function calculateAgeInfo_(tglLahirStr, tglRefStr) {
  if (!tglLahirStr) return { usia: '', kategori: '' };
  var dob = parseDateParts_(tglLahirStr);
  var ref = parseDateParts_(tglRefStr || nowWibString_('yyyy-MM-dd'));
  var age = ref.year - dob.year;
  if (ref.month < dob.month || (ref.month === dob.month && ref.day < dob.day)) {
    age--;
  }
  if (age < 0) age = 0;
  var kat = 'Dewasa (18-59 th)';
  if (age < 1) kat = 'Bayi (<1 th)';
  else if (age <= 17) kat = 'Anak (1-17 th)';
  else if (age >= 60) kat = 'Lansia (>=60 th)';
  return { usia: age, kategori: kat };
}

function getRolePermissionMap_() {
  var rows = readSheetObjects_(SHEET_NAMES.ROLE_PERMISSIONS);
  var map = {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var roleName = String(r.Role).trim().toUpperCase();
    var p = {};
    for (var k = 0; k < FEATURE_KEYS.length; k++) {
      var fk = FEATURE_KEYS[k];
      if (fk === 'menu_master_data' && (r[fk] === undefined || r[fk] === '')) {
        p[fk] = (roleName === 'SUPER_ADMIN' || roleName === 'KEPALA_INSTALASI' || roleName === 'KOORDINATOR_IBS');
      } else {
        p[fk] = toBool_(r[fk]);
      }
    }
    // Alias kompatibilitas cepat untuk UI
    p.canInputOperasi = p.act_input_operasi;
    p.canEditOperasi = p.act_edit_operasi;
    p.canDeleteOperasi = p.act_delete_operasi;
    p.canUpdateStatusOK = p.act_update_ok;
    p.canInputSensus = p.act_tutup_shift;
    p.canInputLingkunganSKP = p.act_lingkungan_skp;
    p.canManageSDM = p.act_manage_sdm_rtl;
    p.canInputKendala = p.act_manage_sdm_rtl;
    p.canManageMaster = p.menu_master_data;
    p.canManageAccess = p.menu_access_control;
    p.isReadOnly = !(p.act_input_operasi || p.act_tutup_shift || p.act_lingkungan_skp || p.act_manage_sdm_rtl);
    map[roleName] = p;
  }
  return map;
}

function getUserRecord_(username) {
  var uName = String(username || '').trim().toLowerCase();
  var users = readSheetObjects_(SHEET_NAMES.USERS);
  for (var i = 0; i < users.length; i++) {
    if (String(users[i].Username).trim().toLowerCase() === uName) {
      return users[i];
    }
  }
  return null;
}

function verifyPermission_(username, featureKey) {
  var user = getUserRecord_(username);
  if (!user || !toBool_(user.Status_Aktif)) {
    throw new Error('Akses ditolak: akun tidak ditemukan atau non-aktif.');
  }
  var role = String(user.Role).trim().toUpperCase();
  if (role === 'SUPER_ADMIN') return user;
  var permMap = getRolePermissionMap_();
  var rolePerm = permMap[role];
  if (!rolePerm || !rolePerm[featureKey]) {
    throw new Error('Akses ditolak: Role ' + role + ' tidak memiliki izin untuk fitur [' + featureKey + '].');
  }
  return user;
}

function verifyRole(username, allowedRoles) {
  var user = getUserRecord_(username);
  if (!user || !toBool_(user.Status_Aktif)) {
    throw new Error('Akses ditolak: sesi pengguna tidak valid.');
  }
  var role = String(user.Role).trim().toUpperCase();
  if (role === 'SUPER_ADMIN') return user;
  if (allowedRoles && allowedRoles.indexOf(role) === -1) {
    throw new Error('Akses ditolak untuk role ' + role + '.');
  }
  return user;
}

// ============================================================================
// 4. AUTENTIKASI, HAK AKSES PENGGUNA (CLICKABLE RBAC) & MASTER DATA
// ============================================================================

function loginUser(username, pin) {
  getSheet_(SHEET_NAMES.USERS);
  var user = getUserRecord_(username);
  if (!user) {
    return { success: false, message: 'Username tidak ditemukan.' };
  }
  if (!toBool_(user.Status_Aktif)) {
    return { success: false, message: 'Akun dinonaktifkan oleh administrator.' };
  }
  if (String(user.PIN).trim() !== String(pin || '').trim()) {
    return { success: false, message: 'PIN tidak sesuai.' };
  }
  var role = String(user.Role).trim().toUpperCase();
  var permMap = getRolePermissionMap_();
  var permissions = permMap[role] || {};

  return {
    success: true,
    user: {
      username: String(user.Username).trim(),
      namaLengkap: String(user.Nama_Lengkap),
      jabatan: String(user.Jabatan),
      role: role,
      permissions: permissions
    }
  };
}

function buildReferensiMap_(refRows) {
  var ref = {
    KSM: [],
    DOKTER_OPERATOR: [],
    DOKTER_ANESTESI: [],
    DOKTER_ANAK: [],
    SDM_IBS: [],
    SIFAT_OPERASI: [],
    STATUS_INFEKSI: [],
    KLASIFIKASI_LUKA: [],
    GOLONGAN_OPERASI: [],
    JENIS_ANESTESI: [],
    CARA_BAYAR: [],
    RUANGAN_ASAL: [],
    TUJUAN_PASCA_OP: [],
    ALASAN_TUNDA_BATAL: [],
    TARGET_MUTU: {}
  };

  for (var i = 0; i < refRows.length; i++) {
    var r = refRows[i];
    var kat = String(r.Kategori).trim();
    if (kat === 'TARGET_MUTU') {
      ref.TARGET_MUTU[String(r.Kode).trim()] = toNumber_(r.Nilai, r.Nilai);
    } else if (ref[kat]) {
      ref[kat].push({
        kode: String(r.Kode),
        nilai: String(r.Nilai),
        subInfo: String(r.Sub_Info || '')
      });
    }
  }
  return ref;
}

function getInitialAppData(username) {
  var user = getUserRecord_(username);
  if (!user || !toBool_(user.Status_Aktif)) {
    throw new Error('Sesi pengguna tidak valid.');
  }
  var role = String(user.Role).trim().toUpperCase();
  var permMap = getRolePermissionMap_();

  var kamarOK = readSheetObjects_(SHEET_NAMES.KAMAR_OK);
  var tindakan = readSheetObjects_(SHEET_NAMES.TINDAKAN);
  var refRows = readSheetObjects_(SHEET_NAMES.REFERENSI);
  var ref = buildReferensiMap_(refRows);

  return {
    today: nowWibString_('yyyy-MM-dd'),
    currentTime: nowWibString_('HH:mm'),
    kamarOK: kamarOK,
    tindakan: tindakan,
    referensi: ref,
    permissions: permMap[role] || {},
    featureKeys: FEATURE_KEYS
  };
}

function getRolePermissionsMatrix(username) {
  verifyPermission_(username, 'menu_access_control');
  var rows = readSheetObjects_(SHEET_NAMES.ROLE_PERMISSIONS);
  var clean = [];
  for (var i = 0; i < rows.length; i++) {
    var item = { Role: String(rows[i].Role).trim().toUpperCase() };
    for (var k = 0; k < FEATURE_KEYS.length; k++) {
      item[FEATURE_KEYS[k]] = toBool_(rows[i][FEATURE_KEYS[k]]);
    }
    clean.push(item);
  }
  return {
    success: true,
    featureKeys: FEATURE_KEYS,
    matrix: clean
  };
}

function saveRolePermissionsMatrix(username, matrixRows) {
  verifyPermission_(username, 'menu_access_control');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sh = getSheet_(SHEET_NAMES.ROLE_PERMISSIONS);
    var out = [];
    for (var i = 0; i < matrixRows.length; i++) {
      var m = matrixRows[i];
      var roleName = String(m.Role).trim().toUpperCase();
      var line = [roleName];
      for (var k = 0; k < FEATURE_KEYS.length; k++) {
        var fk = FEATURE_KEYS[k];
        // SUPER_ADMIN selalu memiliki seluruh izin agar sistem tidak terkunci
        line.push(roleName === 'SUPER_ADMIN' ? true : toBool_(m[fk]));
      }
      out.push(line);
    }
    if (sh.getLastRow() > 1) {
      sh.getRange(2, 1, sh.getLastRow() - 1, ROLE_PERM_HEADERS.length).clearContent();
    }
    if (out.length > 0) {
      sh.getRange(2, 1, out.length, ROLE_PERM_HEADERS.length).setValues(out);
    }
    return { success: true, message: 'Matriks Hak Akses Pengguna berhasil disimpan dan langsung aktif.' };
  } finally {
    lock.releaseLock();
  }
}

function getUsersList(username) {
  verifyPermission_(username, 'menu_access_control');
  var users = readSheetObjects_(SHEET_NAMES.USERS);
  return { success: true, users: users };
}

function saveOrUpdateUser(username, userObj) {
  verifyPermission_(username, 'menu_access_control');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sh = getSheet_(SHEET_NAMES.USERS);
    var targetU = String(userObj.Username || '').trim().toLowerCase();
    if (!targetU || !userObj.PIN || !userObj.Nama_Lengkap || !userObj.Role) {
      throw new Error('Username, PIN, Nama Lengkap, dan Role wajib diisi.');
    }
    var rowVals = [
      targetU,
      String(userObj.PIN).trim(),
      String(userObj.Nama_Lengkap).trim(),
      String(userObj.Jabatan || '').trim(),
      String(userObj.Role).trim().toUpperCase(),
      toBool_(userObj.Status_Aktif)
    ];

    var users = readSheetObjects_(SHEET_NAMES.USERS);
    var foundRow = -1;
    for (var i = 0; i < users.length; i++) {
      if (String(users[i].Username).trim().toLowerCase() === targetU) {
        foundRow = users[i]._rowIndex;
        break;
      }
    }

    if (foundRow > 0) {
      sh.getRange(foundRow, 1, 1, USERS_HEADERS.length).setValues([rowVals]);
    } else {
      sh.appendRow(rowVals);
    }
    return { success: true, message: 'Data pengguna "' + targetU + '" berhasil disimpan.' };
  } finally {
    lock.releaseLock();
  }
}

function deleteUser(username, targetUsername) {
  verifyPermission_(username, 'menu_access_control');
  var t = String(targetUsername || '').trim().toLowerCase();
  if (t === 'superadmin') {
    throw new Error('Akun superadmin default tidak boleh dihapus.');
  }
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sh = getSheet_(SHEET_NAMES.USERS);
    var users = readSheetObjects_(SHEET_NAMES.USERS);
    for (var i = 0; i < users.length; i++) {
      if (String(users[i].Username).trim().toLowerCase() === t) {
        sh.deleteRow(users[i]._rowIndex);
        return { success: true, message: 'Akun "' + t + '" berhasil dihapus.' };
      }
    }
    throw new Error('Akun tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

function changeOwnPassword(username, oldPin, newPin) {
  var u = String(username || '').trim().toLowerCase();
  var o = String(oldPin || '').trim();
  var n = String(newPin || '').trim();
  if (!u || !o || !n) throw new Error('Username, PIN lama, dan PIN baru wajib diisi.');
  if (n.length < 4) throw new Error('PIN/Password baru minimal 4 karakter.');

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sh = getSheet_(SHEET_NAMES.USERS);
    var users = readSheetObjects_(SHEET_NAMES.USERS);
    for (var i = 0; i < users.length; i++) {
      if (String(users[i].Username).trim().toLowerCase() === u) {
        if (!toBool_(users[i].Status_Aktif)) throw new Error('Akun non-aktif.');
        if (String(users[i].PIN).trim() !== o) throw new Error('PIN/Password lama tidak sesuai.');
        sh.getRange(users[i]._rowIndex, 2).setValue(n);
        return { success: true, message: 'Password akun "' + u + '" berhasil diperbarui.' };
      }
    }
    throw new Error('Username tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

function adminResetPassword(adminUsername, targetUsername, newPin) {
  verifyPermission_(adminUsername, 'menu_access_control');
  var t = String(targetUsername || '').trim().toLowerCase();
  var n = String(newPin || '').trim();
  if (!t || n.length < 4) throw new Error('Target username & PIN baru (min. 4 karakter) wajib diisi.');

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sh = getSheet_(SHEET_NAMES.USERS);
    var users = readSheetObjects_(SHEET_NAMES.USERS);
    for (var i = 0; i < users.length; i++) {
      if (String(users[i].Username).trim().toLowerCase() === t) {
        sh.getRange(users[i]._rowIndex, 2).setValue(n);
        return { success: true, message: 'Password akun "' + t + '" berhasil direset.' };
      }
    }
    throw new Error('Akun target tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

/**
 * Layar TV Publik Kamar Operasi (Zero-PII — Tanpa Nama Pasien & Tanpa No. RM)
 * Dapat diakses langsung dari halaman Login maupun Sidebar.
 */
function getPublicTvOKSummary() {
  var today = nowWibString_('yyyy-MM-dd');
  var jam = Number(nowWibString_('HH'));
  var shiftAktif = (jam >= 7 && jam < 16) ? 'Pagi (07:45-15:45)' : (jam >= 16 && jam < 22 ? 'Sore On-Call' : 'Malam On-Call');
  var kamarList = readSheetObjects_(SHEET_NAMES.KAMAR_OK);
  var allTrx = readSheetObjects_(SHEET_NAMES.TRX);

  var todayTrx = [];
  var trxById = {};
  var counters = {
    totalJadwal: 0,
    berlangsung: 0,
    holding: 0,
    pacu: 0,
    selesai: 0,
    elektif: 0,
    cito: 0,
    ditundaBatal: 0
  };

  for (var i = 0; i < allTrx.length; i++) {
    var r = allTrx[i];
    trxById[r.ID_Operasi] = r;
    if (String(r.Tgl_Operasi).slice(0, 10) === today) {
      todayTrx.push(r);
      counters.totalJadwal++;
      var st = String(r.Status_Pelaksanaan || '');
      if (st === 'Berlangsung') counters.berlangsung++;
      else if (st === 'Holding' || st === 'Terjadwal') counters.holding++;
      else if (st === 'PACU') counters.pacu++;
      else if (st === 'Selesai') counters.selesai++;
      else if (st === 'Ditunda' || st === 'Dibatalkan') counters.ditundaBatal++;

      if (String(r.Sifat_Operasi || '').indexOf('Cito') !== -1) counters.cito++;
      else counters.elektif++;
    }
  }

  var rooms = [];
  for (var k = 0; k < kamarList.length; k++) {
    var rm = kamarList[k];
    var activeOp = rm.ID_Operasi_Aktif ? (trxById[rm.ID_Operasi_Aktif] || null) : null;
    if (!activeOp) {
      for (var d = 0; d < todayTrx.length; d++) {
        if (todayTrx[d].Kamar_OK === rm.Kode_OK && todayTrx[d].Status_Pelaksanaan === 'Berlangsung') {
          activeOp = todayTrx[d];
          break;
        }
      }
    }
    var antreanOK = todayTrx.filter(function (x) {
      return x.Kamar_OK === rm.Kode_OK && (x.Status_Pelaksanaan === 'Terjadwal' || x.Status_Pelaksanaan === 'Holding');
    }).length;
    var selesaiOK = todayTrx.filter(function (x) {
      return x.Kamar_OK === rm.Kode_OK && x.Status_Pelaksanaan === 'Selesai';
    }).length;

    // ZERO-PII: Tidak mengirim Nama_Pasien, No_RM, atau NIK!
    rooms.push({
      Kode_OK: rm.Kode_OK,
      Nama_OK: rm.Nama_OK,
      Tipe_Layanan: rm.Tipe_Layanan,
      Status_Aktif: toBool_(rm.Status_Aktif),
      Status_OK_Saat_Ini: activeOp ? 'SEDANG_OPERASI' : (rm.Status_OK_Saat_Ini || 'READY'),
      Catatan_OK: rm.Catatan_OK || '',
      antreanHariIni: antreanOK,
      selesaiHariIni: selesaiOK,
      activeSummary: activeOp ? {
        idOperasi: activeOp.ID_Operasi,
        ksm: activeOp.KSM_SMF,
        sifat: activeOp.Sifat_Operasi,
        golongan: activeOp.Golongan_Operasi,
        jamMasukOK: activeOp.Jam_Masuk_OK || activeOp.Jam_Insisi_Mulai_T2 || '-',
        isSCCito: activeOp.Is_SC_Emergensi_Kat1 === 'Ya'
      } : null
    });
  }

  // Ringkasan antrean anonim (Zero-PII) untuk papan bawah TV
  var queueAnon = todayTrx.map(function (r, idx) {
    return {
      noUrut: idx + 1,
      kodeKasus: r.ID_Operasi,
      kamarOK: r.Kamar_OK,
      ksm: r.KSM_SMF,
      sifat: r.Sifat_Operasi,
      jamJadwal: r.Jam_Jadwal_Rencana || r.Jam_Keputusan_Cito_T1 || '-',
      status: r.Status_Pelaksanaan
    };
  });

  return {
    success: true,
    tanggal: today,
    waktuWib: nowWibString_('HH:mm:ss'),
    shiftAktif: shiftAktif,
    counters: counters,
    rooms: rooms,
    queueAnon: queueAnon
  };
}

// ============================================================================
// 4B. MASTER DATA CRUD (KAMAR OK + OK-3 TOGGLE, TINDAKAN ICD-10, REFERENSI)
// ============================================================================

function toggleOK3Activation(username, activate) {
  verifyPermission_(username, 'menu_master_data');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sh = getSheet_(SHEET_NAMES.KAMAR_OK);
    var rows = readSheetObjects_(SHEET_NAMES.KAMAR_OK);
    var isOn = toBool_(activate);
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].Kode_OK) === 'OK-3') {
        sh.getRange(rows[i]._rowIndex, 4).setValue(isOn);
        sh.getRange(rows[i]._rowIndex, 7).setValue(isOn ? 'Aktif — Ekspansi Layanan Bedah Sentral' : 'Non-aktif default, aktifkan bila perlu');
        return {
          success: true,
          statusAktif: isOn,
          kamarOK: readSheetObjects_(SHEET_NAMES.KAMAR_OK),
          message: 'Kamar Operasi OK-3 (Ekspansi) berhasil ' + (isOn ? 'DIAKTIFKAN.' : 'DINONAKTIFKAN.')
        };
      }
    }
    throw new Error('Data OK-3 tidak ditemukan pada MASTER_KAMAR_OK.');
  } finally {
    lock.releaseLock();
  }
}

function saveMasterKamarOK(username, payload) {
  verifyPermission_(username, 'menu_master_data');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sh = getSheet_(SHEET_NAMES.KAMAR_OK);
    var rows = readSheetObjects_(SHEET_NAMES.KAMAR_OK);
    var origKode = String(payload.Original_Kode_OK || '').trim().toUpperCase();
    var kode = String(payload.Kode_OK || '').trim().toUpperCase();
    if (!kode) {
      var nextNum = rows.length + 1;
      var existingSet = {};
      for (var e = 0; e < rows.length; e++) existingSet[String(rows[e].Kode_OK || '').trim().toUpperCase()] = true;
      while (existingSet['OK-' + nextNum]) nextNum++;
      kode = 'OK-' + nextNum;
    }
    var nama = String(payload.Nama_OK || '').trim();
    if (!nama) throw new Error('Nama Kamar Operasi wajib diisi.');
    var tipe = String(payload.Tipe_Layanan || 'Umum / Bedah Sentral').trim();
    var aktif = toBool_(payload.Status_Aktif);
    var catatan = String(payload.Catatan_OK || '').trim();

    var foundObj = null;
    for (var i = 0; i < rows.length; i++) {
      var rKode = String(rows[i].Kode_OK || '').trim().toUpperCase();
      if ((origKode && rKode === origKode) || (!origKode && rKode === kode)) {
        foundObj = rows[i];
        break;
      }
    }

    // Cegah duplikasi kode saat rename atau tambah baru
    for (var j = 0; j < rows.length; j++) {
      var otherKode = String(rows[j].Kode_OK || '').trim().toUpperCase();
      if (otherKode === kode && (!foundObj || rows[j]._rowIndex !== foundObj._rowIndex)) {
        throw new Error('Kode Kamar Operasi "' + kode + '" sudah digunakan.');
      }
    }

    var statusSaatIni = foundObj ? String(foundObj.Status_OK_Saat_Ini || 'READY') : 'READY';
    var idOpAktif = foundObj ? String(foundObj.ID_Operasi_Aktif || '') : '';
    var rowVals = [kode, nama, tipe, aktif, statusSaatIni, idOpAktif, catatan];

    if (foundObj) {
      sh.getRange(foundObj._rowIndex, 1, 1, KAMAR_OK_HEADERS.length).setValues([rowVals]);
    } else {
      sh.appendRow(rowVals);
    }
    return {
      success: true,
      kode: kode,
      kamarOK: readSheetObjects_(SHEET_NAMES.KAMAR_OK),
      message: 'Master Kamar Operasi "' + kode + '" berhasil disimpan.'
    };
  } finally {
    lock.releaseLock();
  }
}

function deleteMasterKamarOK(username, kode) {
  verifyPermission_(username, 'menu_master_data');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sh = getSheet_(SHEET_NAMES.KAMAR_OK);
    var rows = readSheetObjects_(SHEET_NAMES.KAMAR_OK);
    var target = String(kode || '').trim().toUpperCase();
    if (rows.length <= 1) throw new Error('Minimal harus tersisa 1 Kamar Operasi pada sistem.');
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].Kode_OK || '').trim().toUpperCase() === target) {
        if (String(rows[i].Status_OK_Saat_Ini || '').toUpperCase() === 'SEDANG_OPERASI') {
          throw new Error('Kamar Operasi "' + target + '" sedang digunakan operasi. Selesaikan operasi terlebih dahulu.');
        }
        sh.deleteRow(rows[i]._rowIndex);
        return {
          success: true,
          kamarOK: readSheetObjects_(SHEET_NAMES.KAMAR_OK),
          message: 'Master Kamar Operasi "' + target + '" berhasil dihapus.'
        };
      }
    }
    throw new Error('Data Kamar Operasi "' + target + '" tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

function saveMasterTindakan(username, payload) {
  verifyPermission_(username, 'menu_master_data');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sh = getSheet_(SHEET_NAMES.TINDAKAN);
    var rows = readSheetObjects_(SHEET_NAMES.TINDAKAN);
    var kode = String(payload.Kode_Tindakan || '').trim().toUpperCase();
    if (!kode) {
      kode = 'TND-' + ('000' + (rows.length + 1)).slice(-3);
    }
    if (!payload.Nama_Tindakan) throw new Error('Nama Tindakan wajib diisi.');
    var rowVals = [
      kode,
      String(payload.Nama_Tindakan).trim(),
      String(payload.KSM_SMF || 'Bedah Umum').trim(),
      String(payload.Default_Golongan || 'Operasi Sedang').trim(),
      String(payload.Default_Luka || 'Operasi Bersih').trim(),
      String(payload.Default_ICD10 || '').trim(),
      String(payload.Default_Diagnosis || '').trim()
    ];
    var foundRow = -1;
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].Kode_Tindakan).trim().toUpperCase() === kode) {
        foundRow = rows[i]._rowIndex;
        break;
      }
    }
    if (foundRow > 0) sh.getRange(foundRow, 1, 1, TINDAKAN_HEADERS.length).setValues([rowVals]);
    else sh.appendRow(rowVals);
    return {
      success: true,
      kode: kode,
      tindakan: readSheetObjects_(SHEET_NAMES.TINDAKAN),
      message: 'Master Tindakan "' + kode + '" berhasil disimpan.'
    };
  } finally {
    lock.releaseLock();
  }
}

function deleteMasterTindakan(username, kode) {
  verifyPermission_(username, 'menu_master_data');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sh = getSheet_(SHEET_NAMES.TINDAKAN);
    var rows = readSheetObjects_(SHEET_NAMES.TINDAKAN);
    var target = String(kode || '').trim().toUpperCase();
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].Kode_Tindakan).trim().toUpperCase() === target) {
        sh.deleteRow(rows[i]._rowIndex);
        return {
          success: true,
          tindakan: readSheetObjects_(SHEET_NAMES.TINDAKAN),
          message: 'Master Tindakan "' + target + '" berhasil dihapus.'
        };
      }
    }
    throw new Error('Kode tindakan tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

function saveMasterReferensi(username, payload) {
  verifyPermission_(username, 'menu_master_data');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sh = getSheet_(SHEET_NAMES.REFERENSI);
    var rows = readSheetObjects_(SHEET_NAMES.REFERENSI);
    var kat = String(payload.Kategori || '').trim().toUpperCase();
    var nilai = String(payload.Nilai || '').trim();
    if (!kat || !nilai) throw new Error('Kategori dan Nilai referensi wajib diisi.');
    var kode = String(payload.Kode || '').trim().toUpperCase();
    if (!kode) {
      var sameKat = rows.filter(function (r) { return String(r.Kategori).trim().toUpperCase() === kat; });
      kode = kat.slice(0, 3) + '-' + ('00' + (sameKat.length + 1)).slice(-2);
    }
    var rowVals = [kat, kode, nilai, String(payload.Sub_Info || '').trim()];
    var foundRow = -1;
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].Kategori).trim().toUpperCase() === kat && String(rows[i].Kode).trim().toUpperCase() === kode) {
        foundRow = rows[i]._rowIndex;
        break;
      }
    }
    if (foundRow > 0) sh.getRange(foundRow, 1, 1, REFERENSI_HEADERS.length).setValues([rowVals]);
    else sh.appendRow(rowVals);
    return {
      success: true,
      kode: kode,
      referensi: buildReferensiMap_(readSheetObjects_(SHEET_NAMES.REFERENSI)),
      message: 'Referensi "' + nilai + '" berhasil disimpan.'
    };
  } finally {
    lock.releaseLock();
  }
}

function deleteMasterReferensi(username, kategori, kode) {
  verifyPermission_(username, 'menu_master_data');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sh = getSheet_(SHEET_NAMES.REFERENSI);
    var rows = readSheetObjects_(SHEET_NAMES.REFERENSI);
    var kat = String(kategori || '').trim().toUpperCase();
    var kd = String(kode || '').trim().toUpperCase();
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].Kategori).trim().toUpperCase() === kat && String(rows[i].Kode).trim().toUpperCase() === kd) {
        sh.deleteRow(rows[i]._rowIndex);
        return {
          success: true,
          referensi: buildReferensiMap_(readSheetObjects_(SHEET_NAMES.REFERENSI)),
          message: 'Referensi "' + kd + '" berhasil dihapus.'
        };
      }
    }
    throw new Error('Data referensi tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

// ============================================================================
// 5. LIVE OK BOARD & CRUD TRANSAKSI OPERASI
// ============================================================================

function getLiveOKBoard(tanggal) {
  var targetDate = parseDateParts_(tanggal || nowWibString_('yyyy-MM-dd')).str;
  var kamarList = readSheetObjects_(SHEET_NAMES.KAMAR_OK);
  var allTrx = readSheetObjects_(SHEET_NAMES.TRX);

  var trxById = {};
  var dailyList = [];
  var counters = {
    totalJadwal: 0,
    terlaksana: 0,
    berlangsung: 0,
    pacu: 0,
    elektif: 0,
    cito: 0,
    infeksius: 0,
    ditunda: 0,
    dibatalkan: 0
  };

  for (var i = 0; i < allTrx.length; i++) {
    var row = allTrx[i];
    trxById[row.ID_Operasi] = row;
    if (String(row.Tgl_Operasi).slice(0, 10) === targetDate) {
      dailyList.push(row);
      counters.totalJadwal++;
      var st = String(row.Status_Pelaksanaan);
      if (st === 'Selesai' || st === 'PACU' || st === 'Berlangsung') counters.terlaksana++;
      if (st === 'Berlangsung') counters.berlangsung++;
      if (st === 'PACU') counters.pacu++;
      if (st === 'Ditunda') counters.ditunda++;
      if (st === 'Dibatalkan') counters.dibatalkan++;
      var sifat = String(row.Sifat_Operasi);
      if (sifat.indexOf('Cito') !== -1) counters.cito++;
      else counters.elektif++;
      if (String(row.Status_Infeksi) === 'Infeksius') counters.infeksius++;
    }
  }

  // Enrich kamar OK dengan detail operasi aktif
  var rooms = [];
  for (var k = 0; k < kamarList.length; k++) {
    var rm = kamarList[k];
    var activeOp = rm.ID_Operasi_Aktif ? (trxById[rm.ID_Operasi_Aktif] || null) : null;
    if (!activeOp) {
      // Cari apakah ada operasi sedang berlangsung di OK ini pada hari ini
      for (var d = 0; d < dailyList.length; d++) {
        if (dailyList[d].Kamar_OK === rm.Kode_OK && dailyList[d].Status_Pelaksanaan === 'Berlangsung') {
          activeOp = dailyList[d];
          break;
        }
      }
    }
    rooms.push({
      Kode_OK: rm.Kode_OK,
      Nama_OK: rm.Nama_OK,
      Tipe_Layanan: rm.Tipe_Layanan,
      Status_Aktif: toBool_(rm.Status_Aktif),
      Status_OK_Saat_Ini: rm.Status_OK_Saat_Ini || 'READY',
      ID_Operasi_Aktif: rm.ID_Operasi_Aktif || '',
      Catatan_OK: rm.Catatan_OK || '',
      activeOperasi: activeOp
    });
  }

  dailyList.sort(function (a, b) {
    return String(a.Jam_Jadwal_Rencana || '99:99').localeCompare(String(b.Jam_Jadwal_Rencana || '99:99'));
  });

  return {
    tanggal: targetDate,
    rooms: rooms,
    operasiHariIni: dailyList,
    counters: counters
  };
}

function updateKamarOKStatus(username, kodeOK, newStatus, catatan, statusAktif) {
  verifyPermission_(username, 'act_update_ok');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sh = getSheet_(SHEET_NAMES.KAMAR_OK);
    var rows = readSheetObjects_(SHEET_NAMES.KAMAR_OK);
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].Kode_OK) === String(kodeOK)) {
        var rIdx = rows[i]._rowIndex;
        var st = String(newStatus || rows[i].Status_OK_Saat_Ini);
        var activeId = st === 'SEDANG_OPERASI' ? (rows[i].ID_Operasi_Aktif || '') : '';
        var isAktif = (statusAktif === undefined || statusAktif === null) ? toBool_(rows[i].Status_Aktif) : toBool_(statusAktif);
        sh.getRange(rIdx, 4, 1, 4).setValues([[
          isAktif,
          st,
          activeId,
          catatan !== undefined ? String(catatan) : String(rows[i].Catatan_OK || '')
        ]]);
        return { success: true, message: 'Status ' + kodeOK + ' diperbarui ke ' + st + '.' };
      }
    }
    throw new Error('Kamar OK ' + kodeOK + ' tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

function syncKamarOKFromOperasi_(kodeOK, statusPelaksanaan, idOperasi) {
  if (!kodeOK) return;
  var sh = getSheet_(SHEET_NAMES.KAMAR_OK);
  var rows = readSheetObjects_(SHEET_NAMES.KAMAR_OK);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].Kode_OK) === String(kodeOK)) {
      var rIdx = rows[i]._rowIndex;
      if (statusPelaksanaan === 'Berlangsung') {
        sh.getRange(rIdx, 5, 1, 2).setValues([['SEDANG_OPERASI', idOperasi]]);
      } else if ((statusPelaksanaan === 'PACU' || statusPelaksanaan === 'Selesai') && String(rows[i].ID_Operasi_Aktif) === String(idOperasi)) {
        sh.getRange(rIdx, 5, 1, 2).setValues([['STERILISASI', '']]);
      } else if ((statusPelaksanaan === 'Ditunda' || statusPelaksanaan === 'Dibatalkan') && String(rows[i].ID_Operasi_Aktif) === String(idOperasi)) {
        sh.getRange(rIdx, 5, 1, 2).setValues([['READY', '']]);
      }
      break;
    }
  }
}

function generateNextOperasiId_(tahun) {
  var rows = readSheetObjects_(SHEET_NAMES.TRX);
  var prefix = 'IBS-' + tahun + '-';
  var maxSeq = 0;
  for (var i = 0; i < rows.length; i++) {
    var id = String(rows[i].ID_Operasi || '');
    if (id.indexOf(prefix) === 0) {
      var num = Number(id.slice(prefix.length));
      if (!isNaN(num) && num > maxSeq) maxSeq = num;
    }
  }
  var next = String(maxSeq + 1);
  while (next.length < 5) next = '0' + next;
  return prefix + next;
}

function simpanAtauUpdateOperasi(username, payload) {
  var isEdit = Boolean(payload && payload.ID_Operasi);
  verifyPermission_(username, isEdit ? 'act_edit_operasi' : 'act_input_operasi');

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = getSheet_(SHEET_NAMES.TRX);
    var tglOpParts = parseDateParts_(payload.Tgl_Operasi || nowWibString_('yyyy-MM-dd'));
    var tglDaftarStr = payload.Tgl_Daftar_Rencana ? parseDateParts_(payload.Tgl_Daftar_Rencana).str : tglOpParts.str;
    var periodeBulan = tglOpParts.year + '-' + pad2_(tglOpParts.month);
    var periodeTriwulan = getQuarterFromMonth_(tglOpParts.month);
    var tahun = tglOpParts.year;

    var idOp = isEdit ? String(payload.ID_Operasi) : generateNextOperasiId_(tahun);
    var ageInfo = calculateAgeInfo_(payload.Tanggal_Lahir, tglOpParts.str);

    var sifat = String(payload.Sifat_Operasi || 'Elektif');
    var isElektif = sifat === 'Elektif';
    var isCito = sifat.indexOf('Cito') !== -1;

    var waktuTungguElektifHari = isElektif ? diffDays_(tglDaftarStr, tglOpParts.str) : '';
    if (waktuTungguElektifHari !== '' && waktuTungguElektifHari < 0) waktuTungguElektifHari = 0;

    var durasiTanggapSCCito = (isCito || toBool_(payload.Is_SC_Emergensi_Kat1))
      ? diffMinutesOvernight_(payload.Jam_Keputusan_Cito_T1, payload.Jam_Insisi_Mulai_T2, false)
      : '';

    var keterlambatanMulai = isElektif
      ? diffMinutesOvernight_(payload.Jam_Jadwal_Rencana, payload.Jam_Insisi_Mulai_T2, true)
      : '';

    var durasiOp = diffMinutesOvernight_(payload.Jam_Insisi_Mulai_T2, payload.Jam_Selesai_Op, false);
    var durasiPacu = diffMinutesOvernight_(payload.Jam_Selesai_Op, payload.Jam_Keluar_PACU, false);

    var statusPelaksanaan = String(payload.Status_Pelaksanaan || 'Terjadwal');
    var isDitundaLebih1Jam = String(payload.Is_Ditunda_Lebih_1Jam || 'Tidak');
    if (isElektif && ((keterlambatanMulai !== '' && Number(keterlambatanMulai) > 60) || statusPelaksanaan === 'Ditunda')) {
      isDitundaLebih1Jam = 'Ya';
    }

    var signIn = String(payload.Checklist_Sign_In || 'Tidak');
    var timeOut = String(payload.Checklist_Time_Out || 'Tidak');
    var signOut = String(payload.Checklist_Sign_Out || 'Tidak');
    var sscLengkap = (signIn === 'Ya' && timeOut === 'Ya' && signOut === 'Ya') ? 'Lengkap' : 'Belum Lengkap';

    var record = {
      ID_Operasi: idOp,
      Timestamp_Input: payload.Timestamp_Input || nowWibString_('yyyy-MM-dd HH:mm:ss'),
      Tgl_Daftar_Rencana: tglDaftarStr,
      Tgl_Operasi: tglOpParts.str,
      Periode_Bulan: periodeBulan,
      Periode_Triwulan: periodeTriwulan,
      Tahun: tahun,
      SIF_Pelaksanaan: payload.SIF_Pelaksanaan || detectCurrentShift_(),
      Petugas_Input: payload.Petugas_Input || username,
      No_RM: String(payload.No_RM || '').trim(),
      Nama_Pasien: String(payload.Nama_Pasien || '').trim(),
      NIK: String(payload.NIK || '').trim(),
      Jenis_Kelamin: String(payload.Jenis_Kelamin || 'Perempuan'),
      Tanggal_Lahir: payload.Tanggal_Lahir ? parseDateParts_(payload.Tanggal_Lahir).str : '',
      Usia_Thn: ageInfo.usia,
      Kategori_Usia: ageInfo.kategori,
      Ruangan_Asal: String(payload.Ruangan_Asal || ''),
      Cara_Bayar: String(payload.Cara_Bayar || 'BPJS Kesehatan'),
      Kamar_OK: String(payload.Kamar_OK || 'OK-1'),
      KSM_SMF: String(payload.KSM_SMF || 'Bedah Umum'),
      Sifat_Operasi: sifat,
      Is_SC_Emergensi_Kat1: toBool_(payload.Is_SC_Emergensi_Kat1) ? 'Ya' : 'Tidak',
      Status_Infeksi: String(payload.Status_Infeksi || 'Non-Infeksius'),
      Klasifikasi_Luka: String(payload.Klasifikasi_Luka || 'Operasi Bersih'),
      Golongan_Operasi: String(payload.Golongan_Operasi || 'Operasi Sedang'),
      Jenis_Anestesi: String(payload.Jenis_Anestesi || 'Anestesi Regional'),
      Dokter_Operator: String(payload.Dokter_Operator || ''),
      Dokter_Anestesi: String(payload.Dokter_Anestesi || ''),
      Dokter_Anak_Standby: String(payload.Dokter_Anak_Standby || ''),
      Perawat_Instrumen: String(payload.Perawat_Instrumen || ''),
      Perawat_Sirkuler: String(payload.Perawat_Sirkuler || ''),
      Penata_Anestesi: String(payload.Penata_Anestesi || ''),
      Kode_ICD10: String(payload.Kode_ICD10 || ''),
      Diagnosis_Pre_Op: String(payload.Diagnosis_Pre_Op || ''),
      Diagnosis_Post_Op: String(payload.Diagnosis_Post_Op || payload.Diagnosis_Pre_Op || ''),
      Kesesuaian_Diag_Pre_Post: String(payload.Kesesuaian_Diag_Pre_Post || 'Sesuai'),
      Nama_Tindakan_Operasi: String(payload.Nama_Tindakan_Operasi || ''),
      Pemeriksaan_PA: String(payload.Pemeriksaan_PA || 'Tidak'),
      Jam_Jadwal_Rencana: String(payload.Jam_Jadwal_Rencana || ''),
      Jam_Keputusan_Cito_T1: String(payload.Jam_Keputusan_Cito_T1 || ''),
      Jam_Masuk_Holding: String(payload.Jam_Masuk_Holding || ''),
      Jam_Masuk_OK: String(payload.Jam_Masuk_OK || ''),
      Jam_Mulai_Anestesi: String(payload.Jam_Mulai_Anestesi || ''),
      Jam_Insisi_Mulai_T2: String(payload.Jam_Insisi_Mulai_T2 || ''),
      Jam_Selesai_Op: String(payload.Jam_Selesai_Op || ''),
      Jam_Keluar_PACU: String(payload.Jam_Keluar_PACU || ''),
      Waktu_Tunggu_Elektif_Hari: waktuTungguElektifHari,
      Durasi_Tanggap_SC_Cito_Menit: durasiTanggapSCCito,
      Keterlambatan_Mulai_Menit: keterlambatanMulai,
      Durasi_Operasi_Menit: durasiOp,
      Durasi_PACU_Menit: durasiPacu,
      Status_Pelaksanaan: statusPelaksanaan,
      Is_Ditunda_Lebih_1Jam: isDitundaLebih1Jam,
      Kategori_Alasan_Tunda_Batal: String(payload.Kategori_Alasan_Tunda_Batal || ''),
      Alasan_Detail_Tunda_Batal: String(payload.Alasan_Detail_Tunda_Batal || ''),
      Betul_Pasien_Identitas: String(payload.Betul_Pasien_Identitas || 'Ya'),
      Site_Marking_Betul_Sayatan: String(payload.Site_Marking_Betul_Sayatan || 'Ya'),
      Checklist_Sign_In: signIn,
      Checklist_Time_Out: timeOut,
      Checklist_Sign_Out: signOut,
      Status_SSC_Lengkap: sscLengkap,
      Jenis_Skor_PACU: String(payload.Jenis_Skor_PACU || 'Aldrette Score'),
      Nilai_Skor_PACU: String(payload.Nilai_Skor_PACU || ''),
      Ketepatan_Penilaian_Aldrette: String(payload.Ketepatan_Penilaian_Aldrette || (statusPelaksanaan === 'Selesai' || statusPelaksanaan === 'PACU' ? 'Tepat' : 'N/A')),
      Insiden_Salah_Sisi: String(payload.Insiden_Salah_Sisi || 'Tidak Ada'),
      Insiden_Salah_Tindakan: String(payload.Insiden_Salah_Tindakan || 'Tidak Ada'),
      Insiden_Tertinggal_Instrumen: String(payload.Insiden_Tertinggal_Instrumen || 'Tidak Ada'),
      Insiden_Tertinggal_Kassa_BendaAsing: String(payload.Insiden_Tertinggal_Kassa_BendaAsing || 'Tidak Ada'),
      Komplikasi_Anestesi: String(payload.Komplikasi_Anestesi || 'Tidak Ada'),
      Tujuan_Pasca_Op: String(payload.Tujuan_Pasca_Op || 'Ranap Soekarno'),
      Meninggal_Meja_Op: String(payload.Meninggal_Meja_Op || 'Tidak'),
      Catatan_Klinis: String(payload.Catatan_Klinis || '')
    };

    var rowValues = [];
    for (var h = 0; h < TRX_HEADERS.length; h++) {
      rowValues.push(record[TRX_HEADERS[h]]);
    }

    if (isEdit) {
      var all = readSheetObjects_(SHEET_NAMES.TRX);
      var targetIdx = -1;
      for (var i = 0; i < all.length; i++) {
        if (String(all[i].ID_Operasi) === idOp) {
          targetIdx = all[i]._rowIndex;
          break;
        }
      }
      if (targetIdx > 0) {
        sh.getRange(targetIdx, 1, 1, TRX_HEADERS.length).setValues([rowValues]);
      } else {
        sh.appendRow(rowValues);
      }
    } else {
      sh.appendRow(rowValues);
    }

    syncKamarOKFromOperasi_(record.Kamar_OK, record.Status_Pelaksanaan, idOp);

    return {
      success: true,
      idOperasi: idOp,
      record: record,
      message: isEdit ? ('Data operasi ' + idOp + ' berhasil diperbarui.') : ('Operasi baru ' + idOp + ' berhasil didaftarkan.')
    };
  } finally {
    lock.releaseLock();
  }
}

function quickUpdateFaseOperasi(username, patch) {
  verifyPermission_(username, 'act_edit_operasi');
  var all = readSheetObjects_(SHEET_NAMES.TRX);
  var existing = null;
  for (var i = 0; i < all.length; i++) {
    if (String(all[i].ID_Operasi) === String(patch.ID_Operasi)) {
      existing = all[i];
      break;
    }
  }
  if (!existing) throw new Error('Data operasi ' + patch.ID_Operasi + ' tidak ditemukan.');

  var merged = {};
  for (var key in existing) {
    if (key !== '_rowIndex') merged[key] = existing[key];
  }
  for (var pKey in patch) {
    if (patch[pKey] !== undefined) merged[pKey] = patch[pKey];
  }
  return simpanAtauUpdateOperasi(username, merged);
}

function deleteOperasi(username, idOperasi) {
  verifyPermission_(username, 'act_delete_operasi');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sh = getSheet_(SHEET_NAMES.TRX);
    var all = readSheetObjects_(SHEET_NAMES.TRX);
    for (var i = 0; i < all.length; i++) {
      if (String(all[i].ID_Operasi) === String(idOperasi)) {
        var kamar = all[i].Kamar_OK;
        sh.deleteRow(all[i]._rowIndex);
        syncKamarOKFromOperasi_(kamar, 'Dibatalkan', idOperasi);
        return { success: true, message: 'Operasi ' + idOperasi + ' berhasil dihapus.' };
      }
    }
    throw new Error('ID Operasi tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

function detectCurrentShift_() {
  var hr = Number(nowWibString_('HH'));
  if (hr >= 7 && hr < 16) return 'Pagi (07:45-15:45)';
  if (hr >= 16 && hr < 21) return 'Sore On-Call';
  return 'Malam On-Call';
}

// ============================================================================
// 6. HISTORY OPERASI, 7 FORMAT REKAP RESMI IBS & LOG HARIAN VALIDASI INM
// ============================================================================

function searchOperasiHistory(filters) {
  filters = filters || {};
  var all = readSheetObjects_(SHEET_NAMES.TRX);
  var kw = String(filters.keyword || '').trim().toLowerCase();
  var tglMulai = filters.tglMulai ? parseDateParts_(filters.tglMulai).str : '';
  var tglAkhir = filters.tglAkhir ? parseDateParts_(filters.tglAkhir).str : '';

  var rows = [];
  for (var i = 0; i < all.length; i++) {
    var r = all[i];
    var tgl = String(r.Tgl_Operasi).slice(0, 10);
    if (tglMulai && tgl < tglMulai) continue;
    if (tglAkhir && tgl > tglAkhir) continue;
    if (filters.ksm && filters.ksm !== 'ALL' && r.KSM_SMF !== filters.ksm) continue;
    if (filters.operator && filters.operator !== 'ALL' && r.Dokter_Operator !== filters.operator) continue;
    if (filters.anestesi && filters.anestesi !== 'ALL' && r.Dokter_Anestesi !== filters.anestesi) continue;
    if (filters.kamarOK && filters.kamarOK !== 'ALL' && r.Kamar_OK !== filters.kamarOK) continue;
    if (filters.sifatOperasi && filters.sifatOperasi !== 'ALL' && r.Sifat_Operasi !== filters.sifatOperasi) continue;
    if (filters.statusInfeksi && filters.statusInfeksi !== 'ALL' && r.Status_Infeksi !== filters.statusInfeksi) continue;
    if (filters.golongan && filters.golongan !== 'ALL' && r.Golongan_Operasi !== filters.golongan) continue;
    if (filters.jenisAnestesi && filters.jenisAnestesi !== 'ALL' && r.Jenis_Anestesi !== filters.jenisAnestesi) continue;
    if (filters.caraBayar && filters.caraBayar !== 'ALL' && r.Cara_Bayar !== filters.caraBayar) continue;
    if (filters.statusPelaksanaan && filters.statusPelaksanaan !== 'ALL' && r.Status_Pelaksanaan !== filters.statusPelaksanaan) continue;
    if (kw) {
      var hay = [r.ID_Operasi, r.No_RM, r.Nama_Pasien, r.Nama_Tindakan_Operasi, r.Diagnosis_Pre_Op, r.Dokter_Operator, r.Kode_ICD10].join(' ').toLowerCase();
      if (hay.indexOf(kw) === -1) continue;
    }
    rows.push(r);
  }

  rows.sort(function (a, b) {
    return String(b.Tgl_Operasi + ' ' + b.Jam_Jadwal_Rencana).localeCompare(String(a.Tgl_Operasi + ' ' + a.Jam_Jadwal_Rencana));
  });

  var summary = buildHistorySummary_(rows, tglMulai, tglAkhir);
  var rekap22 = buildRekap22ItemKSM_(rows);
  var rekapIndeksTim = buildIndeksTimIBS_(rows);

  var refDate = tglAkhir || nowWibString_('yyyy-MM-dd');
  var rp = parseDateParts_(refDate);
  var logValidasiINM = buildLogHarianValidasiINM_(all, rp.year, rp.month);

  return {
    rows: rows,
    summary: summary,
    rekap22ItemKSM: rekap22,
    rekapElektif: rows.filter(function (x) { return x.Sifat_Operasi === 'Elektif'; }),
    rekapInfeksius: rows.filter(function (x) { return x.Status_Infeksi === 'Infeksius'; }),
    rekapCito: rows.filter(function (x) { return String(x.Sifat_Operasi).indexOf('Cito') !== -1; }),
    rekapPenundaan: rows.filter(function (x) { return x.Status_Pelaksanaan === 'Ditunda' || x.Is_Ditunda_Lebih_1Jam === 'Ya'; }),
    rekapPembatalan: rows.filter(function (x) { return x.Status_Pelaksanaan === 'Dibatalkan'; }),
    rekapIndeksTimIBS: rekapIndeksTim,
    logHarianValidasiINM: logValidasiINM
  };
}

function isTerlaksana_(r) {
  var st = String(r.Status_Pelaksanaan);
  return st === 'Selesai' || st === 'PACU' || st === 'Berlangsung';
}

function buildHistorySummary_(rows, tglMulai, tglAkhir) {
  var totalTerlaksana = 0, elektif = 0, citoJamKerja = 0, citoLuarJam = 0,
    infeksius = 0, nonInfeksius = 0, ditunda = 0, dibatalkan = 0,
    totalDurasiOp = 0, countDurasiOp = 0;

  var uniqueDays = {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (isTerlaksana_(r)) {
      totalTerlaksana++;
      uniqueDays[String(r.Tgl_Operasi).slice(0, 10)] = true;
      var dur = toNumber_(r.Durasi_Operasi_Menit, -1);
      if (dur > 0) {
        totalDurasiOp += dur;
        countDurasiOp++;
      }
      if (r.Sifat_Operasi === 'Elektif') elektif++;
      else if (r.Sifat_Operasi === 'Cito (Dalam Jam Kerja)') citoJamKerja++;
      else if (String(r.Sifat_Operasi).indexOf('Luar Jam') !== -1) citoLuarJam++;
      if (r.Status_Infeksi === 'Infeksius') infeksius++;
      else nonInfeksius++;
    }
    if (r.Status_Pelaksanaan === 'Ditunda' || r.Is_Ditunda_Lebih_1Jam === 'Ya') ditunda++;
    if (r.Status_Pelaksanaan === 'Dibatalkan') dibatalkan++;
  }

  var activeDaysCount = Object.keys(uniqueDays).length;
  var rangeDays = (tglMulai && tglAkhir) ? Math.max(1, diffDays_(tglMulai, tglAkhir) + 1) : Math.max(1, activeDaysCount);
  return {
    totalRows: rows.length,
    totalTerlaksana: totalTerlaksana,
    elektif: elektif,
    citoJamKerja: citoJamKerja,
    citoLuarJam: citoLuarJam,
    infeksius: infeksius,
    nonInfeksius: nonInfeksius,
    ditunda: ditunda,
    dibatalkan: dibatalkan,
    rataOperasiPerHari: Number((totalTerlaksana / Math.max(1, rangeDays)).toFixed(2)),
    rataDurasiOperasiMenit: countDurasiOp > 0 ? Math.round(totalDurasiOp / countDurasiOp) : 0
  };
}

function buildRekap22ItemKSM_(rows) {
  var items = [
    { no: 1, kelompok: 'KSM / SMF', label: 'Bedah Umum', match: function (r) { return r.KSM_SMF === 'Bedah Umum'; } },
    { no: 2, kelompok: 'KSM / SMF', label: 'Bedah Kebidanan (Obgyn)', match: function (r) { return r.KSM_SMF === 'Bedah Kebidanan'; } },
    { no: 3, kelompok: 'Klasifikasi Luka', label: 'Operasi Bersih', match: function (r) { return r.Klasifikasi_Luka === 'Operasi Bersih'; } },
    { no: 4, kelompok: 'Klasifikasi Luka', label: 'Operasi Bersih Tercemar', match: function (r) { return r.Klasifikasi_Luka === 'Operasi Bersih Tercemar'; } },
    { no: 5, kelompok: 'Klasifikasi Luka', label: 'Operasi Tercemar', match: function (r) { return r.Klasifikasi_Luka === 'Operasi Tercemar'; } },
    { no: 6, kelompok: 'Klasifikasi Luka', label: 'Operasi Kotor', match: function (r) { return r.Klasifikasi_Luka === 'Operasi Kotor'; } },
    { no: 7, kelompok: 'Golongan Operasi', label: 'Operasi Kecil', match: function (r) { return r.Golongan_Operasi === 'Operasi Kecil'; } },
    { no: 8, kelompok: 'Golongan Operasi', label: 'Operasi Sedang', match: function (r) { return r.Golongan_Operasi === 'Operasi Sedang'; } },
    { no: 9, kelompok: 'Golongan Operasi', label: 'Operasi Besar', match: function (r) { return r.Golongan_Operasi === 'Operasi Besar'; } },
    { no: 10, kelompok: 'Golongan Operasi', label: 'Operasi Khusus', match: function (r) { return r.Golongan_Operasi === 'Operasi Khusus'; } },
    { no: 11, kelompok: 'Jenis Anestesi', label: 'Anestesi Umum (General)', match: function (r) { return String(r.Jenis_Anestesi).indexOf('Umum') !== -1; } },
    { no: 12, kelompok: 'Jenis Anestesi', label: 'Anestesi Regional (Spinal/Epidural)', match: function (r) { return String(r.Jenis_Anestesi).indexOf('Regional') !== -1; } },
    { no: 13, kelompok: 'Jenis Anestesi', label: 'Anestesi Lokal', match: function (r) { return String(r.Jenis_Anestesi).indexOf('Lokal') !== -1; } },
    { no: 14, kelompok: 'Jenis Anestesi', label: 'Anestesi Konversi', match: function (r) { return String(r.Jenis_Anestesi).indexOf('Konversi') !== -1; } },
    { no: 15, kelompok: 'Sifat Operasi', label: 'Operasi Elektif', match: function (r) { return r.Sifat_Operasi === 'Elektif'; } },
    { no: 16, kelompok: 'Sifat Operasi', label: 'Operasi Cito (Dalam & Luar Jam Kerja)', match: function (r) { return String(r.Sifat_Operasi).indexOf('Cito') !== -1; } },
    { no: 17, kelompok: 'Cara Bayar', label: 'BPJS Kesehatan', match: function (r) { return r.Cara_Bayar === 'BPJS Kesehatan' || r.Cara_Bayar === 'JKN PBI' || r.Cara_Bayar === 'JKN Non-PBI'; } },
    { no: 18, kelompok: 'Cara Bayar', label: 'UHC', match: function (r) { return String(r.Cara_Bayar || '').indexOf('UHC') !== -1; } },
    { no: 19, kelompok: 'Cara Bayar', label: 'Umum', match: function (r) { return r.Cara_Bayar === 'Umum'; } },
    { no: 20, kelompok: 'Cara Bayar', label: 'Jaminan Lainnya', match: function (r) { return r.Cara_Bayar !== 'BPJS Kesehatan' && r.Cara_Bayar !== 'JKN PBI' && r.Cara_Bayar !== 'JKN Non-PBI' && String(r.Cara_Bayar || '').indexOf('UHC') === -1 && r.Cara_Bayar !== 'Umum'; } },
    { no: 21, kelompok: 'Jenis Kelamin', label: 'Laki-laki', match: function (r) { return r.Jenis_Kelamin === 'Laki-laki'; } },
    { no: 22, kelompok: 'Jenis Kelamin', label: 'Perempuan', match: function (r) { return r.Jenis_Kelamin === 'Perempuan'; } },
    { no: 23, kelompok: 'Tambahan Mutu', label: 'Waktu Tunggu Operasi > 1 Jam', match: function (r) { return r.Is_Ditunda_Lebih_1Jam === 'Ya' || toNumber_(r.Keterlambatan_Mulai_Menit, 0) > 60; } }
  ];

  var terlaksana = rows.filter(isTerlaksana_);
  var out = [];
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    var bu = 0, bk = 0, lain = 0;
    var src = (it.no === 23) ? rows : terlaksana;
    for (var j = 0; j < src.length; j++) {
      var r = src[j];
      if (!it.match(r)) continue;
      if (r.KSM_SMF === 'Bedah Umum') bu++;
      else if (r.KSM_SMF === 'Bedah Kebidanan') bk++;
      else lain++;
    }
    out.push({
      no: it.no,
      kelompok: it.kelompok,
      label: it.label,
      bedahUmum: bu,
      bedahKebidanan: bk,
      ksmLain: lain,
      total: bu + bk + lain
    });
  }
  return out;
}

function buildIndeksTimIBS_(rows) {
  var refRows = readSheetObjects_(SHEET_NAMES.REFERENSI);
  var sdmMap = {};
  for (var i = 0; i < refRows.length; i++) {
    if (refRows[i].Kategori === 'SDM_IBS') {
      var infoParts = String(refRows[i].Sub_Info || '').split('|');
      sdmMap[refRows[i].Nilai] = {
        nama: refRows[i].Nilai,
        jabatan: (infoParts[0] || '').trim(),
        pendidikan: (infoParts[1] || '').trim(),
        totalOperasi: 0,
        sebagaiInstrumen: 0,
        sebagaiSirkuler: 0,
        sebagaiAnestesi: 0,
        dinasCitoLuarJam: 0
      };
    }
  }

  var dokterMap = {};
  var terlaksana = rows.filter(isTerlaksana_);

  for (var rIdx = 0; rIdx < terlaksana.length; rIdx++) {
    var r = terlaksana[rIdx];
    var isCitoLuar = String(r.Sifat_Operasi).indexOf('Luar Jam') !== -1;

    var roles = [
      { name: r.Perawat_Instrumen, key: 'sebagaiInstrumen' },
      { name: r.Perawat_Sirkuler, key: 'sebagaiSirkuler' },
      { name: r.Penata_Anestesi, key: 'sebagaiAnestesi' }
    ];
    var seenInRow = {};
    for (var t = 0; t < roles.length; t++) {
      var nm = String(roles[t].name || '').trim();
      if (!nm) continue;
      if (!sdmMap[nm]) {
        sdmMap[nm] = { nama: nm, jabatan: 'Staf IBS', pendidikan: '-', totalOperasi: 0, sebagaiInstrumen: 0, sebagaiSirkuler: 0, sebagaiAnestesi: 0, dinasCitoLuarJam: 0 };
      }
      sdmMap[nm][roles[t].key]++;
      if (!seenInRow[nm]) {
        sdmMap[nm].totalOperasi++;
        if (isCitoLuar) sdmMap[nm].dinasCitoLuarJam++;
        seenInRow[nm] = true;
      }
    }

    var opDoc = String(r.Dokter_Operator || '').trim();
    if (opDoc) {
      if (!dokterMap[opDoc]) dokterMap[opDoc] = { nama: opDoc, peran: 'Dokter Operator', ksm: r.KSM_SMF, total: 0, elektif: 0, cito: 0 };
      dokterMap[opDoc].total++;
      if (String(r.Sifat_Operasi).indexOf('Cito') !== -1) dokterMap[opDoc].cito++;
      else dokterMap[opDoc].elektif++;
    }
    var anDoc = String(r.Dokter_Anestesi || '').trim();
    if (anDoc) {
      if (!dokterMap[anDoc]) dokterMap[anDoc] = { nama: anDoc, peran: 'Dokter Anestesi', ksm: 'Anestesiologi', total: 0, elektif: 0, cito: 0 };
      dokterMap[anDoc].total++;
      if (String(r.Sifat_Operasi).indexOf('Cito') !== -1) dokterMap[anDoc].cito++;
      else dokterMap[anDoc].elektif++;
    }
  }

  var sdmArr = Object.keys(sdmMap).map(function (k) { return sdmMap[k]; });
  var dokArr = Object.keys(dokterMap).map(function (k) { return dokterMap[k]; });
  dokArr.sort(function (a, b) { return b.total - a.total; });
  return { sdmIBS: sdmArr, dokter: dokArr };
}

function getLogHarianValidasiINM(tahun, bulan) {
  var all = readSheetObjects_(SHEET_NAMES.TRX);
  return buildLogHarianValidasiINM_(all, Number(tahun), Number(bulan));
}

function buildLogHarianValidasiINM_(allTrx, tahun, bulan) {
  var daysInMonth = new Date(tahun, bulan, 0).getDate();
  var scRows = [];
  var tundaRows = [];

  for (var d = 1; d <= daysInMonth; d++) {
    var dateStr = tahun + '-' + pad2_(bulan) + '-' + pad2_(d);
    var daySC = [];
    var dayElektif = [];

    for (var i = 0; i < allTrx.length; i++) {
      var r = allTrx[i];
      if (String(r.Tgl_Operasi).slice(0, 10) !== dateStr) continue;
      if (r.Is_SC_Emergensi_Kat1 === 'Ya' && isTerlaksana_(r)) {
        daySC.push(r);
      }
      if (r.Sifat_Operasi === 'Elektif') {
        dayElektif.push(r);
      }
    }

    if (daySC.length === 0) {
      scRows.push({
        tanggal: dateStr, noRM: '-', namaPasien: 'Nihil', t1: '-', t2: '-',
        durasiMenit: '-', statusTarget: 'Nihil', keterangan: 'Tidak ada kasus SC Emergensi Kat I'
      });
    } else {
      for (var s = 0; s < daySC.length; s++) {
        var sc = daySC[s];
        var dm = toNumber_(sc.Durasi_Tanggap_SC_Cito_Menit, 0);
        scRows.push({
          tanggal: dateStr,
          noRM: sc.No_RM,
          namaPasien: sc.Nama_Pasien,
          t1: sc.Jam_Keputusan_Cito_T1,
          t2: sc.Jam_Insisi_Mulai_T2,
          durasiMenit: dm + ' mnt',
          statusTarget: dm <= 30 ? 'TERCAPAI (<=30 mnt)' : 'EVALUASI (>30 mnt)',
          keterangan: sc.Dokter_Operator
        });
      }
    }

    if (dayElektif.length === 0) {
      tundaRows.push({
        tanggal: dateStr, noRM: '-', namaPasien: 'Nihil', ksm: '-',
        jamJadwal: '-', jamInsisi: '-', tundaLebih1Jam: 'Nihil', alasan: 'Tidak ada jadwal operasi elektif'
      });
    } else {
      for (var e = 0; e < dayElektif.length; e++) {
        var el = dayElektif[e];
        var ditunda = el.Status_Pelaksanaan === 'Ditunda' || el.Is_Ditunda_Lebih_1Jam === 'Ya';
        tundaRows.push({
          tanggal: dateStr,
          noRM: el.No_RM,
          namaPasien: el.Nama_Pasien,
          ksm: el.KSM_SMF,
          jamJadwal: el.Jam_Jadwal_Rencana || '-',
          jamInsisi: el.Jam_Insisi_Mulai_T2 || '-',
          tundaLebih1Jam: ditunda ? 'Ya (>1 Jam / Ditunda)' : 'Tidak (Tepat Waktu)',
          alasan: ditunda ? (el.Kategori_Alasan_Tunda_Batal + (el.Alasan_Detail_Tunda_Batal ? ' — ' + el.Alasan_Detail_Tunda_Batal : '')) : '-'
        });
      }
    }
  }

  return {
    tahun: tahun,
    bulan: bulan,
    periode: tahun + '-' + pad2_(bulan),
    scEmergensiHarian: scRows,
    penundaanElektifHarian: tundaRows
  };
}

// ============================================================================
// 7. KEPATUHAN SHIFT, LINGKUNGAN OK, 6 SKP & SDM / PERMASALAHAN RTL
// ============================================================================

function getAutoSensusIBSPreview(tanggal, sif) {
  var dateStr = parseDateParts_(tanggal || nowWibString_('yyyy-MM-dd')).str;
  var all = readSheetObjects_(SHEET_NAMES.TRX);
  var totalTerlaksana = 0, elektif = 0, citoJamKerja = 0, citoLuarJam = 0, ditunda = 0, dibatalkan = 0;

  for (var i = 0; i < all.length; i++) {
    var r = all[i];
    if (String(r.Tgl_Operasi).slice(0, 10) !== dateStr) continue;
    if (sif && sif !== 'SEMUA' && String(r.SIF_Pelaksanaan).indexOf(sif.split(' ')[0]) === -1) continue;
    if (isTerlaksana_(r)) {
      totalTerlaksana++;
      if (r.Sifat_Operasi === 'Elektif') elektif++;
      else if (r.Sifat_Operasi === 'Cito (Dalam Jam Kerja)') citoJamKerja++;
      else if (String(r.Sifat_Operasi).indexOf('Luar Jam') !== -1) citoLuarJam++;
    }
    if (r.Status_Pelaksanaan === 'Ditunda') ditunda++;
    if (r.Status_Pelaksanaan === 'Dibatalkan') dibatalkan++;
  }

  return {
    tanggal: dateStr,
    sif: sif,
    Total_Op_Terlaksana: totalTerlaksana,
    Op_Elektif: elektif,
    Op_Cito_JamKerja: citoJamKerja,
    Op_Cito_LuarJam: citoLuarJam,
    Op_Ditunda: ditunda,
    Op_Dibatalkan: dibatalkan,
    Status_Konfirmasi: totalTerlaksana > 0 ? 'Ada Operasi' : 'Nihil Operasi (Valid Nihil)'
  };
}

function simpanSensusShiftIBS(username, payload) {
  verifyPermission_(username, 'act_tutup_shift');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sh = getSheet_(SHEET_NAMES.SENSUS);
    var p = parseDateParts_(payload.Tanggal || nowWibString_('yyyy-MM-dd'));
    var sif = String(payload.SIF || 'Pagi (07:45-15:45)');
    var idSensus = 'SNS-' + p.str.replace(/-/g, '') + '-' + sif.slice(0, 4).toUpperCase();

    var rowVals = [
      idSensus,
      p.str,
      p.year + '-' + pad2_(p.month),
      getQuarterFromMonth_(p.month),
      p.year,
      sif,
      String(payload.Petugas_PJ || username),
      toNumber_(payload.Total_Op_Terlaksana, 0),
      toNumber_(payload.Op_Elektif, 0),
      toNumber_(payload.Op_Cito_JamKerja, 0),
      toNumber_(payload.Op_Cito_LuarJam, 0),
      toNumber_(payload.Op_Ditunda, 0),
      toNumber_(payload.Op_Dibatalkan, 0),
      String(payload.Status_Konfirmasi || 'Nihil Operasi (Valid Nihil)'),
      String(payload.Catatan_Operan || ''),
      nowWibString_('yyyy-MM-dd HH:mm:ss')
    ];

    var existing = readSheetObjects_(SHEET_NAMES.SENSUS);
    var rowIdx = -1;
    for (var i = 0; i < existing.length; i++) {
      if (String(existing[i].Tanggal).slice(0, 10) === p.str && String(existing[i].SIF) === sif) {
        rowIdx = existing[i]._rowIndex;
        break;
      }
    }
    if (rowIdx > 0) sh.getRange(rowIdx, 1, 1, SENSUS_HEADERS.length).setValues([rowVals]);
    else sh.appendRow(rowVals);

    return { success: true, message: 'Konfirmasi sensus shift ' + sif + ' tanggal ' + p.str + ' tersimpan.' };
  } finally {
    lock.releaseLock();
  }
}

function getMatriksKepatuhanShiftIBS(tahun, bulan) {
  var yr = Number(tahun);
  var mo = Number(bulan);
  var periode = yr + '-' + pad2_(mo);
  var daysInMonth = new Date(yr, mo, 0).getDate();
  var sensus = readSheetObjects_(SHEET_NAMES.SENSUS);

  var map = {};
  for (var i = 0; i < sensus.length; i++) {
    if (String(sensus[i].Periode_Bulan) !== periode) continue;
    var key = String(sensus[i].Tanggal).slice(0, 10) + '|' + String(sensus[i].SIF);
    map[key] = sensus[i];
  }

  var shifts = ['Pagi (07:45-15:45)', 'Sore On-Call', 'Malam On-Call'];
  var todayStr = nowWibString_('yyyy-MM-dd');
  var matrix = [];
  var totalWajib = 0;
  var totalTerisi = 0;

  for (var d = 1; d <= daysInMonth; d++) {
    var dateStr = yr + '-' + pad2_(mo) + '-' + pad2_(d);
    var row = { tanggal: dateStr, hari: d, shifts: {} };
    for (var s = 0; s < shifts.length; s++) {
      var sf = shifts[s];
      var found = map[dateStr + '|' + sf];
      if (dateStr <= todayStr) totalWajib++;
      if (found) {
        if (dateStr <= todayStr) totalTerisi++;
        row.shifts[sf] = {
          status: String(found.Status_Konfirmasi).indexOf('Nihil') !== -1 ? 'NIHIL' : 'ADA_OPERASI',
          total: toNumber_(found.Total_Op_Terlaksana, 0),
          pj: found.Petugas_PJ,
          catatan: found.Catatan_Operan
        };
      } else {
        row.shifts[sf] = {
          status: dateStr > todayStr ? 'MENDATANG' : 'BELUM',
          total: 0,
          pj: '',
          catatan: ''
        };
      }
    }
    matrix.push(row);
  }

  var persen = totalWajib > 0 ? Number(((totalTerisi / totalWajib) * 100).toFixed(1)) : 0;
  return {
    periode: periode,
    shifts: shifts,
    totalWajib: totalWajib,
    totalTerisi: totalTerisi,
    kepatuhanPersen: persen,
    matrix: matrix
  };
}

function simpanLingkunganDanSKP(username, payload) {
  verifyPermission_(username, 'act_lingkungan_skp');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sh = getSheet_(SHEET_NAMES.LINGKUNGAN);
    var p = parseDateParts_(payload.Tanggal || nowWibString_('yyyy-MM-dd'));
    var suhu = toNumber_(payload.Suhu_OK_C, 21);
    var lembap = toNumber_(payload.Kelembapan_Persen, 50);
    var statusSuhu = (suhu >= 19 && suhu <= 24 && lembap >= 40 && lembap <= 60) ? 'Memenuhi Standar' : 'Perlu Evaluasi';
    var idLog = 'ENV-' + p.str.replace(/-/g, '') + '-' + String(payload.Kamar_OK || 'OK-1');

    var rowVals = [
      idLog, p.str, p.year + '-' + pad2_(p.month), getQuarterFromMonth_(p.month), p.year,
      String(payload.SIF || 'Pagi (07:45-15:45)'),
      String(payload.Kamar_OK || 'OK-1'),
      suhu, lembap, statusSuhu,
      String(payload.Cek_HEPA_Tekanan || 'Normal / Positif'),
      String(payload.Cek_Mesin_Anestesi || 'Siap Pakai'),
      String(payload.Cek_Crash_Cart || 'Lengkap & Segel Utuh'),
      String(payload.Status_Dekontaminasi_Kultur || 'Steril / Sesuai Jadwal'),
      toNumber_(payload.SKP1_Identifikasi_Num, 10), toNumber_(payload.SKP1_Identifikasi_Denum, 10),
      toNumber_(payload.SKP2_Komunikasi_Num, 10), toNumber_(payload.SKP2_Komunikasi_Denum, 10),
      toNumber_(payload.SKP3_HighAlert_Num, 10), toNumber_(payload.SKP3_HighAlert_Denum, 10),
      toNumber_(payload.SKP4_TepatLokasiOp_Num, 10), toNumber_(payload.SKP4_TepatLokasiOp_Denum, 10),
      toNumber_(payload.SKP5_HandHygiene_Num, 10), toNumber_(payload.SKP5_HandHygiene_Denum, 10),
      toNumber_(payload.SKP6_CegahJatuh_Num, 10), toNumber_(payload.SKP6_CegahJatuh_Denum, 10),
      String(payload.Petugas_Input || username)
    ];

    sh.appendRow(rowVals);
    return { success: true, message: 'Log Lingkungan ' + payload.Kamar_OK + ' & 6 SKP berhasil disimpan.' };
  } finally {
    lock.releaseLock();
  }
}

function getLingkunganDanSKP(periodeBulan, tahun) {
  var rows = readSheetObjects_(SHEET_NAMES.LINGKUNGAN);
  var filtered = rows.filter(function (r) {
    if (periodeBulan && periodeBulan !== 'ALL') return String(r.Periode_Bulan) === String(periodeBulan);
    if (tahun) return Number(r.Tahun) === Number(tahun);
    return true;
  });
  filtered.sort(function (a, b) { return String(b.Tanggal).localeCompare(String(a.Tanggal)); });
  return { rows: filtered, ringkasanSKP: summarizeSKP_(filtered) };
}

function summarizeSKP_(rows) {
  var defs = [
    { kode: 'SKP 1', nama: 'Ketepatan Identifikasi Pasien', nKey: 'SKP1_Identifikasi_Num', dKey: 'SKP1_Identifikasi_Denum' },
    { kode: 'SKP 2', nama: 'Peningkatan Komunikasi Efektif', nKey: 'SKP2_Komunikasi_Num', dKey: 'SKP2_Komunikasi_Denum' },
    { kode: 'SKP 3', nama: 'Keamanan Obat High-Alert', nKey: 'SKP3_HighAlert_Num', dKey: 'SKP3_HighAlert_Denum' },
    { kode: 'SKP 4', nama: 'Kepastian Tepat Lokasi, Prosedur, Pasien', nKey: 'SKP4_TepatLokasiOp_Num', dKey: 'SKP4_TepatLokasiOp_Denum' },
    { kode: 'SKP 5', nama: 'Kepatuhan Kebersihan Tangan (Hand Hygiene)', nKey: 'SKP5_HandHygiene_Num', dKey: 'SKP5_HandHygiene_Denum' },
    { kode: 'SKP 6', nama: 'Pengurangan Risiko Pasien Jatuh', nKey: 'SKP6_CegahJatuh_Num', dKey: 'SKP6_CegahJatuh_Denum' }
  ];
  return defs.map(function (d) {
    var num = 0, den = 0;
    for (var i = 0; i < rows.length; i++) {
      num += toNumber_(rows[i][d.nKey], 0);
      den += toNumber_(rows[i][d.dKey], 0);
    }
    return {
      kode: d.kode,
      nama: d.nama,
      num: num,
      den: den,
      persen: den > 0 ? Number(((num / den) * 100).toFixed(1)) : null,
      status: den === 0 ? 'TDD' : ((num / den) * 100 >= 100 ? 'TERCAPAI' : 'EVALUASI')
    };
  });
}

function simpanSDMAtauKendalaIBS(username, payload) {
  verifyPermission_(username, 'act_manage_sdm_rtl');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sh = getSheet_(SHEET_NAMES.SDM_KENDALA);
    var isEdit = Boolean(payload.ID_Record);
    var idRec = isEdit ? String(payload.ID_Record) : ('REC-' + new Date().getTime());
    var rowVals = [
      idRec,
      nowWibString_('yyyy-MM-dd HH:mm:ss'),
      String(payload.Tipe_Record || 'PERMASALAHAN_RTL'),
      String(payload.Periode_Bulan || nowWibString_('yyyy-MM')),
      toNumber_(payload.Tahun, Number(nowWibString_('yyyy'))),
      String(payload.Pembuat || username),
      String(payload.Nama_Atau_Masalah || ''),
      String(payload.Jabatan_Atau_Kategori || ''),
      toNumber_(payload.Hari_Kerja, 0),
      toNumber_(payload.Sakit, 0),
      toNumber_(payload.Izin, 0),
      toNumber_(payload.Alpa, 0),
      toNumber_(payload.Cuti, 0),
      toNumber_(payload.Keterlambatan, 0),
      String(payload.Jml_Operasi_Atau_Upaya || ''),
      toNumber_(payload.Dinas_Cito_LuarJam, 0),
      String(payload.Jaga_OnCall_Atau_TargetWaktu || ''),
      String(payload.Status_RTL || 'Proses')
    ];

    if (isEdit) {
      var rows = readSheetObjects_(SHEET_NAMES.SDM_KENDALA);
      var found = -1;
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i].ID_Record) === idRec) {
          found = rows[i]._rowIndex;
          break;
        }
      }
      if (found > 0) sh.getRange(found, 1, 1, SDM_KENDALA_HEADERS.length).setValues([rowVals]);
      else sh.appendRow(rowVals);
    } else {
      sh.appendRow(rowVals);
    }
    return { success: true, idRecord: idRec, message: 'Data berhasil disimpan.' };
  } finally {
    lock.releaseLock();
  }
}

function deleteSDMAtauKendalaIBS(username, idRecord) {
  verifyPermission_(username, 'act_manage_sdm_rtl');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sh = getSheet_(SHEET_NAMES.SDM_KENDALA);
    var rows = readSheetObjects_(SHEET_NAMES.SDM_KENDALA);
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].ID_Record) === String(idRecord)) {
        sh.deleteRow(rows[i]._rowIndex);
        return { success: true, message: 'Data berhasil dihapus.' };
      }
    }
    throw new Error('Record tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

function getSDMDanKendalaIBS(periodeBulan, tahun) {
  var rows = readSheetObjects_(SHEET_NAMES.SDM_KENDALA);
  var sdmBulanan = [];
  var permasalahan = [];
  var logLaporan = [];

  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (periodeBulan && periodeBulan !== 'ALL' && String(r.Periode_Bulan) !== String(periodeBulan)) {
      if (r.Tipe_Record !== 'LOG_LAPORAN') continue;
    } else if (tahun && Number(r.Tahun) !== Number(tahun) && r.Tipe_Record !== 'LOG_LAPORAN') {
      continue;
    }
    if (r.Tipe_Record === 'SDM_BULANAN') sdmBulanan.push(r);
    else if (r.Tipe_Record === 'PERMASALAHAN_RTL') permasalahan.push(r);
    else if (r.Tipe_Record === 'LOG_LAPORAN') logLaporan.push(r);
  }

  return {
    sdmBulanan: sdmBulanan,
    permasalahanRTL: permasalahan,
    logLaporan: logLaporan.slice(-20).reverse()
  };
}

function logReportExport(username, payload) {
  verifyPermission_(username, 'act_export_report');
  var sh = getSheet_(SHEET_NAMES.SDM_KENDALA);
  sh.appendRow([
    'RPT-' + new Date().getTime(),
    nowWibString_('yyyy-MM-dd HH:mm:ss'),
    'LOG_LAPORAN',
    String(payload.periodeLabel || nowWibString_('yyyy-MM')),
    toNumber_(payload.tahun, Number(nowWibString_('yyyy'))),
    String(username),
    String(payload.jenisLaporan || 'PDF Resmi'),
    String(payload.ksmFilter || 'ALL'),
    0, 0, 0, 0, 0, 0,
    String(payload.catatan || 'Ekspor laporan IBS'),
    0,
    String(payload.penandatangan || 'Asep Saepudin, S.Kep., Ners'),
    'Terekspor'
  ]);
  return { success: true };
}

// ============================================================================
// 8. ENGINE ANALITIK & 10 INDIKATOR MUTU RESMI IBS 2025 (ANTI-BUG TDD)
// ============================================================================

function getAnalyticsAndReportDataIBS(params) {
  params = params || {};
  var tipe = String(params.tipePeriode || 'BULANAN').toUpperCase();
  var tahun = Number(params.tahun || nowWibString_('yyyy'));
  var bulan = Number(params.bulan || nowWibString_('MM'));
  var triwulan = String(params.triwulan || getQuarterFromMonth_(bulan)).toUpperCase();
  var ksmFilter = String(params.ksmFilter || 'ALL');

  var monthsIncluded = [];
  var periodeLabel = '';
  var bulanNames = ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

  if (tipe === 'BULANAN') {
    monthsIncluded = [bulan];
    periodeLabel = bulanNames[bulan] + ' ' + tahun;
  } else if (tipe === 'TRIWULAN') {
    var qMap = { Q1: [1, 2, 3], Q2: [4, 5, 6], Q3: [7, 8, 9], Q4: [10, 11, 12] };
    monthsIncluded = qMap[triwulan] || [1, 2, 3];
    periodeLabel = 'Triwulan ' + triwulan + ' (' + bulanNames[monthsIncluded[0]] + ' - ' + bulanNames[monthsIncluded[2]] + ') ' + tahun;
  } else {
    monthsIncluded = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    periodeLabel = 'Tahun ' + tahun;
  }

  var periodStrings = monthsIncluded.map(function (m) { return tahun + '-' + pad2_(m); });
  var allTrx = readSheetObjects_(SHEET_NAMES.TRX);

  var filtered = allTrx.filter(function (r) {
    if (periodStrings.indexOf(String(r.Periode_Bulan)) === -1) return false;
    if (ksmFilter !== 'ALL' && r.KSM_SMF !== ksmFilter) return false;
    return true;
  });

  // Hitung total hari periode untuk produktivitas/hari
  var totalHariPeriode = 0;
  for (var mi = 0; mi < monthsIncluded.length; mi++) {
    totalHariPeriode += new Date(tahun, monthsIncluded[mi], 0).getDate();
  }

  // Hitung 10 Indikator Mutu Resmi IBS 2025 dengan LOGIKA ANTI-BUG TDD
  // Agregasi Triwulan/Tahunan WAJIB Total Numerator / Total Denominator (bukan rata-rata bulan TDD = 0%)
  var indikator10 = compute10MutuIBS_(filtered);

  // Rincian Per-Bulan (untuk Tren Volume & uji visibilitas TDD per bulan)
  var monthlyTrend = [];
  for (var idx = 0; idx < monthsIncluded.length; idx++) {
    var mNum = monthsIncluded[idx];
    var pStr = tahun + '-' + pad2_(mNum);
    var mRows = filtered.filter(function (r) { return String(r.Periode_Bulan) === pStr; });
    var mTerlaksana = mRows.filter(isTerlaksana_);
    var mElektif = mTerlaksana.filter(function (r) { return r.Sifat_Operasi === 'Elektif'; }).length;
    var mCito = mTerlaksana.filter(function (r) { return String(r.Sifat_Operasi).indexOf('Cito') !== -1; }).length;
    var dInM = new Date(tahun, mNum, 0).getDate();
    var mMutu = compute10MutuIBS_(mRows);
    monthlyTrend.push({
      periode: pStr,
      label: bulanNames[mNum].slice(0, 3) + ' ' + tahun,
      totalTerlaksana: mTerlaksana.length,
      elektif: mElektif,
      cito: mCito,
      rataPerHari: Number((mTerlaksana.length / dInM).toFixed(2)),
      isBulanNihil: mTerlaksana.length === 0,
      statusSC: mMutu[0].status,
      capaianSC: mMutu[0].capaian,
      statusPenundaan: mMutu[1].status,
      capaianPenundaan: mMutu[1].capaian,
      statusAldrette: mMutu[4].status,
      capaianAldrette: mMutu[4].capaian
    });
  }

  // Summary umum
  var terlaksana = filtered.filter(isTerlaksana_);
  var elektifCount = terlaksana.filter(function (r) { return r.Sifat_Operasi === 'Elektif'; }).length;
  var citoJam = terlaksana.filter(function (r) { return r.Sifat_Operasi === 'Cito (Dalam Jam Kerja)'; }).length;
  var citoLuar = terlaksana.filter(function (r) { return String(r.Sifat_Operasi).indexOf('Luar Jam') !== -1; }).length;
  var infeksiusCount = terlaksana.filter(function (r) { return r.Status_Infeksi === 'Infeksius'; }).length;
  var ditundaCount = filtered.filter(function (r) { return r.Status_Pelaksanaan === 'Ditunda' || r.Is_Ditunda_Lebih_1Jam === 'Ya'; }).length;
  var batalCount = filtered.filter(function (r) { return r.Status_Pelaksanaan === 'Dibatalkan'; }).length;

  // Top 10 Tindakan, Cara Bayar, Asal Pasien, Cara Keluar & Utilitas OK
  var tindMap = {};
  var bayarMap = {};
  var asalMap = {};
  var keluarMap = {};
  var okMap = { 'OK-1': 0, 'OK-2': 0, 'OK-3': 0 };
  for (var t = 0; t < terlaksana.length; t++) {
    var tr = terlaksana[t];
    var tn = tr.Nama_Tindakan_Operasi || 'Lainnya';
    tindMap[tn] = (tindMap[tn] || 0) + 1;
    var cb = tr.Cara_Bayar || 'Lainnya';
    bayarMap[cb] = (bayarMap[cb] || 0) + 1;
    var asl = tr.Ruangan_Asal || 'Lainnya';
    asalMap[asl] = (asalMap[asl] || 0) + 1;
    var klr = tr.Tujuan_Pasca_Op || 'Lainnya';
    keluarMap[klr] = (keluarMap[klr] || 0) + 1;
    var ok = tr.Kamar_OK || 'OK-1';
    okMap[ok] = (okMap[ok] || 0) + 1;
  }
  var top10Tindakan = Object.keys(tindMap).map(function (k) { return { nama: k, jumlah: tindMap[k] }; })
    .sort(function (a, b) { return b.jumlah - a.jumlah; }).slice(0, 10);
  var caraBayarDist = Object.keys(bayarMap).map(function (k) { return { label: k, jumlah: bayarMap[k] }; })
    .sort(function (a, b) { return b.jumlah - a.jumlah; });
  var asalPasienDist = Object.keys(asalMap).map(function (k) { return { label: k, jumlah: asalMap[k] }; })
    .sort(function (a, b) { return b.jumlah - a.jumlah; });
  var caraKeluarDist = Object.keys(keluarMap).map(function (k) { return { label: k, jumlah: keluarMap[k] }; })
    .sort(function (a, b) { return b.jumlah - a.jumlah; });

  // Kepatuhan Shift, Lingkungan OK, 6 SKP, SDM & Permasalahan
  var sensusAll = readSheetObjects_(SHEET_NAMES.SENSUS).filter(function (s) { return periodStrings.indexOf(String(s.Periode_Bulan)) !== -1; });
  var totalShiftWajib = totalHariPeriode * 3;
  var kepatuhanShiftPersen = totalShiftWajib > 0 ? Number(((sensusAll.length / totalShiftWajib) * 100).toFixed(1)) : 0;

  var envRows = readSheetObjects_(SHEET_NAMES.LINGKUNGAN).filter(function (e) { return periodStrings.indexOf(String(e.Periode_Bulan)) !== -1; });
  var envMemenuhi = envRows.filter(function (e) { return e.Status_Suhu_Kelembapan === 'Memenuhi Standar'; }).length;
  var skpSummary = summarizeSKP_(envRows);

  var sdmKendalaAll = readSheetObjects_(SHEET_NAMES.SDM_KENDALA).filter(function (x) { return periodStrings.indexOf(String(x.Periode_Bulan)) !== -1; });
  var sdmBulanan = sdmKendalaAll.filter(function (x) { return x.Tipe_Record === 'SDM_BULANAN'; });
  var permasalahanRTL = sdmKendalaAll.filter(function (x) { return x.Tipe_Record === 'PERMASALAHAN_RTL'; });

  var rekap22 = buildRekap22ItemKSM_(filtered);
  var indeksTim = buildIndeksTimIBS_(filtered);

  // Profil Kualifikasi SDM & Daftar Master Referensi
  var allRefRows = readSheetObjects_(SHEET_NAMES.REFERENSI);
  var refRows = allRefRows.filter(function (r) { return r.Kategori === 'SDM_IBS'; });
  var kualifikasi = { ners: 0, d3: 0, d4Anestesi: 0, total: refRows.length };
  for (var q = 0; q < refRows.length; q++) {
    var sub = String(refRows[q].Sub_Info || '').toUpperCase();
    if (sub.indexOf('DIV') !== -1 || sub.indexOf('ANESTESI') !== -1) kualifikasi.d4Anestesi++;
    else if (sub.indexOf('NERS') !== -1) kualifikasi.ners++;
    else kualifikasi.d3++;
  }

  // 12-Month Annual Recap Matrix (Jan–Des tahun terpilih) + Evaluasi 10 Mutu 12 Bulan
  var yearAllTrx = allTrx.filter(function (r) {
    if (Number(r.Tahun) !== tahun) return false;
    if (ksmFilter !== 'ALL' && r.KSM_SMF !== ksmFilter) return false;
    return true;
  });
  var annualBreakdown = buildAnnual12MonthRecapIBS_(yearAllTrx, tahun, allRefRows);
  var timPelaksana = buildTimPelaksanaAnalyticsIBS_(terlaksana, yearAllTrx, allRefRows);

  // Tren Harian Jumlah Pasien Operasi (Deteksi Lonjakan)
  var dailyMap = {};
  for (var di = 0; di < terlaksana.length; di++) {
    var dr = terlaksana[di];
    var dKey = String(dr.Tgl_Operasi || '').slice(0, 10);
    if (!dKey) continue;
    if (!dailyMap[dKey]) {
      dailyMap[dKey] = { total: 0, elektif: 0, cito: 0, pagi: 0, sore: 0, malam: 0, ok1: 0, ok2: 0, ok3: 0 };
    }
    dailyMap[dKey].total++;
    if (String(dr.Sifat_Operasi).indexOf('Cito') !== -1) dailyMap[dKey].cito++;
    else dailyMap[dKey].elektif++;
    var sft = String(dr.SIF_Pelaksanaan || '');
    if (sft.indexOf('Malam') !== -1) dailyMap[dKey].malam++;
    else if (sft.indexOf('Sore') !== -1) dailyMap[dKey].sore++;
    else dailyMap[dKey].pagi++;
    var okCode = String(dr.Kamar_OK || 'OK-1');
    if (okCode === 'OK-2') dailyMap[dKey].ok2++;
    else if (okCode === 'OK-3') dailyMap[dKey].ok3++;
    else dailyMap[dKey].ok1++;
  }
  var dailyTrend = [];
  var peakCount = 0;
  var peakDate = '';
  var todayCutoff = nowWibString_('yyyy-MM-dd');
  for (var dmIdx = 0; dmIdx < monthsIncluded.length; dmIdx++) {
    var mNo = monthsIncluded[dmIdx];
    var daysCnt = new Date(tahun, mNo, 0).getDate();
    for (var dayNo = 1; dayNo <= daysCnt; dayNo++) {
      var iso = tahun + '-' + pad2_(mNo) + '-' + pad2_(dayNo);
      if (monthsIncluded.length > 1 && iso > todayCutoff && !dailyMap[iso]) continue;
      var bucket = dailyMap[iso] || { total: 0, elektif: 0, cito: 0, pagi: 0, sore: 0, malam: 0, ok1: 0, ok2: 0, ok3: 0 };
      if (bucket.total > peakCount) {
        peakCount = bucket.total;
        peakDate = iso;
      }
      dailyTrend.push({
        date: iso,
        label: pad2_(dayNo) + '/' + pad2_(mNo) + '/' + tahun,
        total: bucket.total,
        elektif: bucket.elektif,
        cito: bucket.cito,
        pagi: bucket.pagi,
        sore: bucket.sore,
        malam: bucket.malam,
        ok1: bucket.ok1,
        ok2: bucket.ok2,
        ok3: bucket.ok3
      });
    }
  }
  var peakParts = peakDate ? peakDate.split('-') : [];
  var dailyTrendMeta = {
    totalPasien: terlaksana.length,
    peakDate: peakDate,
    peakLabel: peakParts.length === 3 ? (peakParts[2] + '/' + peakParts[1] + '/' + peakParts[0]) : '-',
    peakCount: peakCount
  };

  // Auto-generated Evaluasi & RTL PDSA untuk pratinjau PDF & PPTX
  var belumTercapai = indikator10.filter(function (x) { return x.status === 'EVALUASI'; });
  var tddList = indikator10.filter(function (x) { return x.status === 'TDD'; });
  var pdsaNarrative = 'Periode ' + periodeLabel + ' mencatat ' + terlaksana.length + ' operasi terlaksana (' + elektifCount + ' Terencana/Elektif dan '
    + (citoJam + citoLuar) + ' Darurat/Cito). '
    + (belumTercapai.length === 0
      ? 'Seluruh indikator mutu dengan denominator aktif telah TERCAPAI sesuai standar Instalasi Bedah Sentral 2025. Pertahankan kepatuhan Checklist Keselamatan Bedah, Penandaan Lokasi Operasi, dan respon operasi darurat 24 jam.'
      : ('Terdapat ' + belumTercapai.length + ' indikator memerlukan evaluasi dan tindak lanjut: '
        + belumTercapai.map(function (b) { return b.kode + ' (' + b.capaianText + ' vs ' + b.targetLabel + ')'; }).join('; ')
        + '. Tindak lanjut: audit kepatuhan harian Penanggung Jawab Shift, optimasi alur pra-anestesi H-1, dan percepatan aktivasi tim jaga.'))
    + (tddList.length > 0 ? (' Terdapat ' + tddList.length + ' indikator berstatus Tidak Dapat Dinilai karena tidak terdapat kasus denominator pada periode ini.') : '');

  return {
    periodeInfo: {
      tipePeriode: tipe,
      tahun: tahun,
      bulan: bulan,
      triwulan: triwulan,
      ksmFilter: ksmFilter,
      periodeLabel: periodeLabel,
      monthsIncluded: periodStrings
    },
    kpiSummary: {
      totalJadwal: filtered.length,
      totalTerlaksana: terlaksana.length,
      rataOperasiPerHari: Number((terlaksana.length / Math.max(1, totalHariPeriode)).toFixed(2)),
      elektif: elektifCount,
      citoJamKerja: citoJam,
      citoLuarJam: citoLuar,
      totalCito: citoJam + citoLuar,
      infeksius: infeksiusCount,
      ditunda: ditundaCount,
      dibatalkan: batalCount,
      kepatuhanShiftPersen: kepatuhanShiftPersen,
      totalShiftTerisi: sensusAll.length,
      totalShiftWajib: totalShiftWajib,
      envTotalCek: envRows.length,
      envMemenuhiPersen: envRows.length > 0 ? Number(((envMemenuhi / envRows.length) * 100).toFixed(1)) : null
    },
    indikator10: indikator10,
    monthlyTrend: monthlyTrend,
    dailyTrend: dailyTrend,
    dailyTrendMeta: dailyTrendMeta,
    annualBreakdown: annualBreakdown,
    pdsaNarrative: pdsaNarrative,
    rekap22ItemKSM: rekap22,
    top10Tindakan: top10Tindakan,
    caraBayarDist: caraBayarDist,
    asalPasienDist: asalPasienDist,
    caraKeluarDist: caraKeluarDist,
    timPelaksana: timPelaksana,
    utilitasOK: okMap,
    skpSummary: skpSummary,
    envRows: envRows.slice(0, 30),
    indeksTim: indeksTim,
    kualifikasiSDM: kualifikasi,
    sdmBulanan: sdmBulanan,
    permasalahanRTL: permasalahanRTL,
    rawOperasi: {
      elektif: filtered.filter(function (x) { return x.Sifat_Operasi === 'Elektif'; }),
      cito: filtered.filter(function (x) { return String(x.Sifat_Operasi).indexOf('Cito') !== -1; }),
      infeksius: filtered.filter(function (x) { return x.Status_Infeksi === 'Infeksius'; }),
      tundaBatal: filtered.filter(function (x) { return x.Status_Pelaksanaan === 'Ditunda' || x.Status_Pelaksanaan === 'Dibatalkan' || x.Is_Ditunda_Lebih_1Jam === 'Ya'; })
    }
  };
}

function getRefValuesByKat_(allRefRows, kat, fallbackArr) {
  var vals = [];
  if (allRefRows && allRefRows.length > 0) {
    for (var i = 0; i < allRefRows.length; i++) {
      if (String(allRefRows[i].Kategori || '').toUpperCase() === kat) {
        var v = String(allRefRows[i].Nilai || '').trim();
        if (v && vals.indexOf(v) === -1) vals.push(v);
      }
    }
  }
  return vals.length > 0 ? vals : fallbackArr;
}

function buildTimPelaksanaAnalyticsIBS_(periodTerlaksana, yearAllTrx, allRefRows) {
  var yearTerlaksana = yearAllTrx.filter(isTerlaksana_);
  var roles = [
    { key: 'dokterOperator', title: 'Dokter Operator', field: 'Dokter_Operator', refKat: 'DOKTER_OPERATOR' },
    { key: 'dokterAnestesi', title: 'Dokter Anestesi', field: 'Dokter_Anestesi', refKat: 'DOKTER_ANESTESI' },
    { key: 'penataAnestesi', title: 'Penata Anestesi', field: 'Penata_Anestesi', refKat: null },
    { key: 'perawatInstrumen', title: 'Perawat Instrumen', field: 'Perawat_Instrumen', refKat: null },
    { key: 'perawatSirkuler', title: 'Perawat Sirkuler', field: 'Perawat_Sirkuler', refKat: null }
  ];

  var out = {};
  for (var ri = 0; ri < roles.length; ri++) {
    var role = roles[ri];
    var pMap = {};
    var yMap = {};
    var totals = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    var grandTotal = 0;

    if (role.refKat) {
      var refNames = getRefValuesByKat_(allRefRows, role.refKat, []);
      for (var k = 0; k < refNames.length; k++) {
        pMap[refNames[k]] = { nama: refNames[k], jumlah: 0, elektif: 0, cito: 0 };
        yMap[refNames[k]] = { label: refNames[k], months: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], total: 0 };
      }
    }

    for (var pi = 0; pi < periodTerlaksana.length; pi++) {
      var pr = periodTerlaksana[pi];
      var pName = String(pr[role.field] || '').trim();
      if (!pName) continue;
      if (!pMap[pName]) pMap[pName] = { nama: pName, jumlah: 0, elektif: 0, cito: 0 };
      pMap[pName].jumlah++;
      if (String(pr.Sifat_Operasi || '').indexOf('Cito') !== -1) pMap[pName].cito++;
      else pMap[pName].elektif++;
    }

    for (var yi = 0; yi < yearTerlaksana.length; yi++) {
      var yrRow = yearTerlaksana[yi];
      var yName = String(yrRow[role.field] || '').trim();
      if (!yName) continue;
      var parts = String(yrRow.Periode_Bulan || '').split('-');
      var mIdx = parts.length === 2 ? (Number(parts[1]) - 1) : -1;
      if (mIdx < 0 || mIdx > 11) continue;
      if (!yMap[yName]) yMap[yName] = { label: yName, months: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], total: 0 };
      yMap[yName].months[mIdx]++;
      yMap[yName].total++;
      totals[mIdx]++;
      grandTotal++;
    }

    var periodRanking = Object.keys(pMap).map(function (name) { return pMap[name]; })
      .sort(function (a, b) { return a.nama.localeCompare(b.nama); });
    var annualRows = Object.keys(yMap).map(function (name) { return yMap[name]; })
      .sort(function (a, b) { return a.label.localeCompare(b.label); });

    out[role.key] = {
      key: role.key,
      title: role.title,
      periodRanking: periodRanking,
      annualRows: annualRows,
      annualTotals: totals,
      annualGrandTotal: grandTotal
    };
  }
  return out;
}

function buildAnnual12MonthRecapIBS_(yearRows, tahun, allRefRows) {
  var monthShort = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var caraBayarLabels = getRefValuesByKat_(allRefRows, 'CARA_BAYAR', ['BPJS Kesehatan', 'UHC', 'Umum', 'Asuransi', 'Perusahaan', 'Jaminan']);
  var asalPasienLabels = getRefValuesByKat_(allRefRows, 'RUANGAN_ASAL', [
    'IGD', 'Rawat Jalan', 'Ranap Fatmawati', 'Ranap Sutan Syahrir', 'Ranap M. Hatta',
    'Ranap Soekarni', 'Ranap Soekarno', 'VK', 'ICU', 'PICU', 'NICU', 'Perina', 'Ponek'
  ]);
  var caraKeluarLabels = getRefValuesByKat_(allRefRows, 'TUJUAN_PASCA_OP', [
    'ODC (One Day Care)', 'Ranap Soekarno', 'Ranap M. Hatta', 'Ranap Sutan Syahrir',
    'Ranap Fatmawati', 'Ranap Soekarni', 'IGD', 'Perinatologi', 'PICU', 'NICU',
    'ICU', 'HCU', 'IBS', 'Meninggal'
  ]);

  var okRows = readSheetObjects_(SHEET_NAMES.KAMAR_OK);
  var kamarOKLabels = [];
  for (var oi = 0; oi < okRows.length; oi++) {
    var okCode = String(okRows[oi].Kode_OK || '').trim();
    if (okCode && kamarOKLabels.indexOf(okCode) === -1) kamarOKLabels.push(okCode);
  }
  if (kamarOKLabels.length === 0) kamarOKLabels = ['OK-1', 'OK-2', 'OK-3'];

  var tabs = {
    sifat: ['Elektif', 'Cito (Dalam Jam Kerja)', 'Cito (Di Luar Jam Kerja / On-Call)', 'ODCS'],
    shift: ['Pagi (07:45-15:45)', 'Sore On-Call', 'Malam On-Call'],
    kamarOK: kamarOKLabels,
    ksm: ['Bedah Umum', 'Bedah Kebidanan', 'Bedah Ortopedi', 'Bedah Lainnya'],
    luka: ['Operasi Bersih', 'Operasi Bersih Tercemar', 'Operasi Tercemar', 'Operasi Kotor'],
    golongan: ['Operasi Kecil', 'Operasi Sedang', 'Operasi Besar', 'Operasi Khusus'],
    anestesi: ['Anestesi Umum (General)', 'Anestesi Regional', 'Anestesi Lokal', 'Anestesi Konversi'],
    caraBayar: caraBayarLabels,
    asalPasien: asalPasienLabels,
    caraKeluar: caraKeluarLabels,
    gender: ['Laki-laki', 'Perempuan']
  };

  function makeMatrix(labels, getter, allowDynamicAppend) {
    var dynamicLabels = labels.slice();
    var rowsOut = dynamicLabels.map(function (lbl) {
      return { label: lbl, months: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], total: 0 };
    });
    var totals = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    var grandTotal = 0;

    for (var i = 0; i < yearRows.length; i++) {
      var r = yearRows[i];
      if (!isTerlaksana_(r)) continue;
      var parts = String(r.Periode_Bulan || '').split('-');
      var mIdx = parts.length === 2 ? (Number(parts[1]) - 1) : -1;
      if (mIdx < 0 || mIdx > 11) continue;
      var val = String(getter(r) || '').trim();
      var rowIdx = dynamicLabels.indexOf(val);
      if (rowIdx === -1) {
        if (allowDynamicAppend && val) {
          dynamicLabels.push(val);
          rowsOut.push({ label: val, months: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], total: 0 });
          rowIdx = rowsOut.length - 1;
        } else {
          rowIdx = rowsOut.length - 1;
        }
      }
      if (rowIdx >= 0 && rowsOut[rowIdx]) {
        rowsOut[rowIdx].months[mIdx]++;
        rowsOut[rowIdx].total++;
        totals[mIdx]++;
        grandTotal++;
      }
    }
    return { rows: rowsOut, totals: totals, grandTotal: grandTotal };
  }

  var officialMeta = [
    {
      reportTitle: 'LAPORAN INDIKATOR MUTU WAKTU TANGGAP OPERASI SEKSIO SESAREA EMERGENSI',
      numLabel: 'Jumlah pasien Seksio Sesarea Emergensi Kategori I dengan waktu tanggap ≤ 30 menit',
      denLabel: 'Jumlah seluruh pasien Seksio Sesarea Emergensi Kategori I',
      targetFormatted: '80.00%'
    },
    {
      reportTitle: 'LAPORAN INDIKATOR MUTU PENUNDAAN OPERASI ELEKTIF',
      numLabel: 'Jumlah pasien yang jadwal operasinya tertunda lebih dari 1 jam',
      denLabel: 'Jumlah pasien operasi elektif',
      targetFormatted: '5.00%'
    },
    {
      reportTitle: 'LAPORAN INDIKATOR MUTU WAKTU TUNGGU OPERASI ELEKTIF',
      numLabel: 'Jumlah Pasien Operasi Elektif (≤ 2 hari)',
      denLabel: 'Jumlah Pasien Operasi Elektif Observasi',
      targetFormatted: '100.00%'
    },
    {
      reportTitle: 'LAPORAN INDIKATOR MUTU KEPATUHAN PELAKSANAAN SIGN IN - TIME OUT - SIGN OUT PADA PASIEN OPERASI',
      numLabel: 'Jumlah Pasien Prosedur Checklist Lengkap (Sign In, Time Out, Sign Out)',
      denLabel: 'Jumlah Seluruh Pasien Operasi',
      targetFormatted: '100.00%'
    },
    {
      reportTitle: 'LAPORAN INDIKATOR MUTU ANESTESI DAN SEDASI',
      numLabel: 'Jumlah pemindahan pasien dari ruang pulih kamar operasi ke ruang rawat inap dengan Aldrette Score 8-10',
      denLabel: 'Jumlah seluruh pemindahan pasien dari ruang pulih kamar operasi ke ruang rawat inap',
      targetFormatted: '100.00%'
    },
    {
      reportTitle: 'LAPORAN INDIKATOR MUTU TIDAK ADA KEJADIAN TERTINGGALNYA BENDA ASING PADA TUBUH PASIEN SETELAH OPERASI',
      numLabel: 'Jumlah tindakan operasi dengan tidak ada kejadian benda asing tertinggal di tubuh pasien',
      denLabel: 'Jumlah seluruh pasien operasi dalam 1 bulan',
      targetFormatted: '100.00%'
    },
    {
      reportTitle: 'LAPORAN INDIKATOR MUTU KEJADIAN KEMATIAN DI MEJA OPERASI',
      numLabel: 'Jumlah kematian di meja operasi',
      denLabel: 'Jumlah seluruh tindakan operasi dalam 1 bulan',
      targetFormatted: '0.00%'
    },
    {
      reportTitle: 'LAPORAN INDIKATOR MUTU KEJADIAN OPERASI SALAH SISI',
      numLabel: 'Jumlah operasi yang tidak salah sisi',
      denLabel: 'Jumlah seluruh tindakan operasi dalam 1 bulan',
      targetFormatted: '100.00%'
    },
    {
      reportTitle: 'LAPORAN INDIKATOR MUTU KEJADIAN TINDAKAN OPERASI',
      numLabel: 'Jumlah operasi yang tidak salah prosedur / tindakan operasi',
      denLabel: 'Jumlah seluruh tindakan operasi dalam 1 bulan',
      targetFormatted: '100.00%'
    },
    {
      reportTitle: 'LAPORAN INDIKATOR MUTU TIDAK DILAKUKANNYA PENANDAAN LOKASI OPERASI',
      numLabel: 'Jumlah operasi yang tidak salah lokasi operasi (dilakukan penandaan lokasi)',
      denLabel: 'Jumlah seluruh tindakan operasi dalam bulan tersebut',
      targetFormatted: '100.00%'
    }
  ];

  // 10 Indikator Mutu per bulan (Jan–Des) + Agregasi Tahunan Anti-Bug TDD
  var monthlyInds = [];
  var monthlyPics = [];
  for (var m = 1; m <= 12; m++) {
    var pStr = tahun + '-' + pad2_(m);
    var mRows = yearRows.filter(function (r) { return String(r.Periode_Bulan) === pStr; });
    monthlyInds.push(compute10MutuIBS_(mRows));
    var picName = '';
    for (var pr = mRows.length - 1; pr >= 0; pr--) {
      if (mRows[pr].Petugas_Input) { picName = String(mRows[pr].Petugas_Input); break; }
    }
    monthlyPics.push(picName || (mRows.length > 0 ? 'Ka. Inst IBS' : '-'));
  }
  var annualInds = compute10MutuIBS_(yearRows);
  var mutu12Bulan = annualInds.map(function (ind, idx) {
    var meta = officialMeta[idx] || { reportTitle: ind.judul, numLabel: 'Numerator', denLabel: 'Denominator', targetFormatted: ind.targetLabel };
    var cells = [];
    for (var m = 0; m < 12; m++) {
      var c = monthlyInds[m][idx];
      cells.push({
        text: c.capaianText,
        value: c.capaian,
        status: c.status,
        num: c.numerator,
        den: c.denominator,
        pic: monthlyPics[m]
      });
    }
    return {
      kode: ind.kode,
      kategori: ind.kategori,
      judul: ind.judul,
      reportTitle: meta.reportTitle,
      numLabel: meta.numLabel,
      denLabel: meta.denLabel,
      targetLabel: ind.targetLabel,
      targetFormatted: meta.targetFormatted,
      targetVal: ind.targetVal,
      targetOp: ind.targetOp,
      months: cells,
      annualText: ind.capaianText,
      annualValue: ind.capaian,
      annualStatus: ind.status,
      annualNum: ind.numerator,
      annualDen: ind.denominator,
      annualPic: 'Asep Saepudin, S.Kep., Ners'
    };
  });

  return {
    tahun: tahun,
    monthHeaders: monthShort,
    matrices: {
      sifat: makeMatrix(tabs.sifat, function (r) { return r.Sifat_Operasi || 'Elektif'; }),
      shift: makeMatrix(tabs.shift, function (r) {
        var s = String(r.SIF_Pelaksanaan || '');
        if (s.indexOf('Malam') !== -1) return 'Malam On-Call';
        if (s.indexOf('Sore') !== -1) return 'Sore On-Call';
        return 'Pagi (07:45-15:45)';
      }),
      kamarOK: makeMatrix(tabs.kamarOK, function (r) { return r.Kamar_OK || 'OK-1'; }, true),
      ksm: makeMatrix(tabs.ksm, function (r) {
        var k = r.KSM_SMF || '';
        return tabs.ksm.indexOf(k) !== -1 ? k : 'Bedah Lainnya';
      }),
      luka: makeMatrix(tabs.luka, function (r) { return r.Klasifikasi_Luka || 'Operasi Bersih'; }),
      golongan: makeMatrix(tabs.golongan, function (r) { return r.Golongan_Operasi || 'Operasi Sedang'; }),
      anestesi: makeMatrix(tabs.anestesi, function (r) { return r.Jenis_Anestesi || 'Anestesi Umum (General)'; }),
      caraBayar: makeMatrix(tabs.caraBayar, function (r) { return r.Cara_Bayar || 'BPJS Kesehatan'; }, true),
      asalPasien: makeMatrix(tabs.asalPasien, function (r) { return r.Ruangan_Asal || 'IGD'; }, true),
      caraKeluar: makeMatrix(tabs.caraKeluar, function (r) { return r.Tujuan_Pasca_Op || 'Ranap Soekarno'; }, true),
      gender: makeMatrix(tabs.gender, function (r) { return r.Jenis_Kelamin || 'Perempuan'; })
    },
    mutu12Bulan: mutu12Bulan
  };
}

function evalIndikator_(kode, kategori, judul, num, den, targetOp, targetVal, targetLabel, extra) {
  if (den === 0) {
    return {
      kode: kode,
      kategori: kategori,
      judul: judul,
      numerator: 0,
      denominator: 0,
      capaian: null,
      capaianText: 'TDD',
      targetLabel: targetLabel,
      targetVal: targetVal,
      targetOp: targetOp,
      status: 'TDD',
      analisa: 'Belum dapat dinilai karena tidak terdapat kasus denominator pada periode ini',
      rincianKSM: extra || null
    };
  }
  var pct = Number(((num / den) * 100).toFixed(2));
  var ok = false;
  if (targetOp === '>=') ok = pct >= targetVal;
  else if (targetOp === '<=') ok = pct <= targetVal;
  else if (targetOp === '==') ok = pct === targetVal;

  return {
    kode: kode,
    kategori: kategori,
    judul: judul,
    numerator: num,
    denominator: den,
    capaian: pct,
    capaianText: pct + '%',
    targetLabel: targetLabel,
    targetVal: targetVal,
    targetOp: targetOp,
    status: ok ? 'TERCAPAI' : 'EVALUASI',
    analisa: ok
      ? ('Memenuhi standar mutu (' + num + '/' + den + ' = ' + pct + '% vs target ' + targetLabel + ').')
      : ('Perlu evaluasi dan tindak lanjut (' + num + '/' + den + ' = ' + pct + '% vs target ' + targetLabel + ').'),
    rincianKSM: extra || null
  };
}

function compute10MutuIBS_(rows) {
  var terlaksana = rows.filter(isTerlaksana_);
  var elektifAll = rows.filter(function (r) { return r.Sifat_Operasi === 'Elektif'; });
  var elektifTerlaksana = terlaksana.filter(function (r) { return r.Sifat_Operasi === 'Elektif'; });

  // 1. INM 1: Waktu Tanggap SC Emergensi Kat I (<= 30 mnt, Target >= 80%)
  var scKat1 = terlaksana.filter(function (r) { return r.Is_SC_Emergensi_Kat1 === 'Ya'; });
  var scTepat = scKat1.filter(function (r) {
    var m = toNumber_(r.Durasi_Tanggap_SC_Cito_Menit, 999);
    return m >= 0 && m <= 30;
  }).length;
  var inm1 = evalIndikator_('INM 1', 'INM', 'Waktu Tanggap Operasi Seksio Sesarea Emergensi (<= 30 mnt)', scTepat, scKat1.length, '>=', 80, '>= 80%');

  // 2. INM 2: Penundaan Operasi Elektif (> 1 jam / Ditunda, Target <= 5%) + per KSM
  var tundaElektif = elektifAll.filter(function (r) { return r.Status_Pelaksanaan === 'Ditunda' || r.Is_Ditunda_Lebih_1Jam === 'Ya'; });
  var ksmTunda = buildKsmBreakdown_(elektifAll, function (r) { return r.Status_Pelaksanaan === 'Ditunda' || r.Is_Ditunda_Lebih_1Jam === 'Ya'; });
  var inm2 = evalIndikator_('INM 2', 'INM', 'Penundaan Operasi Elektif (> 1 Jam / Ditunda)', tundaElektif.length, elektifAll.length, '<=', 5, '<= 5%', ksmTunda);

  // 3. IMU 1: Waktu Tunggu Operasi Elektif (<= 2 hari, Target 100%)
  var tungguTepat = elektifTerlaksana.filter(function (r) {
    var h = toNumber_(r.Waktu_Tunggu_Elektif_Hari, 0);
    return h <= 2;
  }).length;
  var imu1 = evalIndikator_('IMU 1', 'IMU', 'Waktu Tunggu Operasi Elektif (<= 2 Hari)', tungguTepat, elektifTerlaksana.length, '>=', 100, '100%');

  // 4. IMU 2: Kepatuhan Pelaksanaan Sign In - Time Out - Sign Out (WHO SSC, Target 100%)
  var sscLengkap = terlaksana.filter(function (r) { return r.Status_SSC_Lengkap === 'Lengkap'; }).length;
  var imu2 = evalIndikator_('IMU 2', 'IMU', 'Kepatuhan Pelaksanaan Sign In - Time Out - Sign Out (WHO SSC)', sscLengkap, terlaksana.length, '>=', 100, '100%');

  // 5. IMU 3: Anestesi & Sedasi: Ketepatan Penilaian Aldrette Score 8-10 di Ruang Pulih (Target 100%)
  var pacuList = terlaksana.filter(function (r) {
    return (r.Status_Pelaksanaan === 'Selesai' || r.Status_Pelaksanaan === 'PACU') && r.Ketepatan_Penilaian_Aldrette !== 'N/A';
  });
  var aldretteTepat = pacuList.filter(function (r) { return r.Ketepatan_Penilaian_Aldrette === 'Tepat'; }).length;
  var imu3 = evalIndikator_('IMU 3', 'IMU', 'Anestesi dan Sedasi (Aldrette Score 8–10 Ruang Pulih)', aldretteTepat, pacuList.length, '>=', 100, '100%');

  // 6. IMU 4: Tidak Ada Kejadian Tertinggalnya Benda Asing (Instrumen / Kassa, Target 100%)
  var bebasBenda = terlaksana.filter(function (r) {
    return r.Insiden_Tertinggal_Instrumen !== 'Ada' && r.Insiden_Tertinggal_Kassa_BendaAsing !== 'Ada';
  }).length;
  var ksmBenda = buildKsmBreakdown_(terlaksana, function (r) {
    return r.Insiden_Tertinggal_Instrumen !== 'Ada' && r.Insiden_Tertinggal_Kassa_BendaAsing !== 'Ada';
  });
  var imu4 = evalIndikator_('IMU 4', 'IMU', 'Tidak Ada Kejadian Tertinggalnya Benda Asing (Instrumen & Kassa)', bebasBenda, terlaksana.length, '>=', 100, '100%', ksmBenda);

  // 7. IMU 5: Kejadian Kematian di Meja Operasi / Sentinel (Target 0%)
  var kematian = terlaksana.filter(function (r) { return r.Meninggal_Meja_Op === 'Ya'; }).length;
  var ksmKematian = buildKsmBreakdown_(terlaksana, function (r) { return r.Meninggal_Meja_Op === 'Ya'; });
  var imu5 = evalIndikator_('IMU 5', 'IMU', 'Kejadian Kematian di Meja Operasi / Sentinel', kematian, terlaksana.length, '<=', 0, '0%', ksmKematian);

  // 8. IMU 6: Tidak Adanya Kejadian Operasi Salah Sisi (Target 100%)
  var tidakSalahSisi = terlaksana.filter(function (r) { return r.Insiden_Salah_Sisi !== 'Ada'; }).length;
  var imu6 = evalIndikator_('IMU 6', 'IMU', 'Tidak Adanya Kejadian Operasi Salah Sisi', tidakSalahSisi, terlaksana.length, '>=', 100, '100%');

  // 9. IMU 7: Tidak Adanya Kejadian Salah Tindakan Operasi (Target 100%)
  var tidakSalahTindakan = terlaksana.filter(function (r) { return r.Insiden_Salah_Tindakan !== 'Ada'; }).length;
  var imu7 = evalIndikator_('IMU 7', 'IMU', 'Tidak Adanya Kejadian Salah Tindakan Operasi', tidakSalahTindakan, terlaksana.length, '>=', 100, '100%');

  // 10. IMU 8: Tidak Dilakukannya Salah Penandaan Lokasi Operasi (Site Marking & Betul Pasien, Target 100%)
  var siteTepat = terlaksana.filter(function (r) {
    return r.Site_Marking_Betul_Sayatan === 'Ya' && r.Betul_Pasien_Identitas === 'Ya';
  }).length;
  var ksmSite = buildKsmBreakdown_(terlaksana, function (r) {
    return r.Site_Marking_Betul_Sayatan === 'Ya' && r.Betul_Pasien_Identitas === 'Ya';
  });
  var imu8 = evalIndikator_('IMU 8', 'IMU', 'Ketepatan Penandaan Lokasi Operasi (Site Marking & Betul Pasien)', siteTepat, terlaksana.length, '>=', 100, '100%', ksmSite);

  return [inm1, inm2, imu1, imu2, imu3, imu4, imu5, imu6, imu7, imu8];
}

function buildKsmBreakdown_(rows, numPred) {
  var ksms = ['Bedah Umum', 'Bedah Kebidanan'];
  var out = {};
  for (var i = 0; i < ksms.length; i++) {
    var k = ksms[i];
    var sub = rows.filter(function (r) { return r.KSM_SMF === k; });
    var n = sub.filter(numPred).length;
    out[k] = {
      num: n,
      den: sub.length,
      persen: sub.length === 0 ? 'TDD' : Number(((n / sub.length) * 100).toFixed(1)) + '%'
    };
  }
  return out;
}

// ============================================================================
// 9. OTOMATISASI PENGINGAT SHIFT, REKAP 23:55 & DATA DUMMY UJI TDD
// ============================================================================

function cekKepatuhanDanKirimPengingatIBS() {
  var today = nowWibString_('yyyy-MM-dd');
  var jam = Number(nowWibString_('HH'));
  var targetShift = jam < 18 ? 'Pagi (07:45-15:45)' : (jam < 23 ? 'Sore On-Call' : 'Malam On-Call');

  var sensus = readSheetObjects_(SHEET_NAMES.SENSUS);
  var sudahSensus = sensus.some(function (s) {
    return String(s.Tanggal).slice(0, 10) === today && String(s.SIF) === targetShift;
  });

  var env = readSheetObjects_(SHEET_NAMES.LINGKUNGAN);
  var sudahEnv = env.some(function (e) {
    return String(e.Tanggal).slice(0, 10) === today;
  });

  if (sudahSensus && sudahEnv) return { notified: false, reason: 'Sudah lengkap' };

  var pesan = '[SIM-IBS RSUD RENGASDENGKLOK]\n'
    + 'Pengingat Kepatuhan Shift — ' + today + '\n'
    + 'Shift: ' + targetShift + '\n'
    + (!sudahSensus ? '- Sensus / Konfirmasi Tutup Shift (termasuk Nihil Operasi) BELUM diisi.\n' : '')
    + (!sudahEnv ? '- Cek Suhu/Kelembapan/HEPA Kamar OK hari ini BELUM diisi.\n' : '')
    + 'Mohon segera dilengkapi agar Log Validasi INM & Kepatuhan Shift akurat.';

  if (EMAIL_NOTIF_IBS) {
    try {
      MailApp.sendEmail(EMAIL_NOTIF_IBS, '[SIM-IBS] Pengingat Tutup Shift ' + today, pesan);
    } catch (e) {}
  }

  if (TELEGRAM_BOT_TOKEN && TELEGRAM_BOT_TOKEN.indexOf('ISI_') === -1 && TELEGRAM_CHAT_ID) {
    try {
      UrlFetchApp.fetch('https://api.telegram.org/bot' + TELEGRAM_BOT_TOKEN + '/sendMessage', {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text: pesan }),
        muteHttpExceptions: true
      });
    } catch (e) {}
  }
  return { notified: true, pesan: pesan };
}

function rekapOtomatisHarianIBS2355() {
  var sh = getSheet_(SHEET_NAMES.KAMAR_OK);
  var rows = readSheetObjects_(SHEET_NAMES.KAMAR_OK);
  var trx = readSheetObjects_(SHEET_NAMES.TRX);
  var activeIds = {};
  for (var i = 0; i < trx.length; i++) {
    if (trx[i].Status_Pelaksanaan === 'Berlangsung') activeIds[trx[i].ID_Operasi] = true;
  }
  for (var k = 0; k < rows.length; k++) {
    if (rows[k].Status_OK_Saat_Ini === 'SEDANG_OPERASI' && !activeIds[rows[k].ID_Operasi_Aktif]) {
      sh.getRange(rows[k]._rowIndex, 5, 1, 2).setValues([['READY', '']]);
    }
  }
  return { success: true, timestamp: nowWibString_() };
}

function pasangTriggerIBSOtomatis() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    var fn = triggers[i].getHandlerFunction();
    if (fn === 'cekKepatuhanDanKirimPengingatIBS' || fn === 'rekapOtomatisHarianIBS2355') {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  ScriptApp.newTrigger('cekKepatuhanDanKirimPengingatIBS').timeBased().everyDays(1).atHour(15).nearMinute(45).create();
  ScriptApp.newTrigger('cekKepatuhanDanKirimPengingatIBS').timeBased().everyDays(1).atHour(21).nearMinute(0).create();
  ScriptApp.newTrigger('cekKepatuhanDanKirimPengingatIBS').timeBased().everyDays(1).atHour(7).nearMinute(0).create();
  ScriptApp.newTrigger('rekapOtomatisHarianIBS2355').timeBased().everyDays(1).atHour(23).nearMinute(55).create();
  return { success: true, message: '4 Trigger otomatis SIM-IBS (07:00, 15:45, 21:00, 23:55 WIB) berhasil dipasang.' };
}

/**
 * Generator 60 Transaksi Dummy Realistis + Uji Kasus TDD (1 Bulan Nihil di Triwulan Aktif)
 */
function generateDummyDataIBS(username) {
  if (username) verifyPermission_(username, 'menu_access_control');
  initDatabaseIBS();

  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var now = new Date();
    var yr = Number(Utilities.formatDate(now, IBS_TZ, 'yyyy'));
    var mo = Number(Utilities.formatDate(now, IBS_TZ, 'MM'));
    var todayStr = Utilities.formatDate(now, IBS_TZ, 'yyyy-MM-dd');

    // Tentukan 2 bulan aktif di triwulan berjalan dan 1 bulan sengaja kosong (TDD)
    var qStart = Math.floor((mo - 1) / 3) * 3 + 1;
    var activeMonth1 = mo;
    var activeMonth2 = (mo === qStart) ? (mo + 1) : (mo - 1);
    if (activeMonth2 > 12) activeMonth2 = mo - 1;
    if (activeMonth2 < 1) activeMonth2 = 1;

    var tindakanMaster = getDefaultMasterTindakan_();
    var perawatBedah = [
      'Sudali Dayu, S.Kep., Ners', 'Tia Ariesta Afrilia, S.Kep., Ners',
      'Nugi Aprilliana Subandar, A.Md.Kep', 'Siti Aisah Hermawan, A.Md.Kep',
      'Cahyudin, A.Md.Kep', 'Gina Aprilia, A.Md.Kep',
      'Andini Nur Maslahatunnisa, A.Md.Kep', 'Sistri Wiladinata, S.Kep., Ners'
    ];
    var penataPool = ['Zulia Nurfauziah, S.Tr.Kes', 'Zulia Nurfauziah, S.Tr.Kes', 'Zulia Nurfauziah, S.Tr.Kes', 'Zulia Nurfauziah, S.Tr.Kes', 'Asep Saepudin, S.Kep., Ners'];
    var caraBayarPool = ['BPJS Kesehatan', 'BPJS Kesehatan', 'BPJS Kesehatan', 'BPJS Kesehatan', 'UHC', 'UHC', 'Umum', 'Asuransi', 'Perusahaan', 'Jaminan'];
    var ruanganBedahPool = ['IGD', 'Rawat Jalan', 'Ranap Fatmawati', 'Ranap Sutan Syahrir', 'Ranap M. Hatta', 'Ranap Soekarni', 'Ranap Soekarno', 'ICU'];
    var ruanganObgynPool = ['VK', 'Ponek', 'Ranap Fatmawati', 'IGD', 'Rawat Jalan'];
    var tujuanBedahPool = ['Ranap Soekarno', 'Ranap M. Hatta', 'Ranap Sutan Syahrir', 'Ranap Soekarni', 'ODC (One Day Care)', 'ICU', 'HCU'];
    var tujuanObgynPool = ['Ranap Fatmawati', 'Ranap Soekarni', 'Ranap Soekarno', 'Perinatologi', 'HCU', 'ICU'];
    var namaDepan = ['Ny. Siti', 'Tn. Ahmad', 'Ny. Dewi', 'Ny. Rina', 'Tn. Budi', 'Ny. Wati', 'Tn. Dedi', 'Ny. Yuni', 'Ny. Lilis', 'Tn. Agus', 'Ny. Tati', 'Ny. Neni'];
    var namaBelakang = ['Aminah', 'Hidayat', 'Kartika', 'Mulyani', 'Santoso', 'Ningsih', 'Kurniawan', 'Rahayu', 'Suryani', 'Pratama', 'Wahyuni', 'Kusuma'];

    var shTrx = getSheet_(SHEET_NAMES.TRX);
    if (shTrx.getLastRow() > 1) {
      shTrx.getRange(2, 1, shTrx.getLastRow() - 1, TRX_HEADERS.length).clearContent();
    }

    var trxRows = [];
    for (var i = 1; i <= 60; i++) {
      var isLive1 = (i === 59);
      var isLive2 = (i === 60);
      var useMonth = (i <= 34 || isLive1 || isLive2) ? activeMonth1 : activeMonth2;
      var maxDay = (useMonth === mo) ? Math.max(1, Number(Utilities.formatDate(now, IBS_TZ, 'dd')) - 1) : 26;
      var dayNum = (isLive1 || isLive2) ? Number(Utilities.formatDate(now, IBS_TZ, 'dd')) : ((i % maxDay) + 1);
      var tglOp = (isLive1 || isLive2) ? todayStr : (yr + '-' + pad2_(useMonth) + '-' + pad2_(dayNum));
      var tglDaftar = yr + '-' + pad2_(useMonth) + '-' + pad2_(Math.max(1, dayNum - (i % 3 === 0 ? 2 : 1)));

      var tnd = tindakanMaster[i % tindakanMaster.length];
      var isObgyn = tnd[2] === 'Bedah Kebidanan';
      var isSC = tnd[0] === 'TND-001' || tnd[0] === 'TND-002';
      var sifat = 'Elektif';
      if (i % 5 === 0) sifat = 'Cito (Dalam Jam Kerja)';
      else if (i % 7 === 0) sifat = 'Cito (Di Luar Jam Kerja / On-Call)';
      if (isLive1) sifat = 'Cito (Dalam Jam Kerja)';

      var isSCKat1 = (isSC && sifat.indexOf('Cito') !== -1) ? 'Ya' : 'Tidak';
      var isInfeksius = (i === 12 || i === 27 || i === 44) ? 'Infeksius' : 'Non-Infeksius';
      var status = 'Selesai';
      if (i === 18 || i === 41) status = 'Ditunda';
      else if (i === 33) status = 'Dibatalkan';
      else if (isLive1) status = 'Berlangsung';
      else if (isLive2) status = 'PACU';

      var dokOp = isObgyn
        ? (i % 3 === 0 ? 'dr. Jeffri Syahputra, Sp.OG' : 'dr. Yandi Jayaprana, Sp.OG')
        : 'dr. Ditto Rudifar Pribadi, Sp.B';
      var dokAnak = isSC ? (i % 2 === 0 ? 'dr. Nia Kaniasari Definingsih, Sp.A' : 'dr. Erick Kristianto Adityatama, Sp.A') : '';

      var jamJadwal = sifat === 'Elektif' ? (pad2_(8 + (i % 6)) + ':00') : '';
      var jamT1 = sifat.indexOf('Cito') !== -1 ? (sifat.indexOf('Luar') !== -1 ? '23:45' : '10:00') : '';
      var jamHolding = sifat === 'Elektif' ? (pad2_(7 + (i % 6)) + ':30') : (jamT1 ? '23:55' : '09:30');
      var jamMasukOK = sifat === 'Elektif' ? (pad2_(8 + (i % 6)) + ':00') : (sifat.indexOf('Luar') !== -1 ? '00:05' : '10:12');
      var jamAnes = sifat === 'Elektif' ? (pad2_(8 + (i % 6)) + ':05') : (sifat.indexOf('Luar') !== -1 ? '00:08' : '10:15');
      // 1 kasus SC Cito > 30 menit (i=35) agar terlihat realistis
      var jamInsisi = sifat === 'Elektif'
        ? (pad2_(8 + (i % 6)) + ':' + (status === 'Ditunda' ? '00' : '15'))
        : (sifat.indexOf('Luar') !== -1 ? (i === 35 ? '00:23' : '00:11') : '10:22');
      var jamSelesai = (status === 'Selesai' || status === 'PACU')
        ? (sifat.indexOf('Luar') !== -1 ? '01:05' : (pad2_(9 + (i % 6)) + ':10'))
        : '';
      var jamKeluarPacu = (status === 'Selesai')
        ? (sifat.indexOf('Luar') !== -1 ? '02:15' : (pad2_(10 + (i % 6)) + ':25'))
        : '';

      var tungguHari = sifat === 'Elektif' ? diffDays_(tglDaftar, tglOp) : '';
      var tanggapSC = isSCKat1 === 'Ya' ? diffMinutesOvernight_(jamT1, jamInsisi, false) : '';
      var telatMulai = sifat === 'Elektif' ? diffMinutesOvernight_(jamJadwal, jamInsisi, true) : '';
      var durOp = diffMinutesOvernight_(jamInsisi, jamSelesai, false);
      var durPacu = diffMinutesOvernight_(jamSelesai, jamKeluarPacu, false);

      var jk = isObgyn ? 'Perempuan' : (i % 2 === 0 ? 'Laki-laki' : 'Perempuan');
      var namaPasien = namaDepan[i % namaDepan.length] + ' ' + namaBelakang[(i * 3) % namaBelakang.length];
      var dobYear = yr - (22 + (i % 40));
      var dob = dobYear + '-' + pad2_((i % 12) + 1) + '-' + pad2_((i % 27) + 1);
      var ageInfo = calculateAgeInfo_(dob, tglOp);
      var idOp = 'IBS-' + yr + '-' + ('00000' + i).slice(-5);

      var ketepatanAldrette = (status === 'Selesai' || status === 'PACU') ? (i === 25 ? 'Tidak Tepat' : 'Tepat') : 'N/A';

      var rec = {
        ID_Operasi: idOp,
        Timestamp_Input: tglOp + ' 08:00:00',
        Tgl_Daftar_Rencana: tglDaftar,
        Tgl_Operasi: tglOp,
        Periode_Bulan: yr + '-' + pad2_(useMonth),
        Periode_Triwulan: getQuarterFromMonth_(useMonth),
        Tahun: yr,
        SIF_Pelaksanaan: sifat.indexOf('Luar') !== -1 ? 'Malam On-Call' : 'Pagi (07:45-15:45)',
        Petugas_Input: 'pj_bedah',
        No_RM: '00' + (102400 + i),
        Nama_Pasien: namaPasien,
        NIK: '321501' + String(1000000000 + i * 17).slice(0, 10),
        Jenis_Kelamin: jk,
        Tanggal_Lahir: dob,
        Usia_Thn: ageInfo.usia,
        Kategori_Usia: ageInfo.kategori,
        Ruangan_Asal: isObgyn ? ruanganObgynPool[i % ruanganObgynPool.length] : ruanganBedahPool[i % ruanganBedahPool.length],
        Cara_Bayar: caraBayarPool[i % caraBayarPool.length],
        Kamar_OK: isLive1 ? 'OK-1' : (isLive2 ? 'OK-2' : (i % 2 === 0 ? 'OK-2' : 'OK-1')),
        KSM_SMF: tnd[2],
        Sifat_Operasi: sifat,
        Is_SC_Emergensi_Kat1: isSCKat1,
        Status_Infeksi: isInfeksius,
        Klasifikasi_Luka: tnd[4],
        Golongan_Operasi: tnd[3],
        Jenis_Anestesi: isObgyn ? 'Anestesi Regional' : (i % 3 === 0 ? 'Anestesi Umum (General)' : 'Anestesi Regional'),
        Dokter_Operator: dokOp,
        Dokter_Anestesi: 'dr. M. Husain, Sp.An',
        Dokter_Anak_Standby: dokAnak,
        Perawat_Instrumen: perawatBedah[(i + (i % 3)) % perawatBedah.length],
        Perawat_Sirkuler: perawatBedah[(i + 3 + (i % 2)) % perawatBedah.length],
        Penata_Anestesi: penataPool[i % penataPool.length],
        Kode_ICD10: tnd[5],
        Diagnosis_Pre_Op: tnd[6],
        Diagnosis_Post_Op: tnd[6],
        Kesesuaian_Diag_Pre_Post: 'Sesuai',
        Nama_Tindakan_Operasi: tnd[1],
        Pemeriksaan_PA: (tnd[0] === 'TND-016' || tnd[0] === 'TND-017') ? 'Ya' : 'Tidak',
        Jam_Jadwal_Rencana: jamJadwal,
        Jam_Keputusan_Cito_T1: jamT1,
        Jam_Masuk_Holding: jamHolding,
        Jam_Masuk_OK: jamMasukOK,
        Jam_Mulai_Anestesi: jamAnes,
        Jam_Insisi_Mulai_T2: jamInsisi,
        Jam_Selesai_Op: jamSelesai,
        Jam_Keluar_PACU: jamKeluarPacu,
        Waktu_Tunggu_Elektif_Hari: tungguHari,
        Durasi_Tanggap_SC_Cito_Menit: tanggapSC,
        Keterlambatan_Mulai_Menit: telatMulai,
        Durasi_Operasi_Menit: durOp,
        Durasi_PACU_Menit: durPacu,
        Status_Pelaksanaan: status,
        Is_Ditunda_Lebih_1Jam: status === 'Ditunda' ? 'Ya' : 'Tidak',
        Kategori_Alasan_Tunda_Batal: (status === 'Ditunda' || status === 'Dibatalkan') ? 'Kondisi Klinis Pasien Tidak Stabil / Belum Puasa' : '',
        Alasan_Detail_Tunda_Batal: status === 'Ditunda' ? 'Optimasi tekanan darah pra-anestesi' : (status === 'Dibatalkan' ? 'Keluarga menunda persetujuan tindakan' : ''),
        Betul_Pasien_Identitas: 'Ya',
        Site_Marking_Betul_Sayatan: 'Ya',
        Checklist_Sign_In: (status === 'Dibatalkan' || status === 'Ditunda') ? 'Tidak' : 'Ya',
        Checklist_Time_Out: (status === 'Dibatalkan' || status === 'Ditunda') ? 'Tidak' : 'Ya',
        Checklist_Sign_Out: (status === 'Selesai' || status === 'PACU') ? 'Ya' : 'Tidak',
        Status_SSC_Lengkap: (status === 'Selesai' || status === 'PACU') ? 'Lengkap' : 'Belum Lengkap',
        Jenis_Skor_PACU: isObgyn ? 'Bromage Score' : 'Aldrette Score',
        Nilai_Skor_PACU: (status === 'Selesai' || status === 'PACU') ? '9/10' : '',
        Ketepatan_Penilaian_Aldrette: ketepatanAldrette,
        Insiden_Salah_Sisi: 'Tidak Ada',
        Insiden_Salah_Tindakan: 'Tidak Ada',
        Insiden_Tertinggal_Instrumen: 'Tidak Ada',
        Insiden_Tertinggal_Kassa_BendaAsing: 'Tidak Ada',
        Komplikasi_Anestesi: 'Tidak Ada',
        Tujuan_Pasca_Op: isObgyn ? tujuanObgynPool[i % tujuanObgynPool.length] : tujuanBedahPool[i % tujuanBedahPool.length],
        Meninggal_Meja_Op: 'Tidak',
        Catatan_Klinis: isLive1 ? 'Operasi berlangsung stabil' : (isLive2 ? 'Observasi PACU, hemodinamik stabil' : 'Tindakan selesai tanpa komplikasi')
      };

      var line = [];
      for (var h = 0; h < TRX_HEADERS.length; h++) line.push(rec[TRX_HEADERS[h]]);
      trxRows.push(line);
    }
    shTrx.getRange(2, 1, trxRows.length, TRX_HEADERS.length).setValues(trxRows);

    // Sinkronkan OK-1 (Sedang Operasi) & OK-2 (Sterilisasi)
    var shOK = getSheet_(SHEET_NAMES.KAMAR_OK);
    shOK.getRange(2, 5, 1, 2).setValues([['SEDANG_OPERASI', 'IBS-' + yr + '-00059']]);
    shOK.getRange(3, 5, 1, 2).setValues([['STERILISASI', '']]);

    // Seed Sensus Shift & Lingkungan OK & SDM/RTL bulan berjalan
    var shSensus = getSheet_(SHEET_NAMES.SENSUS);
    if (shSensus.getLastRow() <= 1) {
      var curDay = Math.min(15, Number(Utilities.formatDate(now, IBS_TZ, 'dd')));
      var sRows = [];
      for (var d = 1; d <= curDay; d++) {
        var ds = yr + '-' + pad2_(mo) + '-' + pad2_(d);
        sRows.push(['SNS-' + ds.replace(/-/g, '') + '-PAGI', ds, yr + '-' + pad2_(mo), getQuarterFromMonth_(mo), yr, 'Pagi (07:45-15:45)', 'Sudali Dayu, S.Kep., Ners', d % 3 === 0 ? 0 : 2, d % 3 === 0 ? 0 : 2, 0, 0, 0, 0, d % 3 === 0 ? 'Nihil Operasi (Valid Nihil)' : 'Ada Operasi', 'Operan lengkap', ds + ' 15:40:00']);
        sRows.push(['SNS-' + ds.replace(/-/g, '') + '-SORE', ds, yr + '-' + pad2_(mo), getQuarterFromMonth_(mo), yr, 'Sore On-Call', 'Tia Ariesta Afrilia, S.Kep., Ners', d % 4 === 0 ? 1 : 0, 0, 0, d % 4 === 0 ? 1 : 0, 0, 0, d % 4 === 0 ? 'Ada Operasi' : 'Nihil Operasi (Valid Nihil)', 'Siaga On-Call', ds + ' 21:00:00']);
      }
      if (sRows.length > 0) shSensus.getRange(2, 1, sRows.length, SENSUS_HEADERS.length).setValues(sRows);
    }

    var shEnv = getSheet_(SHEET_NAMES.LINGKUNGAN);
    if (shEnv.getLastRow() <= 1) {
      shEnv.getRange(2, 1, 2, LINGKUNGAN_HEADERS.length).setValues([
        ['ENV-' + todayStr.replace(/-/g, '') + '-OK-1', todayStr, yr + '-' + pad2_(mo), getQuarterFromMonth_(mo), yr, 'Pagi (07:45-15:45)', 'OK-1', 20.5, 52, 'Memenuhi Standar', 'Normal / Positif', 'Siap Pakai', 'Lengkap & Segel Utuh', 'Steril / Sesuai Jadwal', 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 'pj_bedah'],
        ['ENV-' + todayStr.replace(/-/g, '') + '-OK-2', todayStr, yr + '-' + pad2_(mo), getQuarterFromMonth_(mo), yr, 'Pagi (07:45-15:45)', 'OK-2', 21.2, 48, 'Memenuhi Standar', 'Normal / Positif', 'Siap Pakai', 'Lengkap & Segel Utuh', 'Steril / Sesuai Jadwal', 10, 10, 10, 10, 10, 10, 10, 10, 9, 10, 10, 10, 'pj_bedah']
      ]);
    }

    var shSdm = getSheet_(SHEET_NAMES.SDM_KENDALA);
    if (shSdm.getLastRow() <= 1) {
      var perStr = yr + '-' + pad2_(mo);
      shSdm.getRange(2, 1, 5, SDM_KENDALA_HEADERS.length).setValues([
        ['REC-SDM-1', nowWibString_(), 'SDM_BULANAN', perStr, yr, 'ka_inst_ibs', 'Asep Saepudin, S.Kep., Ners', 'Ka. Inst | Ners', 22, 0, 0, 0, 0, 0, '18', 3, '6', 'Aktif'],
        ['REC-SDM-2', nowWibString_(), 'SDM_BULANAN', perStr, yr, 'ka_inst_ibs', 'Sudali Dayu, S.Kep., Ners', 'PJ Perawat Bedah | Ners', 22, 0, 0, 0, 0, 0, '24', 5, '8', 'Aktif'],
        ['REC-SDM-3', nowWibString_(), 'SDM_BULANAN', perStr, yr, 'ka_inst_ibs', 'Zulia Nurfauziah, S.Tr.Kes', 'PJ Penata Anestesi | DIV', 22, 0, 0, 0, 0, 0, '32', 7, '10', 'Aktif'],
        ['REC-RTL-1', nowWibString_(), 'PERMASALAHAN_RTL', perStr, yr, 'ka_inst_ibs', 'Keterbatasan set instrumen SC cadangan saat kasus Cito paralel OK-1 & OK-2', 'Sarana / Instrumen', 0, 0, 0, 0, 0, 0, 'Pengajuan tambahan 2 set instrumen SC & koordinasi prioritas sterilisasi CSSD', 0, 'Triwulan Berikutnya', 'Proses'],
        ['REC-RTL-2', nowWibString_(), 'PERMASALAHAN_RTL', perStr, yr, 'koord_ibs', 'Waktu tunggu clearance anestesi pada beberapa jadwal elektif pagi', 'Alur Klinis / Mutu', 0, 0, 0, 0, 0, 0, 'Implementasi pra-asesmen anestesi H-1 di poliklinik/ruang rawat inap', 0, 'Bulan Berjalan', 'Tercapai']
      ]);
    }

    return {
      success: true,
      message: '60 data operasi dummy (2 bulan aktif + 1 bulan TDD kosong), 2 operasi live hari ini, sensus, lingkungan OK, dan SDM/RTL berhasil dibuat.'
    };
  } finally {
    lock.releaseLock();
  }
}
