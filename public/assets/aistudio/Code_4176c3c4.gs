/**
 * ============================================================================
 * SISTEM MANAJEMEN DATA UNIT RADIOLOGI — RSUD RENGASDENGKLOK
 * Backend Google Apps Script (Code.gs) — Lengkap & Siap Produksi
 * ============================================================================
 * Arsitektur:
 * - Database: Google Spreadsheet (8 Sheet: TRX_PEMERIKSAAN, MASTER_REFERENSI,
 *             MASTER_DOKTER, MASTER_RADIOGRAFER, MASTER_MODALITAS,
 *             USERS_PETUGAS, HAK_AKSES_ROLE, LOG_LAPORAN)
 * - Keamanan: Session Token (CacheService), Server-Side RBAC, Plain-Text Password
 *             di USERS_PETUGAS + Fitur Ubah Password Mandiri & Reset Admin
 * - Konkurensi: LockService.getScriptLock() pada seluruh operasi tulis (CRUD)
 * - Fitur: 146 Jenis Pemeriksaan, Master Dokter DPJP/Radiografer/Modalitas,
 *          Auto-Usia, Auto-Durasi Lintas Tengah Malam (SIF 3), 2-Tahap Ekspertise,
 *          Analitik 12 Bulan (SIF/Usia/Gender/Jaminan/Asal/Mutu), & Laporan PDF/PPTX.
 * ============================================================================
 */

var SHEET_NAMES = {
  TRX: 'TRX_PEMERIKSAAN',
  MASTER: 'MASTER_REFERENSI',
  DOCTORS: 'MASTER_DOKTER',
  RADIOGRAFERS: 'MASTER_RADIOGRAFER',
  MODALITIES: 'MASTER_MODALITAS',
  USERS: 'USERS_PETUGAS',
  ROLES: 'HAK_AKSES_ROLE',
  REPORTS: 'LOG_LAPORAN'
};

var FEATURE_KEYS = [
  'dashboard',
  'input_pemeriksaan',
  'edit_pemeriksaan',
  'hapus_pemeriksaan',
  'update_ekspertise',
  'generate_laporan',
  'master_data',
  'manajemen_user_role'
];

var TRX_HEADERS = [
  'ID_Transaksi', 'Timestamp_Input', 'Tanggal_Masuk', 'Periode_Bulan',
  'Periode_Triwulan', 'Tahun', 'SIF', 'Petugas_Radiografer', 'DPJP',
  'No_RM', 'Nama_Pasien', 'Asal_Pasien', 'Jenis_Kelamin', 'Tanggal_Lahir',
  'Usia_Thn', 'Usia_Bln', 'Usia_Hari', 'Kategori_Usia', 'Jenis_Jaminan',
  'Modalitas', 'Jenis_Pemeriksaan', 'Is_Thorax', 'Jumlah_Ekspose',
  'Dosis_mGy', 'Status_Film', 'Ukuran_Film', 'Jml_Film_Terpakai',
  'Jml_Film_Ditolak', 'Alasan_Reject', 'Waktu_Daftar', 'Waktu_Foto_Selesai',
  'Waktu_Ekspertise', 'Durasi_Menit', 'Status_Waktu_Tunggu'
];

var TIMEZONE = 'Asia/Jakarta';
var SESSION_TTL_SECONDS = 21600; // 6 jam

/**
 * Menambahkan menu kustom pada Google Spreadsheet saat file dibuka.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Radiologi RSUD')
    .addItem('1. Inisialisasi Database (Setup 8 Sheet & Master Data)', 'setupDatabase')
    .addItem('2. Isi Data Sampel Demo (Opsional)', 'seedDemoData')
    .addToUi();
}

/**
 * Entry point Web App Google Apps Script.
 */
function doGet() {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('SIM-RADIOLOGI | RSUD RENGASDENGKLOK')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Helper akses spreadsheet aktif.
 */
function getSS_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

/* ============================================================================
 * 1. INISIALISASI DATABASE (SETUP 5 SHEET & SEED 146 JENIS PEMERIKSAAN)
 * ========================================================================== */

function setupDatabase() {
  var ss = getSS_();

  // 1. TRX_PEMERIKSAAN (34 Kolom)
  ensureSheetWithHeaders_(ss, SHEET_NAMES.TRX, TRX_HEADERS, '#065F46');

  // 2. MASTER_REFERENSI (146 Pemeriksaan, Asal Pasien, Jaminan, Ukuran Film, Reject, Target Mutu)
  var masterSheet = ensureSheetWithHeaders_(
    ss,
    SHEET_NAMES.MASTER,
    ['Kategori', 'Kode', 'Nama_Nilai', 'Atribut_Tambahan', 'Is_Thorax', 'Status_Aktif'],
    '#1E293B'
  );
  if (masterSheet.getLastRow() <= 1) {
    seedMasterData_(masterSheet);
  }

  // 3. MASTER_DOKTER (Dokter DPJP & Spesialis Radiologi)
  var docSheet = ensureSheetWithHeaders_(
    ss,
    SHEET_NAMES.DOCTORS,
    ['ID_Dokter', 'Nama_Lengkap', 'NIP_SIP', 'Spesialisasi_SMF', 'Kontak_OnCall', 'Jadwal_Shift', 'Status_Aktif'],
    '#047857'
  );
  if (docSheet.getLastRow() <= 1) {
    var defaultDoctors = [
      ['DOK-001', 'dr. Hendra Wijaya, Sp.Rad', '503/4110/12/SIP.DS/X/DPMPTSP/2025', 'SMF Radiologi', '081280011223', 'On-Call & Ekspertise 24 Jam', true],
      ['DOK-002', 'dr. Ratna Kusuma, Sp.Rad', '503/4215/18/SIP.DS/XI/DPMPTSP/2025', 'SMF Radiologi', '081390044556', 'Ekspertise Pagi - Siang', true],
      ['DOK-003', 'dr. Rury Maharani Adna, Sp.PD', '503/9317/57/SIP.DS/XII/DPMPTSP/2025', 'SMF Penyakit Dalam', '082390767706', 'On-Call Konsulen 24 Jam', true],
      ['DOK-004', 'dr. Ryan Tresna Putra, Sp.PD', '503/7553/240/SIP.DS/X/DPMPTSP/2025', 'SMF Penyakit Dalam', '081281090024', 'On-Call Konsulen 24 Jam', true],
      ['DOK-005', 'dr. Erick Kristianto Adityatama, Sp.A', '503/6196/204/SIP.DS/IX/DPMPTSP/2025', 'SMF Anak dan Pediatri', '08112751774', 'On-Call Konsulen 24 Jam', true],
      ['DOK-006', 'dr. Ditto Rudifar Pribadi, Sp.B', '503/7555/242/SIP.DS/X/DPMPTSP/2025', 'SMF Bedah Umum', '085384476294', 'On-Call Konsulen 24 Jam', true],
      ['DOK-007', 'dr. Yandi Jayaprana, Sp.OG', '503/8096/271/SIP.DS/XI/DPMPTSP/2025', 'SMF Obstetri dan Ginekologi (Obgyn)', '0811170173', 'On-Call Konsulen 24 Jam', true],
      ['DOK-008', 'dr. Jeffri Syahputra, M.Ked(OG), Sp.OG', '503/7292/231/SIP.DS/X/DPMPTSP/2025', 'SMF Obstetri dan Ginekologi (Obgyn)', '082161399003', 'On-Call Konsulen 24 Jam', true],
      ['DOK-009', 'dr. Pasca Alfajra, Sp.OG', '503/5580/199/SIP.DS/VII/DPMPTSP/2026', 'SMF Obstetri dan Ginekologi (Obgyn)', '082390171043', 'On-Call Konsulen 24 Jam', true]
    ];
    docSheet.getRange(2, 1, defaultDoctors.length, 7).setValues(defaultDoctors);
  }

  // 4. MASTER_RADIOGRAFER
  var radSheet = ensureSheetWithHeaders_(
    ss,
    SHEET_NAMES.RADIOGRAFERS,
    ['ID_Radiografer', 'Nama_Lengkap', 'NIP_STR', 'Jabatan', 'Kontak', 'Jadwal_Shift', 'Status_Aktif'],
    '#0F766E'
  );
  if (radSheet.getLastRow() <= 1) {
    var defaultRads = [
      ['RAD-001', 'Ahmad Fauzi, A.Md.Rad', '198804122015031002', 'Kepala Unit Radiologi', '081294401122', 'Shift Pagi / Supervisi', true],
      ['RAD-002', 'Siti Nurhaliza, A.Md.Rad', '199308212019032008', 'Radiografer Pelaksana', '085711223344', 'Rotasi SIF 1-3', true],
      ['RAD-003', 'Rizky Pratama, A.Md.Rad', '199501142020121005', 'Radiografer Pelaksana', '082199887766', 'Rotasi SIF 1-3', true],
      ['RAD-004', 'Dewi Anggraini, A.Md.Rad', '199406102020122009', 'Radiografer Pelaksana', '081344556677', 'Rotasi SIF 1-3', true],
      ['RAD-005', 'Bagus Setiawan, A.Md.Rad', '199611032022031004', 'Radiografer Pelaksana', '085277889900', 'Rotasi SIF 1-3', true],
      ['RAD-006', 'Nadia Rahmawati, A.Md.Rad', '199703282022032011', 'Radiografer Pelaksana', '081933445566', 'Rotasi SIF 1-3', true],
      ['RAD-007', 'Taufik Hidayat, A.Md.Rad', '199209192019031006', 'Radiografer Pelaksana (CT/DR)', '081266778899', 'Rotasi SIF 1-3', true]
    ];
    radSheet.getRange(2, 1, defaultRads.length, 7).setValues(defaultRads);
  }

  // 5. MASTER_MODALITAS
  var modSheet = ensureSheetWithHeaders_(
    ss,
    SHEET_NAMES.MODALITIES,
    ['Kode_Modalitas', 'Nama_Modalitas', 'Ruangan_Lokasi', 'Status_Aktif'],
    '#334155'
  );
  if (modSheet.getLastRow() <= 1) {
    var defaultMods = [
      ['MOD-01', 'Digital Radiografi X-Ray', 'Ruang DR-01 (Instalasi Radiologi)', true],
      ['MOD-02', 'CT-Scan (Somato)', 'Ruang CT-Scan Lt. 1', true],
      ['MOD-03', 'USG 2D', 'Ruang USG-01', true],
      ['MOD-04', 'USG 3D', 'Ruang USG-02 (Obgyn / 3D-4D)', true],
      ['MOD-05', 'Portable X-Ray', 'Mobile Unit IGD / ICU / PICU / NICU', true]
    ];
    modSheet.getRange(2, 1, defaultMods.length, 4).setValues(defaultMods);
  }

  // 6. USERS_PETUGAS (Password Plain-Text tanpa Hash sesuai permintaan Admin RSUD)
  var usersSheet = ensureSheetWithHeaders_(
    ss,
    SHEET_NAMES.USERS,
    ['Username', 'Password', 'Nama_Lengkap', 'Jabatan', 'Role', 'Status_Aktif'],
    '#0F172A'
  );
  // Migrasi otomatis bila sebelumnya masih memakai kolom PIN_Hash
  var currentPassHeader = String(usersSheet.getRange(1, 2).getValue() || '');
  if (currentPassHeader !== 'Password') {
    usersSheet.getRange(1, 2).setValue('Password');
  }
  if (usersSheet.getLastRow() <= 1) {
    var defaultUsers = [
      ['admin', '123456', 'Ahmad Fauzi, A.Md.Rad', 'Kepala Unit Radiologi', 'ADMIN', true],
      ['rad1', '111111', 'Siti Nurhaliza, A.Md.Rad', 'Radiografer Pelaksana', 'RADIOGRAFER', true],
      ['rad2', '222222', 'Rizky Pratama, A.Md.Rad', 'Radiografer Pelaksana', 'RADIOGRAFER', true],
      ['manajemen', '654321', 'dr. Hendra Wijaya, Sp.Rad', 'Kabid Pelayanan Medis', 'MANAJEMEN', true]
    ];
    usersSheet.getRange(2, 1, defaultUsers.length, 6).setValues(defaultUsers);
    usersSheet.getRange(2, 2, defaultUsers.length, 1).setNumberFormat('@');
  } else {
    // Jika masih ada hash 64 karakter dari versi lama, kembalikan ke password plain-text agar terbaca
    var uRows = usersSheet.getRange(2, 1, usersSheet.getLastRow() - 1, 2).getValues();
    var defaultsMap = { admin: '123456', rad1: '111111', rad2: '222222', manajemen: '654321' };
    for (var ui = 0; ui < uRows.length; ui++) {
      var uName = String(uRows[ui][0] || '').trim().toLowerCase();
      var uPass = String(uRows[ui][1] || '').trim();
      if (/^[a-f0-9]{64}$/i.test(uPass)) {
        var restored = defaultsMap[uName] || '123456';
        usersSheet.getRange(ui + 2, 2).setNumberFormat('@').setValue(restored);
      }
    }
  }

  // 7. HAK_AKSES_ROLE (Dynamic Checkbox RBAC Matrix — 8 Fitur)
  var roleHeaders = ['Role'].concat(FEATURE_KEYS);
  var rolesSheet = ensureSheetWithHeaders_(ss, SHEET_NAMES.ROLES, roleHeaders, '#0F766E');
  var currentRoleHeaders = rolesSheet.getRange(1, 1, 1, rolesSheet.getLastColumn()).getValues()[0];
  if (rolesSheet.getLastRow() <= 1 || currentRoleHeaders.length !== roleHeaders.length) {
    rolesSheet.clear();
    var hRange = rolesSheet.getRange(1, 1, 1, roleHeaders.length);
    hRange.setValues([roleHeaders]);
    hRange.setBackground('#0F766E');
    hRange.setFontColor('#FFFFFF');
    hRange.setFontWeight('bold');
    hRange.setHorizontalAlignment('center');
    rolesSheet.setFrozenRows(1);
    var defaultRoles = [
      ['ADMIN', true, true, true, true, true, true, true, true],
      ['RADIOGRAFER', true, true, true, false, true, false, false, false],
      ['MANAJEMEN', true, false, false, false, false, true, false, false]
    ];
    rolesSheet.getRange(2, 1, defaultRoles.length, roleHeaders.length).setValues(defaultRoles);
  }

  // 8. LOG_LAPORAN
  ensureSheetWithHeaders_(
    ss,
    SHEET_NAMES.REPORTS,
    [
      'ID_Laporan', 'Timestamp', 'Format', 'Periode_Tipe', 'Periode_Label',
      'Total_Pasien', 'Capaian_Thorax', 'Angka_Reject', 'Pembuat'
    ],
    '#334155'
  );

  Logger.log(
    'Inisialisasi Berhasil! 8 Sheet Database + Master Dokter, Radiografer, Modalitas, 146 Pemeriksaan & Password Plain-Text siap. ' +
    'Login default: admin/123456, rad1/111111, manajemen/654321'
  );
  try {
    ss.toast(
      '8 Sheet Database & Master Data berhasil disiapkan! Login default: admin / 123456',
      'Inisialisasi Berhasil',
      8
    );
  } catch (e) {
    // Non-UI context (Web App / trigger)
  }
  return { success: true, message: 'Database 8 sheet dan seluruh master data berhasil diinisialisasi.' };
}

function ensureSheetWithHeaders_(ss, name, headers, headerBg) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) {
    var headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setValues([headers]);
    headerRange.setBackground(headerBg || '#0F172A');
    headerRange.setFontColor('#FFFFFF');
    headerRange.setFontWeight('bold');
    headerRange.setHorizontalAlignment('center');
    sheet.setFrozenRows(1);
    sheet.autoResizeColumns(1, headers.length);
  }
  return sheet;
}

function seedMasterData_(sheet) {
  var rows = [];

  // 146 Jenis Pemeriksaan Radiologi RSUD Rengasdengklok
  var exams = getDefault146Exams_();
  for (var i = 0; i < exams.length; i++) {
    var code = 'EX-' + ('000' + (i + 1)).slice(-3);
    rows.push(['PEMERIKSAAN', code, exams[i][0], exams[i][1], exams[i][2], true]);
  }

  // 8 DPJP
  var dpjpList = [
    'dr. Hendra Wijaya, Sp.Rad', 'dr. Ratna Kusuma, Sp.Rad', 'dr. Agus Santoso, Sp.PD',
    'dr. Budi Prasetyo, Sp.B', 'dr. Citra Lestari, Sp.A', 'dr. Dedi Kurniawan, Sp.OG',
    'dr. Eka Putri, Sp.P', 'dr. Fajar Nugroho, Sp.OT'
  ];
  dpjpList.forEach(function(v, idx) {
    rows.push(['DPJP', 'DPJP-' + (idx + 1), v, '', false, true]);
  });

  // 7 Radiografer
  var radList = [
    'Ahmad Fauzi, A.Md.Rad', 'Siti Nurhaliza, A.Md.Rad', 'Rizky Pratama, A.Md.Rad',
    'Dewi Anggraini, A.Md.Rad', 'Bagus Setiawan, A.Md.Rad', 'Nadia Rahmawati, A.Md.Rad',
    'Taufik Hidayat, A.Md.Rad'
  ];
  radList.forEach(function(v, idx) {
    rows.push(['RADIOGRAFER', 'RAD-' + (idx + 1), v, '', false, true]);
  });

  // 9 Asal Pasien
  ['IGD', 'Rawat Inap', 'Rawat Jalan', 'ICU', 'MCU', 'Luar', 'PICU', 'NICU', 'Perina'].forEach(function(v, idx) {
    rows.push(['ASAL_PASIEN', 'ASL-' + (idx + 1), v, '', false, true]);
  });

  // 7 Jenis Jaminan
  ['BPJS Kesehatan', 'UHC', 'Umum', 'Global Fund', 'Asuransi', 'Perusahaan', 'Kemenkes RI'].forEach(function(v, idx) {
    rows.push(['JAMINAN', 'JMN-' + (idx + 1), v, '', false, true]);
  });

  // 5 Modalitas
  ['Digital Radiografi X-Ray', 'CT-Scan (Somato)', 'USG 2D', 'USG 3D', 'Portable X-Ray'].forEach(function(v, idx) {
    rows.push(['MODALITAS', 'MOD-' + (idx + 1), v, '', false, true]);
  });

  // 4 Ukuran Film
  ['Tidak Cetak', '8 x 10', '11 x 14', '14 x 17'].forEach(function(v, idx) {
    rows.push(['UKURAN_FILM', 'FLM-' + (idx + 1), v, '', false, true]);
  });

  // 5 Alasan Reject
  ['Posisi', 'Eksposur', 'Pergerakan Pasien', 'Artefak', 'Alat/Printer'].forEach(function(v, idx) {
    rows.push(['ALASAN_REJECT', 'REJ-' + (idx + 1), v, '', false, true]);
  });

  // Parameter Target Mutu Unit
  rows.push(['TARGET_MUTU', 'THORAX_MAX_MENIT', '180', 'Batas Maksimal Waktu Tunggu Foto Thorax (Menit)', false, true]);
  rows.push(['TARGET_MUTU', 'THORAX_TARGET_PERSEN', '80', 'Target Capaian Waktu Tunggu Thorax (%)', false, true]);
  rows.push(['TARGET_MUTU', 'REJECT_MAX_PERSEN', '2', 'Batas Maksimal Angka Reject Film (%)', false, true]);

  sheet.getRange(2, 1, rows.length, 6).setValues(rows);
}

function getDefault146Exams_() {
  return [
    // Digital Radiografi X-Ray (82)
    ['Thorax AP/PA', 'Digital Radiografi X-Ray', true],
    ['Thorax PA + Lateral', 'Digital Radiografi X-Ray', true],
    ['Thorax AP Supine', 'Digital Radiografi X-Ray', true],
    ['Thorax Lateral', 'Digital Radiografi X-Ray', true],
    ['Thorax Top Lordotik', 'Digital Radiografi X-Ray', true],
    ['Thorax Right Lateral Decubitus (RLD)', 'Digital Radiografi X-Ray', true],
    ['Thorax Left Lateral Decubitus (LLD)', 'Digital Radiografi X-Ray', true],
    ['Thorax Anak AP', 'Digital Radiografi X-Ray', true],
    ['Thorax Neonatus / Babygram', 'Digital Radiografi X-Ray', true],
    ['Thorax MCU', 'Digital Radiografi X-Ray', true],
    ['Abdomen Polos / BNO 1 Posisi', 'Digital Radiografi X-Ray', false],
    ['Abdomen 2 Posisi (Supine + LLD)', 'Digital Radiografi X-Ray', false],
    ['Abdomen 3 Posisi (Supine + Erect + LLD)', 'Digital Radiografi X-Ray', false],
    ['BNO - IVP', 'Digital Radiografi X-Ray', false],
    ['Cranium / Kepala AP + Lateral', 'Digital Radiografi X-Ray', false],
    ['Waters / Sinus Paranasal (SPN)', 'Digital Radiografi X-Ray', false],
    ['Sinus Paranasal 3 Posisi (Waters + Caldwell + Lat)', 'Digital Radiografi X-Ray', false],
    ['Os Nasal Lateral', 'Digital Radiografi X-Ray', false],
    ['Mandibula AP + Oblique', 'Digital Radiografi X-Ray', false],
    ['TMJ (Temporomandibular Joint) Open/Close', 'Digital Radiografi X-Ray', false],
    ['Mastoid Schuller Bilateral', 'Digital Radiografi X-Ray', false],
    ['Orbita AP / Rhese', 'Digital Radiografi X-Ray', false],
    ['Os Zygoma / Submentovertex', 'Digital Radiografi X-Ray', false],
    ['Dental Panoramik (OPG)', 'Digital Radiografi X-Ray', false],
    ['Dental Periapikal', 'Digital Radiografi X-Ray', false],
    ['Vertebra Cervical AP + Lateral', 'Digital Radiografi X-Ray', false],
    ['Vertebra Cervical 4 Posisi (AP + Lat + Oblique)', 'Digital Radiografi X-Ray', false],
    ['Vertebra Cervical Fleksi / Ekstensi', 'Digital Radiografi X-Ray', false],
    ['Vertebra Thoracal AP + Lateral', 'Digital Radiografi X-Ray', false],
    ['Vertebra Thoracolumbal AP + Lateral', 'Digital Radiografi X-Ray', false],
    ['Vertebra Lumbosacral AP + Lateral', 'Digital Radiografi X-Ray', false],
    ['Vertebra Lumbosacral 4 Posisi (AP + Lat + Oblique)', 'Digital Radiografi X-Ray', false],
    ['Vertebra Lumbosacral Fleksi / Ekstensi', 'Digital Radiografi X-Ray', false],
    ['Os Sacrum & Coccygeus AP + Lateral', 'Digital Radiografi X-Ray', false],
    ['Skoliosis / Whole Spine AP + Lateral', 'Digital Radiografi X-Ray', false],
    ['Clavicula Dextra AP', 'Digital Radiografi X-Ray', false],
    ['Clavicula Sinistra AP', 'Digital Radiografi X-Ray', false],
    ['Clavicula Bilateral AP', 'Digital Radiografi X-Ray', false],
    ['Scapula Dextra AP + Y-View', 'Digital Radiografi X-Ray', false],
    ['Scapula Sinistra AP + Y-View', 'Digital Radiografi X-Ray', false],
    ['Shoulder Joint Dextra AP + Axial', 'Digital Radiografi X-Ray', false],
    ['Shoulder Joint Sinistra AP + Axial', 'Digital Radiografi X-Ray', false],
    ['Humerus Dextra AP + Lateral', 'Digital Radiografi X-Ray', false],
    ['Humerus Sinistra AP + Lateral', 'Digital Radiografi X-Ray', false],
    ['Elbow Joint Dextra AP + Lateral', 'Digital Radiografi X-Ray', false],
    ['Elbow Joint Sinistra AP + Lateral', 'Digital Radiografi X-Ray', false],
    ['Antebrachii Dextra AP + Lateral', 'Digital Radiografi X-Ray', false],
    ['Antebrachii Sinistra AP + Lateral', 'Digital Radiografi X-Ray', false],
    ['Wrist Joint Dextra AP + Lateral', 'Digital Radiografi X-Ray', false],
    ['Wrist Joint Sinistra AP + Lateral', 'Digital Radiografi X-Ray', false],
    ['Manus Dextra AP + Oblique', 'Digital Radiografi X-Ray', false],
    ['Manus Sinistra AP + Oblique', 'Digital Radiografi X-Ray', false],
    ['Manus Bilateral (Bone Age)', 'Digital Radiografi X-Ray', false],
    ['Digiti Manus Dextra AP + Oblique', 'Digital Radiografi X-Ray', false],
    ['Digiti Manus Sinistra AP + Oblique', 'Digital Radiografi X-Ray', false],
    ['Pelvis AP', 'Digital Radiografi X-Ray', false],
    ['Pelvis Inlet / Outlet / Judet View', 'Digital Radiografi X-Ray', false],
    ['Hip Joint Dextra AP + Frog Leg', 'Digital Radiografi X-Ray', false],
    ['Hip Joint Sinistra AP + Frog Leg', 'Digital Radiografi X-Ray', false],
    ['Sacroiliac Joint (SIJ) AP + Oblique', 'Digital Radiografi X-Ray', false],
    ['Femur Dextra AP + Lateral', 'Digital Radiografi X-Ray', false],
    ['Femur Sinistra AP + Lateral', 'Digital Radiografi X-Ray', false],
    ['Genu / Knee Joint Dextra AP + Lateral', 'Digital Radiografi X-Ray', false],
    ['Genu / Knee Joint Sinistra AP + Lateral', 'Digital Radiografi X-Ray', false],
    ['Genu Bilateral Standing (Weight Bearing)', 'Digital Radiografi X-Ray', false],
    ['Patella Skyline / Axial View', 'Digital Radiografi X-Ray', false],
    ['Cruris Dextra AP + Lateral', 'Digital Radiografi X-Ray', false],
    ['Cruris Sinistra AP + Lateral', 'Digital Radiografi X-Ray', false],
    ['Ankle Joint Dextra AP + Mortise + Lateral', 'Digital Radiografi X-Ray', false],
    ['Ankle Joint Sinistra AP + Mortise + Lateral', 'Digital Radiografi X-Ray', false],
    ['Calcaneus Dextra Axial + Lateral', 'Digital Radiografi X-Ray', false],
    ['Calcaneus Sinistra Axial + Lateral', 'Digital Radiografi X-Ray', false],
    ['Pedis Dextra AP + Oblique', 'Digital Radiografi X-Ray', false],
    ['Pedis Sinistra AP + Oblique', 'Digital Radiografi X-Ray', false],
    ['Digiti Pedis Dextra AP + Oblique', 'Digital Radiografi X-Ray', false],
    ['Digiti Pedis Sinistra AP + Oblique', 'Digital Radiografi X-Ray', false],
    ['Costae / Hemithorax Dextra AP + Oblique', 'Digital Radiografi X-Ray', false],
    ['Costae / Hemithorax Sinistra AP + Oblique', 'Digital Radiografi X-Ray', false],
    ['Sternum Lateral + RAO', 'Digital Radiografi X-Ray', false],
    ['Soft Tissue Leher AP + Lateral', 'Digital Radiografi X-Ray', false],
    ['HSG (Histerosalpingografi)', 'Digital Radiografi X-Ray', false],
    ['Colon in Loop / Appendicogram', 'Digital Radiografi X-Ray', false],
    // Portable X-Ray (8)
    ['Portable Thorax IGD', 'Portable X-Ray', true],
    ['Portable Thorax ICU / HCU', 'Portable X-Ray', true],
    ['Portable Thorax Rawat Inap', 'Portable X-Ray', true],
    ['Portable Thorax NICU / PICU / Perina', 'Portable X-Ray', true],
    ['Portable Abdomen Supine (Bedside)', 'Portable X-Ray', false],
    ['Portable Pelvis Bedside', 'Portable X-Ray', false],
    ['Portable Ekstremitas Atas Bedside', 'Portable X-Ray', false],
    ['Portable Ekstremitas Bawah Bedside', 'Portable X-Ray', false],
    // CT-Scan (Somato) (30)
    ['CT-Scan Kepala Polos (Non Kontras)', 'CT-Scan (Somato)', false],
    ['CT-Scan Kepala + Kontras', 'CT-Scan (Somato)', false],
    ['CT-Scan Kepala 3D Rekonstruksi (Trauma)', 'CT-Scan (Somato)', false],
    ['CT-Scan Sinus Paranasal (SPN) Non Kontras', 'CT-Scan (Somato)', false],
    ['CT-Scan Sinus Paranasal (SPN) + Kontras', 'CT-Scan (Somato)', false],
    ['CT-Scan Mastoid / Temporal Bone HRCT', 'CT-Scan (Somato)', false],
    ['CT-Scan Orbita Non Kontras', 'CT-Scan (Somato)', false],
    ['CT-Scan Orbita + Kontras', 'CT-Scan (Somato)', false],
    ['CT-Scan Nasofaring + Kontras', 'CT-Scan (Somato)', false],
    ['CT-Scan Leher / Colli + Kontras', 'CT-Scan (Somato)', false],
    ['CT-Scan Thorax Non Kontras', 'CT-Scan (Somato)', true],
    ['CT-Scan Thorax + Kontras', 'CT-Scan (Somato)', true],
    ['CT-Scan Thorax HRCT Paru', 'CT-Scan (Somato)', true],
    ['CT-Scan Abdomen Atas Non Kontras', 'CT-Scan (Somato)', false],
    ['CT-Scan Abdomen Atas + Kontras', 'CT-Scan (Somato)', false],
    ['CT-Scan Abdomen Bawah / Pelvis Non Kontras', 'CT-Scan (Somato)', false],
    ['CT-Scan Abdomen Bawah / Pelvis + Kontras', 'CT-Scan (Somato)', false],
    ['CT-Scan Whole Abdomen Non Kontras', 'CT-Scan (Somato)', false],
    ['CT-Scan Whole Abdomen + Kontras (3 Fase)', 'CT-Scan (Somato)', false],
    ['CT-Scan Urografi / Stonografi (Non Kontras)', 'CT-Scan (Somato)', false],
    ['CT-Scan Urografi + Kontras', 'CT-Scan (Somato)', false],
    ['CT-Scan Vertebra Cervical', 'CT-Scan (Somato)', false],
    ['CT-Scan Vertebra Thoracal', 'CT-Scan (Somato)', false],
    ['CT-Scan Vertebra Lumbosacral', 'CT-Scan (Somato)', false],
    ['CT-Scan Ekstremitas Atas + 3D', 'CT-Scan (Somato)', false],
    ['CT-Scan Ekstremitas Bawah + 3D', 'CT-Scan (Somato)', false],
    ['CT-Scan Pelvis + 3D', 'CT-Scan (Somato)', false],
    ['CT-Angiografi (CTA) Otak / Carotis', 'CT-Scan (Somato)', false],
    ['CT-Angiografi (CTA) Thorax / Aorta', 'CT-Scan (Somato)', true],
    ['CT-Scan Guiding Biopsi / Pungsi', 'CT-Scan (Somato)', false],
    // USG 2D (20)
    ['USG Whole Abdomen', 'USG 2D', false],
    ['USG Abdomen Atas (Hepar, GB, Lien, Pankreas)', 'USG 2D', false],
    ['USG Abdomen Bawah / Pelvis (Ginekologi)', 'USG 2D', false],
    ['USG Ginjal & Buli (Traktus Urinarius)', 'USG 2D', false],
    ['USG Prostat Transabdominal', 'USG 2D', false],
    ['USG Appendix / RLQ', 'USG 2D', false],
    ['USG Obstetri / Kehamilan 2D', 'USG 2D', false],
    ['USG Tiroid & Leher', 'USG 2D', false],
    ['USG Mammae Bilateral', 'USG 2D', false],
    ['USG Testis / Scrotum', 'USG 2D', false],
    ['USG Thorax / Efusi Pleura', 'USG 2D', true],
    ['USG Soft Tissue / Benjolan Superfisial', 'USG 2D', false],
    ['USG Inguinal / Hernia', 'USG 2D', false],
    ['USG Muskuloskeletal / Sendi', 'USG 2D', false],
    ['USG Kepala Bayi (Transfontanel)', 'USG 2D', false],
    ['USG Doppler Carotis', 'USG 2D', false],
    ['USG Doppler Vena Ekstremitas Bawah (DVT)', 'USG 2D', false],
    ['USG Doppler Arteri Ekstremitas', 'USG 2D', false],
    ['USG FAST (Focused Assessment Trauma IGD)', 'USG 2D', false],
    ['USG Guiding Pungsi Pleura / Ascites', 'USG 2D', false],
    // USG 3D (6)
    ['USG 3D/4D Kehamilan Trimester II', 'USG 3D', false],
    ['USG 3D/4D Kehamilan Trimester III', 'USG 3D', false],
    ['USG 3D Ginekologi / Uterus & Ovarium', 'USG 3D', false],
    ['USG 3D Mammae (Evaluasi Lesi)', 'USG 3D', false],
    ['USG 3D Tiroid (Volumetrik Nodul)', 'USG 3D', false],
    ['USG 3D Abdomen / Hepar & Ginjal', 'USG 3D', false]
  ];
}

/**
 * Mengisi sampel transaksi awal untuk uji coba (UAT).
 */
function seedDemoData() {
  setupDatabase();
  var ss = getSS_();
  var trxSheet = ss.getSheetByName(SHEET_NAMES.TRX);
  if (trxSheet.getLastRow() > 1) {
    Logger.log('TRX_PEMERIKSAAN sudah berisi data.');
    try { ss.toast('TRX_PEMERIKSAAN sudah berisi data.', 'Info', 5); } catch (e) {}
    return;
  }

  var today = Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd');
  var yestDate = new Date();
  yestDate.setDate(yestDate.getDate() - 1);
  var yest = Utilities.formatDate(yestDate, TIMEZONE, 'yyyy-MM-dd');

  var samples = [
    {
      tanggalMasuk: today, sif: 'SIF 1', petugasRadiografer: 'Ahmad Fauzi, A.Md.Rad',
      dpjp: 'dr. Hendra Wijaya, Sp.Rad', noRm: '00-24-88-11', namaPasien: 'H. Dedi Supriyadi',
      asalPasien: 'IGD', jenisKelamin: 'Laki-laki', tanggalLahir: '1961-04-12',
      jenisJaminan: 'BPJS Kesehatan', modalitas: 'Digital Radiografi X-Ray',
      jenisPemeriksaan: 'Thorax AP/PA', isThorax: true, jumlahEkspose: 1, dosisMgy: 0.32,
      statusFilm: 'Tanpa Film (Digital)', ukuranFilm: 'Tidak Cetak', jmlFilmTerpakai: 0,
      jmlFilmDitolak: 0, alasanReject: '', waktuDaftar: '08:10', waktuFotoSelesai: '08:25',
      waktuEkspertise: '09:45'
    },
    {
      tanggalMasuk: today, sif: 'SIF 2', petugasRadiografer: 'Siti Nurhaliza, A.Md.Rad',
      dpjp: 'dr. Hendra Wijaya, Sp.Rad', noRm: '00-24-88-30', namaPasien: 'Ny. Kartini',
      asalPasien: 'ICU', jenisKelamin: 'Perempuan', tanggalLahir: '1957-11-18',
      jenisJaminan: 'BPJS Kesehatan', modalitas: 'Portable X-Ray',
      jenisPemeriksaan: 'Portable Thorax ICU / HCU', isThorax: true, jumlahEkspose: 1, dosisMgy: 0.35,
      statusFilm: 'Tanpa Film (Digital)', ukuranFilm: 'Tidak Cetak', jmlFilmTerpakai: 0,
      jmlFilmDitolak: 0, alasanReject: '', waktuDaftar: '14:20', waktuFotoSelesai: '14:40',
      waktuEkspertise: ''
    },
    {
      tanggalMasuk: yest, sif: 'SIF 3', petugasRadiografer: 'Nadia Rahmawati, A.Md.Rad',
      dpjp: 'dr. Ratna Kusuma, Sp.Rad', noRm: '00-24-87-91', namaPasien: 'Agus Salim',
      asalPasien: 'IGD', jenisKelamin: 'Laki-laki', tanggalLahir: '1982-08-03',
      jenisJaminan: 'BPJS Kesehatan', modalitas: 'Digital Radiografi X-Ray',
      jenisPemeriksaan: 'Thorax AP Supine', isThorax: true, jumlahEkspose: 1, dosisMgy: 0.30,
      statusFilm: 'Tanpa Film (Digital)', ukuranFilm: 'Tidak Cetak', jmlFilmTerpakai: 0,
      jmlFilmDitolak: 0, alasanReject: '', waktuDaftar: '23:15', waktuFotoSelesai: '23:30',
      waktuEkspertise: '00:55'
    }
  ];

  var targets = readQualityTargets_();
  for (var i = 0; i < samples.length; i++) {
    var row = buildTransactionRow_(generateNextTrxId_(trxSheet, samples[i].tanggalMasuk), samples[i], targets);
    trxSheet.appendRow(row);
  }
  Logger.log('3 data sampel demo berhasil ditambahkan!');
  try { ss.toast('3 data sampel demo berhasil ditambahkan!', 'Berhasil', 6); } catch (e) {}
}

/* ============================================================================
 * 2. AUTENTIKASI (PLAIN-TEXT PASSWORD), UBAH PASSWORD & HAK AKSES ROLE
 * ========================================================================== */

function loginUser(username, password) {
  var ss = getSS_();
  var sheet = ss.getSheetByName(SHEET_NAMES.USERS);
  if (!sheet) {
    setupDatabase();
    sheet = ss.getSheetByName(SHEET_NAMES.USERS);
  }

  var uname = String(username || '').trim().toLowerCase();
  var rawPass = String(password || '').trim();
  var data = sheet.getDataRange().getValues();

  for (var i = 1; i < data.length; i++) {
    var rowUser = String(data[i][0] || '').trim().toLowerCase();
    var rowPass = String(data[i][1] || '').trim();
    var isActive = data[i][5] === true || String(data[i][5]).toUpperCase() === 'TRUE';

    if (rowUser === uname && rowPass === rawPass) {
      if (!isActive) {
        return { success: false, message: 'Akun petugas dinonaktifkan. Hubungi Kepala Unit.' };
      }
      var userObj = {
        username: String(data[i][0]),
        namaLengkap: String(data[i][2]),
        jabatan: String(data[i][3]),
        role: String(data[i][4]).toUpperCase()
      };
      var token = Utilities.getUuid();
      CacheService.getScriptCache().put('SESSION_' + token, JSON.stringify(userObj), SESSION_TTL_SECONDS);
      var allPerms = readRolePermissionsMap_();
      return {
        success: true,
        token: token,
        user: userObj,
        permissions: allPerms[userObj.role] || {}
      };
    }
  }
  return { success: false, message: 'Username atau Password tidak sesuai.' };
}

/**
 * Ubah password mandiri (dapat dipakai dari halaman Login maupun setelah masuk).
 * Password disimpan plain-text di USERS_PETUGAS agar mudah dipantau Admin.
 */
function changeOwnPassword(username, oldPassword, newPassword) {
  var uname = String(username || '').trim().toLowerCase();
  var oldPass = String(oldPassword || '').trim();
  var newPass = String(newPassword || '').trim();
  if (!uname || !oldPass || newPass.length < 4) {
    return { success: false, message: 'Username, Password Lama, dan Password Baru (minimal 4 karakter) wajib diisi.' };
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { success: false, message: 'Server sedang sibuk. Coba lagi sebentar.' };
  try {
    var sheet = getSS_().getSheetByName(SHEET_NAMES.USERS);
    if (!sheet) return { success: false, message: 'Sheet USERS_PETUGAS belum diinisialisasi.' };
    var rows = sheet.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      var rowUser = String(rows[i][0] || '').trim().toLowerCase();
      var rowPass = String(rows[i][1] || '').trim();
      if (rowUser === uname) {
        if (rowPass !== oldPass) {
          return { success: false, message: 'Password lama tidak sesuai.' };
        }
        sheet.getRange(i + 1, 2).setNumberFormat('@').setValue(newPass);
        return { success: true, message: 'Password berhasil diperbarui. Silakan gunakan password baru Anda.' };
      }
    }
    return { success: false, message: 'Username tidak ditemukan.' };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Reset / Ubah password petugas oleh Admin bila petugas lupa password.
 */
function adminResetPassword(token, targetUsername, newPassword) {
  requirePermission_(token, 'manajemen_user_role');
  var uname = String(targetUsername || '').trim().toLowerCase();
  var newPass = String(newPassword || '').trim();
  if (!uname || newPass.length < 4) {
    throw new Error('Password baru minimal 4 karakter.');
  }
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Server sedang sibuk.');
  try {
    var sheet = getSS_().getSheetByName(SHEET_NAMES.USERS);
    var rows = sheet.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0] || '').trim().toLowerCase() === uname) {
        sheet.getRange(i + 1, 2).setNumberFormat('@').setValue(newPass);
        return { success: true, data: getUsersAndRoles(token) };
      }
    }
    throw new Error('Akun petugas tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

function validateSession(token) {
  var user = getSessionUser_(token);
  if (!user) return { valid: false };
  var allPerms = readRolePermissionsMap_();
  return {
    valid: true,
    user: user,
    permissions: allPerms[user.role] || {}
  };
}

function logoutUser(token) {
  if (token) {
    CacheService.getScriptCache().remove('SESSION_' + token);
  }
  return { success: true };
}

function getSessionUser_(token) {
  if (!token) return null;
  var raw = CacheService.getScriptCache().get('SESSION_' + token);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

function requirePermission_(token, featureKey) {
  var user = getSessionUser_(token);
  if (!user) {
    throw new Error('Sesi berakhir. Silakan login kembali.');
  }
  if (featureKey) {
    var map = readRolePermissionsMap_();
    var rolePerms = map[user.role] || {};
    if (!rolePerms[featureKey]) {
      throw new Error('Akses ditolak: Role ' + user.role + ' tidak memiliki izin untuk fitur "' + featureKey + '".');
    }
  }
  return user;
}

function readRolePermissionsMap_() {
  var ss = getSS_();
  var sheet = ss.getSheetByName(SHEET_NAMES.ROLES);
  var map = {};
  if (!sheet || sheet.getLastRow() <= 1) return map;

  var data = sheet.getDataRange().getValues();
  var headers = data[0];
  for (var i = 1; i < data.length; i++) {
    var role = String(data[i][0] || '').trim().toUpperCase();
    if (!role) continue;
    map[role] = {};
    for (var c = 1; c < headers.length; c++) {
      var key = String(headers[c] || '').trim();
      if (FEATURE_KEYS.indexOf(key) === -1) continue;
      var val = data[i][c];
      map[role][key] = (val === true || String(val).toUpperCase() === 'TRUE');
    }
  }
  return map;
}

/* ============================================================================
 * 3. HELPER KALKULASI OTOMATIS (USIA, DURASI LINTAS HARI SIF 3, STATUS MUTU)
 * ========================================================================== */

function calculateAge_(dobStr, refDateStr) {
  if (!dobStr || !refDateStr) {
    return { thn: 0, bln: 0, hari: 0, kategori: 'Dewasa' };
  }
  var d1 = parseIsoDate_(dobStr);
  var d2 = parseIsoDate_(refDateStr);
  if (!d1 || !d2 || d2 < d1) {
    return { thn: 0, bln: 0, hari: 0, kategori: 'Balita' };
  }
  var years = d2.getFullYear() - d1.getFullYear();
  var months = d2.getMonth() - d1.getMonth();
  var days = d2.getDate() - d1.getDate();

  if (days < 0) {
    months--;
    var prevLast = new Date(d2.getFullYear(), d2.getMonth(), 0).getDate();
    days += prevLast;
  }
  if (months < 0) {
    years--;
    months += 12;
  }

  var kategori = 'Dewasa';
  if (years <= 5) kategori = 'Balita';
  else if (years <= 18) kategori = 'Anak';
  else if (years < 60) kategori = 'Dewasa';
  else kategori = 'Lansia';

  return { thn: Math.max(0, years), bln: Math.max(0, months), hari: Math.max(0, days), kategori: kategori };
}

function calculateWaitDuration_(waktuDaftar, waktuEkspertise) {
  if (!waktuDaftar || !waktuEkspertise) return '';
  var p1 = String(waktuDaftar).split(':');
  var p2 = String(waktuEkspertise).split(':');
  if (p1.length < 2 || p2.length < 2) return '';
  var start = parseInt(p1[0], 10) * 60 + parseInt(p1[1], 10);
  var end = parseInt(p2[0], 10) * 60 + parseInt(p2[1], 10);
  if (isNaN(start) || isNaN(end)) return '';
  if (end < start) {
    end += 1440;
  }
  return end - start;
}

function evaluateWaitStatus_(isThorax, waktuEkspertise, durasiMenit, maxMinutes) {
  if (!waktuEkspertise || durasiMenit === '' || durasiMenit === null) {
    return 'Menunggu Ekspertise';
  }
  if (!isThorax) {
    return 'Selesai (Non-Thorax)';
  }
  return Number(durasiMenit) <= Number(maxMinutes || 180) ? 'Sesuai Standar' : 'Melebihi Standar';
}

function parseIsoDate_(str) {
  var s = String(str || '').trim();
  if (!s) return null;
  if (s.indexOf('/') !== -1) {
    var dmy = s.split('/');
    if (dmy.length === 3) {
      return new Date(parseInt(dmy[2], 10), parseInt(dmy[1], 10) - 1, parseInt(dmy[0], 10));
    }
  }
  var p = s.split('-');
  if (p.length !== 3) return null;
  return new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
}

function normalizeToIsoDate_(str) {
  var s = String(str || '').trim();
  if (!s) return '';
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    var d = s.split('/');
    return d[2] + '-' + d[1] + '-' + d[0];
  }
  return s.slice(0, 10);
}

function formatCellDate_(val) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]') {
    return Utilities.formatDate(val, TIMEZONE, 'yyyy-MM-dd');
  }
  return normalizeToIsoDate_(String(val));
}

function formatCellDateTimeId_(val) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]') {
    return Utilities.formatDate(val, TIMEZONE, 'dd/MM/yyyy HH:mm') + ' WIB';
  }
  var s = String(val).trim();
  if (/^\d{2}\/\d{2}\/\d{4}\s+\d{2}:\d{2}/.test(s)) {
    return s.indexOf('WIB') !== -1 ? s : s.slice(0, 16) + ' WIB';
  }
  var m = s.match(/^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})/);
  if (m) {
    return m[3] + '/' + m[2] + '/' + m[1] + ' ' + m[4] + ':' + m[5] + ' WIB';
  }
  var parsed = new Date(s);
  if (!isNaN(parsed.getTime())) {
    return Utilities.formatDate(parsed, TIMEZONE, 'dd/MM/yyyy HH:mm') + ' WIB';
  }
  return s;
}

function formatCellTime_(val) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]') {
    return Utilities.formatDate(val, TIMEZONE, 'HH:mm');
  }
  return String(val).slice(0, 5);
}

function detectActiveShift_() {
  var hour = parseInt(Utilities.formatDate(new Date(), TIMEZONE, 'H'), 10);
  if (hour >= 7 && hour < 14) return 'SIF 1';
  if (hour >= 14 && hour < 21) return 'SIF 2';
  return 'SIF 3';
}

function getQuarter_(monthNum) {
  if (monthNum <= 3) return 'Q1';
  if (monthNum <= 6) return 'Q2';
  if (monthNum <= 9) return 'Q3';
  return 'Q4';
}

function generateNextTrxId_(sheet, tanggalMasuk) {
  var iso = normalizeToIsoDate_(tanggalMasuk || Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd'));
  var year = String(iso || Utilities.formatDate(new Date(), TIMEZONE, 'yyyy')).slice(0, 4);
  var lastRow = sheet.getLastRow();
  var maxSeq = 0;
  if (lastRow > 1) {
    var ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    var prefix = 'RAD-' + year + '-';
    for (var i = 0; i < ids.length; i++) {
      var id = String(ids[i][0] || '');
      if (id.indexOf(prefix) === 0) {
        var num = parseInt(id.replace(prefix, ''), 10);
        if (!isNaN(num) && num > maxSeq) maxSeq = num;
      }
    }
  }
  return 'RAD-' + year + '-' + ('00000' + (maxSeq + 1)).slice(-5);
}

function buildTransactionRow_(idTransaksi, p, targets, existingTimestamp) {
  var nowTs = existingTimestamp
    ? formatCellDateTimeId_(existingTimestamp)
    : Utilities.formatDate(new Date(), TIMEZONE, 'dd/MM/yyyy HH:mm') + ' WIB';
  var tgl = normalizeToIsoDate_(p.tanggalMasuk || Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd'));
  var tglLahir = normalizeToIsoDate_(p.tanggalLahir || '');
  var parts = tgl.split('-');
  var tahun = parseInt(parts[0], 10);
  var bulan = parseInt(parts[1], 10);
  var periodeBulan = parts[0] + '-' + parts[1];
  var periodeTriwulan = getQuarter_(bulan);

  var age = calculateAge_(tglLahir, tgl);
  var isThorax = (p.isThorax === true || String(p.isThorax).toUpperCase() === 'TRUE' ||
                  String(p.jenisPemeriksaan || '').toLowerCase().indexOf('thorax') !== -1);
  var statusFilm = String(p.statusFilm || 'Tanpa Film (Digital)');
  var jmlTerpakai = statusFilm === 'Tanpa Film (Digital)' ? 0 : Math.max(1, Number(p.jmlFilmTerpakai || 1));
  var jmlDitolak = statusFilm === 'Reject' ? Math.max(1, Number(p.jmlFilmDitolak || 1)) : 0;
  var alasanReject = statusFilm === 'Reject' ? String(p.alasanReject || 'Posisi') : '';
  var ukuranFilm = statusFilm === 'Tanpa Film (Digital)' ? 'Tidak Cetak' : String(p.ukuranFilm || '11 x 14');

  var waktuDaftar = String(p.waktuDaftar || '').slice(0, 5);
  var waktuFoto = String(p.waktuFotoSelesai || '').slice(0, 5);
  var waktuEksp = String(p.waktuEkspertise || '').slice(0, 5);
  var durasi = calculateWaitDuration_(waktuDaftar, waktuEksp);
  var statusWT = evaluateWaitStatus_(isThorax, waktuEksp, durasi, targets.thoraxMaxMinutes);

  var tglDisplay = parts.length === 3 ? parts[2] + '/' + parts[1] + '/' + parts[0] : tgl;
  var tlParts = tglLahir.split('-');
  var tglLahirDisplay = tlParts.length === 3 ? tlParts[2] + '/' + tlParts[1] + '/' + tlParts[0] : tglLahir;

  return [
    idTransaksi, nowTs, tglDisplay, periodeBulan, periodeTriwulan, tahun,
    String(p.sif || detectActiveShift_()),
    String(p.petugasRadiografer || ''),
    String(p.dpjp || ''),
    String(p.noRm || '').trim(),
    String(p.namaPasien || '').trim(),
    String(p.asalPasien || ''),
    String(p.jenisKelamin || 'Laki-laki'),
    tglLahirDisplay,
    age.thn, age.bln, age.hari, age.kategori,
    String(p.jenisJaminan || ''),
    String(p.modalitas || ''),
    String(p.jenisPemeriksaan || ''),
    isThorax,
    Math.max(1, Number(p.jumlahEkspose || 1)),
    Number(p.dosisMgy || 0),
    statusFilm,
    ukuranFilm,
    jmlTerpakai,
    jmlDitolak,
    alasanReject,
    waktuDaftar,
    waktuFoto,
    waktuEksp,
    durasi,
    statusWT
  ];
}

function mapRowToTransaction_(row) {
  return {
    idTransaksi: String(row[0] || ''),
    timestampInput: formatCellDateTimeId_(row[1]),
    tanggalMasuk: formatCellDate_(row[2]),
    periodeBulan: String(row[3] || ''),
    periodeTriwulan: String(row[4] || ''),
    tahun: Number(row[5] || 0),
    sif: String(row[6] || ''),
    petugasRadiografer: String(row[7] || ''),
    dpjp: String(row[8] || ''),
    noRm: String(row[9] || ''),
    namaPasien: String(row[10] || ''),
    asalPasien: String(row[11] || ''),
    jenisKelamin: String(row[12] || ''),
    tanggalLahir: formatCellDate_(row[13]),
    usiaThn: Number(row[14] || 0),
    usiaBln: Number(row[15] || 0),
    usiaHari: Number(row[16] || 0),
    kategoriUsia: String(row[17] || ''),
    jenisJaminan: String(row[18] || ''),
    modalitas: String(row[19] || ''),
    jenisPemeriksaan: String(row[20] || ''),
    isThorax: row[21] === true || String(row[21]).toUpperCase() === 'TRUE',
    jumlahEkspose: Number(row[22] || 1),
    dosisMgy: Number(row[23] || 0),
    statusFilm: String(row[24] || ''),
    ukuranFilm: String(row[25] || ''),
    jmlFilmTerpakai: Number(row[26] || 0),
    jmlFilmDitolak: Number(row[27] || 0),
    alasanReject: String(row[28] || ''),
    waktuDaftar: formatCellTime_(row[29]),
    waktuFotoSelesai: formatCellTime_(row[30]),
    waktuEkspertise: formatCellTime_(row[31]),
    durasiMenit: row[32] === '' || row[32] === null ? null : Number(row[32]),
    statusWaktuTunggu: String(row[33] || '')
  };
}

/* ============================================================================
 * 4. BOOTSTRAP & CRUD TRANSAKSI PEMERIKSAAN (LOCKSERVICE CONCURRENCY GUARD)
 * ========================================================================== */

function getInitialAppData(token) {
  var user = requirePermission_(token, null);
  var allPerms = readRolePermissionsMap_();
  return {
    user: user,
    permissions: allPerms[user.role] || {},
    master: readMasterData_(),
    targets: readQualityTargets_(),
    activeShift: detectActiveShift_(),
    transactions: readAllTransactions_()
  };
}

function readAllTransactions_() {
  var sheet = getSS_().getSheetByName(SHEET_NAMES.TRX);
  if (!sheet || sheet.getLastRow() <= 1) return [];
  var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, TRX_HEADERS.length).getValues();
  var list = [];
  for (var i = data.length - 1; i >= 0; i--) {
    if (!data[i][0]) continue;
    list.push(mapRowToTransaction_(data[i]));
  }
  return list;
}

function getTransactions(token, filter) {
  requirePermission_(token, null);
  var all = readAllTransactions_();
  if (!filter) return all;

  var q = String(filter.search || '').trim().toLowerCase();
  return all.filter(function(t) {
    if (q) {
      var hay = (t.noRm + ' ' + t.namaPasien + ' ' + t.idTransaksi + ' ' + t.jenisPemeriksaan).toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    if (filter.sif && t.sif !== filter.sif) return false;
    if (filter.asalPasien && t.asalPasien !== filter.asalPasien) return false;
    if (filter.modalitas && t.modalitas !== filter.modalitas) return false;
    if (filter.statusWaktuTunggu && t.statusWaktuTunggu !== filter.statusWaktuTunggu) return false;
    if (filter.periodeBulan && t.periodeBulan !== filter.periodeBulan) return false;
    if (filter.periodeTriwulan && t.periodeTriwulan !== filter.periodeTriwulan) return false;
    if (filter.tahun && Number(t.tahun) !== Number(filter.tahun)) return false;
    return true;
  });
}

function writeTrxRowWithTextFormat_(sheet, rowIdx, row) {
  var textCols = [2, 3, 4, 10, 14, 30, 31, 32];
  for (var c = 0; c < textCols.length; c++) {
    sheet.getRange(rowIdx, textCols[c]).setNumberFormat('@');
  }
  sheet.getRange(rowIdx, 1, 1, TRX_HEADERS.length).setValues([row]);
}

function createTransaction(token, payload) {
  var user = requirePermission_(token, 'input_pemeriksaan');
  if (!payload || !payload.noRm || !payload.namaPasien || !payload.jenisPemeriksaan) {
    throw new Error('No. RM, Nama Pasien, dan Jenis Pemeriksaan wajib diisi.');
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    throw new Error('Server sedang sibuk memproses input petugas lain. Silakan coba beberapa detik lagi.');
  }
  try {
    var sheet = getSS_().getSheetByName(SHEET_NAMES.TRX);
    var targets = readQualityTargets_();
    if (!payload.petugasRadiografer) payload.petugasRadiografer = user.namaLengkap;
    var nextId = generateNextTrxId_(sheet, payload.tanggalMasuk);
    var row = buildTransactionRow_(nextId, payload, targets);
    var targetRow = sheet.getLastRow() + 1;
    writeTrxRowWithTextFormat_(sheet, targetRow, row);
    return { success: true, data: mapRowToTransaction_(row) };
  } finally {
    lock.releaseLock();
  }
}

function updateTransaction(token, idTransaksi, payload) {
  requirePermission_(token, 'edit_pemeriksaan');
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    throw new Error('Server sedang sibuk. Silakan ulangi sebentar lagi.');
  }
  try {
    var sheet = getSS_().getSheetByName(SHEET_NAMES.TRX);
    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) throw new Error('Data transaksi tidak ditemukan.');

    var ids = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === String(idTransaksi)) {
        var targets = readQualityTargets_();
        var updatedRow = buildTransactionRow_(idTransaksi, payload, targets, ids[i][1]);
        writeTrxRowWithTextFormat_(sheet, i + 2, updatedRow);
        return { success: true, data: mapRowToTransaction_(updatedRow) };
      }
    }
    throw new Error('ID Transaksi ' + idTransaksi + ' tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

function updateEkspertise(token, idTransaksi, waktuEkspertise) {
  requirePermission_(token, 'update_ekspertise');
  if (!waktuEkspertise) throw new Error('Waktu Ekspertise wajib diisi (HH:MM).');

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    throw new Error('Server sedang sibuk. Silakan ulangi sebentar lagi.');
  }
  try {
    var sheet = getSS_().getSheetByName(SHEET_NAMES.TRX);
    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) throw new Error('Transaksi tidak ditemukan.');

    var data = sheet.getRange(2, 1, lastRow - 1, TRX_HEADERS.length).getValues();
    var targets = readQualityTargets_();

    for (var i = 0; i < data.length; i++) {
      if (String(data[i][0]) === String(idTransaksi)) {
        var isThorax = data[i][21] === true || String(data[i][21]).toUpperCase() === 'TRUE';
        var waktuDaftar = formatCellTime_(data[i][29]);
        var wEksp = String(waktuEkspertise).slice(0, 5);
        var durasi = calculateWaitDuration_(waktuDaftar, wEksp);
        var statusWT = evaluateWaitStatus_(isThorax, wEksp, durasi, targets.thoraxMaxMinutes);

        sheet.getRange(i + 2, 32).setNumberFormat('@');
        sheet.getRange(i + 2, 32, 1, 3).setValues([[wEksp, durasi, statusWT]]);
        data[i][31] = wEksp;
        data[i][32] = durasi;
        data[i][33] = statusWT;
        return { success: true, data: mapRowToTransaction_(data[i]) };
      }
    }
    throw new Error('ID Transaksi tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

function deleteTransaction(token, idTransaksi) {
  requirePermission_(token, 'hapus_pemeriksaan');
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Server sedang sibuk.');
  try {
    var sheet = getSS_().getSheetByName(SHEET_NAMES.TRX);
    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) throw new Error('Data kosong.');
    var ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === String(idTransaksi)) {
        sheet.deleteRow(i + 2);
        return { success: true, deletedId: idTransaksi };
      }
    }
    throw new Error('Transaksi tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

/* ============================================================================
 * 5. MASTER DATA (DOKTER, RADIOGRAFER, PEMERIKSAAN, MODALITAS & TARGET MUTU)
 * ========================================================================== */

function readMasterData_() {
  var ss = getSS_();
  var sheet = ss.getSheetByName(SHEET_NAMES.MASTER);
  var result = {
    pemeriksaan: [],
    dokterList: [],
    radiograferList: [],
    modalitasList: [],
    dpjp: [],
    radiografer: [],
    asalPasien: [],
    jaminan: [],
    modalitas: [],
    ukuranFilm: [],
    alasanReject: []
  };

  // Baca MASTER_DOKTER
  var docSheet = ss.getSheetByName(SHEET_NAMES.DOCTORS);
  if (docSheet && docSheet.getLastRow() > 1) {
    var dRows = docSheet.getRange(2, 1, docSheet.getLastRow() - 1, 7).getValues();
    for (var d = 0; d < dRows.length; d++) {
      if (!dRows[d][0] && !dRows[d][1]) continue;
      var dActive = dRows[d][6] === true || String(dRows[d][6]).toUpperCase() === 'TRUE';
      var docObj = {
        id: String(dRows[d][0] || ''),
        nama: String(dRows[d][1] || ''),
        nipSip: String(dRows[d][2] || ''),
        spesialisasi: String(dRows[d][3] || ''),
        kontak: String(dRows[d][4] || ''),
        jadwal: String(dRows[d][5] || ''),
        statusAktif: dActive
      };
      result.dokterList.push(docObj);
      if (dActive && docObj.nama) result.dpjp.push(docObj.nama);
    }
  }

  // Baca MASTER_RADIOGRAFER
  var radSheet = ss.getSheetByName(SHEET_NAMES.RADIOGRAFERS);
  if (radSheet && radSheet.getLastRow() > 1) {
    var rRows = radSheet.getRange(2, 1, radSheet.getLastRow() - 1, 7).getValues();
    for (var r = 0; r < rRows.length; r++) {
      if (!rRows[r][0] && !rRows[r][1]) continue;
      var rActive = rRows[r][6] === true || String(rRows[r][6]).toUpperCase() === 'TRUE';
      var radObj = {
        id: String(rRows[r][0] || ''),
        nama: String(rRows[r][1] || ''),
        nipStr: String(rRows[r][2] || ''),
        jabatan: String(rRows[r][3] || ''),
        kontak: String(rRows[r][4] || ''),
        jadwal: String(rRows[r][5] || ''),
        statusAktif: rActive
      };
      result.radiograferList.push(radObj);
      if (rActive && radObj.nama) result.radiografer.push(radObj.nama);
    }
  }

  // Baca MASTER_MODALITAS
  var modSheet = ss.getSheetByName(SHEET_NAMES.MODALITIES);
  if (modSheet && modSheet.getLastRow() > 1) {
    var mRows = modSheet.getRange(2, 1, modSheet.getLastRow() - 1, 4).getValues();
    for (var m = 0; m < mRows.length; m++) {
      if (!mRows[m][0] && !mRows[m][1]) continue;
      var mActive = mRows[m][3] === true || String(mRows[m][3]).toUpperCase() === 'TRUE';
      var modObj = {
        kode: String(mRows[m][0] || ''),
        nama: String(mRows[m][1] || ''),
        ruangan: String(mRows[m][2] || ''),
        statusAktif: mActive
      };
      result.modalitasList.push(modObj);
      if (mActive && modObj.nama) result.modalitas.push(modObj.nama);
    }
  }

  // Baca MASTER_REFERENSI
  if (sheet && sheet.getLastRow() > 1) {
    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 6).getValues();
    for (var i = 0; i < rows.length; i++) {
      var active = rows[i][5] === true || String(rows[i][5]).toUpperCase() === 'TRUE';
      if (!active) continue;
      var cat = String(rows[i][0] || '').trim().toUpperCase();
      var code = String(rows[i][1] || '');
      var name = String(rows[i][2] || '');
      var extra = String(rows[i][3] || '');
      var isThorax = rows[i][4] === true || String(rows[i][4]).toUpperCase() === 'TRUE';

      if (cat === 'PEMERIKSAAN') result.pemeriksaan.push({ kode: code, nama: name, modalitas: extra, isThorax: isThorax });
      else if (cat === 'DPJP' && result.dokterList.length === 0) result.dpjp.push(name);
      else if (cat === 'RADIOGRAFER' && result.radiograferList.length === 0) result.radiografer.push(name);
      else if (cat === 'ASAL_PASIEN') result.asalPasien.push(name);
      else if (cat === 'JAMINAN') result.jaminan.push(name);
      else if (cat === 'MODALITAS' && result.modalitasList.length === 0) result.modalitas.push(name);
      else if (cat === 'UKURAN_FILM') result.ukuranFilm.push(name);
      else if (cat === 'ALASAN_REJECT') result.alasanReject.push(name);
    }
  }
  return result;
}

function readQualityTargets_() {
  var targets = { thoraxMaxMinutes: 180, thoraxTargetPercent: 80, rejectMaxPercent: 2 };
  var sheet = getSS_().getSheetByName(SHEET_NAMES.MASTER);
  if (!sheet || sheet.getLastRow() <= 1) return targets;

  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 4).getValues();
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]).toUpperCase() !== 'TARGET_MUTU') continue;
    var k = String(rows[i][1]).toUpperCase();
    var v = Number(rows[i][2]);
    if (k === 'THORAX_MAX_MENIT' && !isNaN(v)) targets.thoraxMaxMinutes = v;
    if (k === 'THORAX_TARGET_PERSEN' && !isNaN(v)) targets.thoraxTargetPercent = v;
    if (k === 'REJECT_MAX_PERSEN' && !isNaN(v)) targets.rejectMaxPercent = v;
  }
  return targets;
}

function saveDoctor(token, payload) {
  requirePermission_(token, 'master_data');
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Server sedang sibuk.');
  try {
    var ss = getSS_();
    var sheet = ss.getSheetByName(SHEET_NAMES.DOCTORS);
    if (!sheet) { setupDatabase(); sheet = ss.getSheetByName(SHEET_NAMES.DOCTORS); }
    var nama = String(payload.nama || '').trim();
    if (!nama) throw new Error('Nama Dokter wajib diisi.');
    var rows = sheet.getDataRange().getValues();
    var id = String(payload.id || '').trim();
    if (id) {
      for (var i = 1; i < rows.length; i++) {
        if (String(rows[i][0]) === id) {
          sheet.getRange(i + 1, 1, 1, 7).setValues([[
            id, nama, String(payload.nipSip || ''), String(payload.spesialisasi || ''),
            String(payload.kontak || ''), String(payload.jadwal || ''), payload.statusAktif !== false
          ]]);
          return { success: true, master: readMasterData_() };
        }
      }
    }
    var newId = 'DOK-' + ('000' + sheet.getLastRow()).slice(-3);
    sheet.appendRow([
      newId, nama, String(payload.nipSip || ''), String(payload.spesialisasi || 'SMF Radiologi'),
      String(payload.kontak || ''), String(payload.jadwal || 'On-Call Konsulen 24 Jam'), payload.statusAktif !== false
    ]);
    return { success: true, master: readMasterData_() };
  } finally {
    lock.releaseLock();
  }
}

function deleteDoctor(token, id) {
  requirePermission_(token, 'master_data');
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Server sedang sibuk.');
  try {
    var sheet = getSS_().getSheetByName(SHEET_NAMES.DOCTORS);
    if (!sheet) throw new Error('Sheet MASTER_DOKTER belum ada.');
    var rows = sheet.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) === String(id)) {
        sheet.deleteRow(i + 1);
        return { success: true, master: readMasterData_() };
      }
    }
    throw new Error('Data dokter tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

function saveRadiografer(token, payload) {
  requirePermission_(token, 'master_data');
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Server sedang sibuk.');
  try {
    var ss = getSS_();
    var sheet = ss.getSheetByName(SHEET_NAMES.RADIOGRAFERS);
    if (!sheet) { setupDatabase(); sheet = ss.getSheetByName(SHEET_NAMES.RADIOGRAFERS); }
    var nama = String(payload.nama || '').trim();
    if (!nama) throw new Error('Nama Radiografer wajib diisi.');
    var rows = sheet.getDataRange().getValues();
    var id = String(payload.id || '').trim();
    if (id) {
      for (var i = 1; i < rows.length; i++) {
        if (String(rows[i][0]) === id) {
          sheet.getRange(i + 1, 1, 1, 7).setValues([[
            id, nama, String(payload.nipStr || ''), String(payload.jabatan || ''),
            String(payload.kontak || ''), String(payload.jadwal || ''), payload.statusAktif !== false
          ]]);
          return { success: true, master: readMasterData_() };
        }
      }
    }
    var newId = 'RAD-' + ('000' + sheet.getLastRow()).slice(-3);
    sheet.appendRow([
      newId, nama, String(payload.nipStr || ''), String(payload.jabatan || 'Radiografer Pelaksana'),
      String(payload.kontak || ''), String(payload.jadwal || 'Rotasi SIF 1-3'), payload.statusAktif !== false
    ]);
    return { success: true, master: readMasterData_() };
  } finally {
    lock.releaseLock();
  }
}

function deleteRadiografer(token, id) {
  requirePermission_(token, 'master_data');
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Server sedang sibuk.');
  try {
    var sheet = getSS_().getSheetByName(SHEET_NAMES.RADIOGRAFERS);
    if (!sheet) throw new Error('Sheet MASTER_RADIOGRAFER belum ada.');
    var rows = sheet.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) === String(id)) {
        sheet.deleteRow(i + 1);
        return { success: true, master: readMasterData_() };
      }
    }
    throw new Error('Data radiografer tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

function saveModality(token, payload) {
  requirePermission_(token, 'master_data');
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Server sedang sibuk.');
  try {
    var ss = getSS_();
    var sheet = ss.getSheetByName(SHEET_NAMES.MODALITIES);
    if (!sheet) { setupDatabase(); sheet = ss.getSheetByName(SHEET_NAMES.MODALITIES); }
    var nama = String(payload.nama || '').trim();
    if (!nama) throw new Error('Nama Modalitas wajib diisi.');
    var rows = sheet.getDataRange().getValues();
    var kode = String(payload.kode || '').trim();
    if (kode) {
      for (var i = 1; i < rows.length; i++) {
        if (String(rows[i][0]) === kode) {
          sheet.getRange(i + 1, 1, 1, 4).setValues([[
            kode, nama, String(payload.ruangan || ''), payload.statusAktif !== false
          ]]);
          return { success: true, master: readMasterData_() };
        }
      }
    }
    var newKode = 'MOD-' + ('00' + sheet.getLastRow()).slice(-2);
    sheet.appendRow([newKode, nama, String(payload.ruangan || 'Instalasi Radiologi'), payload.statusAktif !== false]);
    return { success: true, master: readMasterData_() };
  } finally {
    lock.releaseLock();
  }
}

function deleteModality(token, kode) {
  requirePermission_(token, 'master_data');
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Server sedang sibuk.');
  try {
    var sheet = getSS_().getSheetByName(SHEET_NAMES.MODALITIES);
    if (!sheet) throw new Error('Sheet MASTER_MODALITAS belum ada.');
    var rows = sheet.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) === String(kode)) {
        sheet.deleteRow(i + 1);
        return { success: true, master: readMasterData_() };
      }
    }
    throw new Error('Data modalitas tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

function saveMasterItem(token, payload) {
  requirePermission_(token, 'master_data');
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Server sedang sibuk.');
  try {
    var sheet = getSS_().getSheetByName(SHEET_NAMES.MASTER);
    var cat = String(payload.kategori || 'PEMERIKSAAN').toUpperCase();
    var nama = String(payload.nama || '').trim();
    if (!cat || !nama) throw new Error('Kategori dan Nama wajib diisi.');

    var extra = String(payload.atributTambahan || '');
    var isThorax = payload.isThorax === true;
    var kode = String(payload.kode || '').trim();

    if (kode) {
      var rows = sheet.getDataRange().getValues();
      for (var i = 1; i < rows.length; i++) {
        if (String(rows[i][0]).toUpperCase() === cat && String(rows[i][1]) === kode) {
          sheet.getRange(i + 1, 1, 1, 6).setValues([[cat, kode, nama, extra, isThorax, true]]);
          return { success: true, master: readMasterData_() };
        }
      }
    }

    var newKode = kode || ('EX-' + ('000' + sheet.getLastRow()).slice(-3));
    sheet.appendRow([cat, newKode, nama, extra, isThorax, true]);
    return { success: true, master: readMasterData_() };
  } finally {
    lock.releaseLock();
  }
}

function deleteMasterItem(token, kategori, kodeOrNama) {
  requirePermission_(token, 'master_data');
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Server sedang sibuk.');
  try {
    var sheet = getSS_().getSheetByName(SHEET_NAMES.MASTER);
    var rows = sheet.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).toUpperCase() === String(kategori).toUpperCase() &&
          (String(rows[i][1]) === String(kodeOrNama) || String(rows[i][2]) === String(kodeOrNama))) {
        sheet.deleteRow(i + 1);
        return { success: true, master: readMasterData_() };
      }
    }
    throw new Error('Item master tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

function updateQualityTargets(token, targets) {
  requirePermission_(token, 'master_data');
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Server sedang sibuk.');
  try {
    var sheet = getSS_().getSheetByName(SHEET_NAMES.MASTER);
    var rows = sheet.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).toUpperCase() !== 'TARGET_MUTU') continue;
      var k = String(rows[i][1]).toUpperCase();
      if (k === 'THORAX_MAX_MENIT') sheet.getRange(i + 1, 3).setValue(Number(targets.thoraxMaxMinutes));
      if (k === 'THORAX_TARGET_PERSEN') sheet.getRange(i + 1, 3).setValue(Number(targets.thoraxTargetPercent));
      if (k === 'REJECT_MAX_PERSEN') sheet.getRange(i + 1, 3).setValue(Number(targets.rejectMaxPercent));
    }
    return { success: true, targets: readQualityTargets_() };
  } finally {
    lock.releaseLock();
  }
}

/* ============================================================================
 * 6. MANAJEMEN USER (PLAIN-TEXT PASSWORD) & MATRIKS HAK AKSES ROLE
 * ========================================================================== */

function getUsersAndRoles(token) {
  requirePermission_(token, 'manajemen_user_role');
  var usersSheet = getSS_().getSheetByName(SHEET_NAMES.USERS);
  var users = [];
  if (usersSheet && usersSheet.getLastRow() > 1) {
    var rows = usersSheet.getRange(2, 1, usersSheet.getLastRow() - 1, 6).getValues();
    for (var i = 0; i < rows.length; i++) {
      users.push({
        username: String(rows[i][0]),
        password: String(rows[i][1] || ''),
        namaLengkap: String(rows[i][2]),
        jabatan: String(rows[i][3]),
        role: String(rows[i][4]).toUpperCase(),
        statusAktif: rows[i][5] === true || String(rows[i][5]).toUpperCase() === 'TRUE'
      });
    }
  }
  return {
    users: users,
    rolePermissions: readRolePermissionsMap_()
  };
}

function saveUser(token, payload) {
  requirePermission_(token, 'manajemen_user_role');
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Server sedang sibuk.');
  try {
    var sheet = getSS_().getSheetByName(SHEET_NAMES.USERS);
    var uname = String(payload.username || '').trim().toLowerCase();
    var rawPass = String(payload.password || payload.pin || '').trim();
    if (!uname || !payload.namaLengkap) throw new Error('Username dan Nama Lengkap wajib diisi.');

    var rows = sheet.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).trim().toLowerCase() === uname) {
        var finalPass = rawPass ? rawPass : String(rows[i][1]);
        sheet.getRange(i + 1, 1, 1, 6).setValues([[
          uname, finalPass, String(payload.namaLengkap), String(payload.jabatan || ''),
          String(payload.role || 'RADIOGRAFER').toUpperCase(), payload.statusAktif !== false
        ]]);
        sheet.getRange(i + 1, 2).setNumberFormat('@');
        return { success: true, data: getUsersAndRoles(token) };
      }
    }

    if (rawPass.length < 4) {
      throw new Error('Password minimal 4 karakter untuk akun baru.');
    }
    sheet.appendRow([
      uname, rawPass, String(payload.namaLengkap), String(payload.jabatan || ''),
      String(payload.role || 'RADIOGRAFER').toUpperCase(), payload.statusAktif !== false
    ]);
    sheet.getRange(sheet.getLastRow(), 2).setNumberFormat('@');
    return { success: true, data: getUsersAndRoles(token) };
  } finally {
    lock.releaseLock();
  }
}

function deleteUser(token, username) {
  requirePermission_(token, 'manajemen_user_role');
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Server sedang sibuk.');
  try {
    var sheet = getSS_().getSheetByName(SHEET_NAMES.USERS);
    var rows = sheet.getDataRange().getValues();
    var target = String(username || '').trim().toLowerCase();
    var activeAdmins = 0;
    var targetIndex = -1;

    for (var i = 1; i < rows.length; i++) {
      var u = String(rows[i][0]).trim().toLowerCase();
      var r = String(rows[i][4]).toUpperCase();
      var active = rows[i][5] === true || String(rows[i][5]).toUpperCase() === 'TRUE';
      if (r === 'ADMIN' && active) activeAdmins++;
      if (u === target) targetIndex = i;
    }
    if (targetIndex === -1) throw new Error('Akun tidak ditemukan.');
    if (String(rows[targetIndex][4]).toUpperCase() === 'ADMIN' && activeAdmins <= 1) {
      throw new Error('Tidak dapat menghapus satu-satunya akun ADMIN yang aktif.');
    }
    sheet.deleteRow(targetIndex + 1);
    return { success: true, data: getUsersAndRoles(token) };
  } finally {
    lock.releaseLock();
  }
}

function saveRolePermissions(token, permissionsMatrix) {
  requirePermission_(token, 'manajemen_user_role');
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Server sedang sibuk.');
  try {
    var sheet = getSS_().getSheetByName(SHEET_NAMES.ROLES);
    var roleHeaders = ['Role'].concat(FEATURE_KEYS);
    sheet.clear();
    var hRange = sheet.getRange(1, 1, 1, roleHeaders.length);
    hRange.setValues([roleHeaders]);
    hRange.setBackground('#0F766E');
    hRange.setFontColor('#FFFFFF');
    hRange.setFontWeight('bold');
    hRange.setHorizontalAlignment('center');

    var roles = ['ADMIN', 'RADIOGRAFER', 'MANAJEMEN'];
    var output = [];
    roles.forEach(function(role) {
      var rp = permissionsMatrix[role] || {};
      var row = [role];
      FEATURE_KEYS.forEach(function(fk) {
        if (role === 'ADMIN' && fk === 'manajemen_user_role') {
          row.push(true);
        } else {
          row.push(Boolean(rp[fk]));
        }
      });
      output.push(row);
    });

    sheet.getRange(2, 1, output.length, roleHeaders.length).setValues(output);
    return { success: true, rolePermissions: readRolePermissionsMap_() };
  } finally {
    lock.releaseLock();
  }
}

/* ============================================================================
 * 7. ENGINE ANALITIK & GENERATOR DATA LAPORAN (BULANAN / TRIWULAN / TAHUNAN)
 * ========================================================================== */

function getAnalyticsData(token, filter) {
  requirePermission_(token, 'dashboard');
  var all = readAllTransactions_();
  var targets = readQualityTargets_();
  var f = filter || { periodeTipe: 'Tahunan', tahun: new Date().getFullYear() };

  var annualYear = Number(f.tahun) || new Date().getFullYear();
  if (f.periodeTipe === 'Bulanan' && f.periodeBulan) {
    annualYear = Number(String(f.periodeBulan).slice(0, 4)) || annualYear;
  } else if (f.periodeTipe === 'Kustom' && f.endDate) {
    annualYear = Number(String(f.endDate).slice(0, 4)) || annualYear;
  }

  var filtered = all.filter(function(t) {
    if (f.periodeTipe === 'Bulanan' && f.periodeBulan) {
      return t.periodeBulan === f.periodeBulan;
    }
    if (f.periodeTipe === 'Triwulan' && f.tahun && f.triwulan) {
      return Number(t.tahun) === Number(f.tahun) && t.periodeTriwulan === f.triwulan;
    }
    if (f.periodeTipe === 'Tahunan' && f.tahun) {
      return Number(t.tahun) === Number(f.tahun);
    }
    if (f.periodeTipe === 'Kustom' && f.startDate && f.endDate) {
      return t.tanggalMasuk >= f.startDate && t.tanggalMasuk <= f.endDate;
    }
    return true;
  });

  // 12-Month Breakdown (JANUARI - DESEMBER) untuk 5 Grafik & 2 Tabel Indikator Mutu
  var monthNames = ['JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI', 'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER'];
  var monthShorts = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
  var jaminanKeys = ['BPJS Kesehatan', 'UHC', 'Umum', 'Global Fund', 'Asuransi', 'Perusahaan', 'Kemenkes RI'];
  var asalKeys = ['IGD', 'Rawat Inap', 'Rawat Jalan', 'ICU', 'MCU', 'Luar', 'PICU', 'NICU', 'Perina'];

  var monthlyBreakdown = monthNames.map(function(lbl, idx) {
    var bj = {}; jaminanKeys.forEach(function(k) { bj[k] = 0; });
    var ba = {}; asalKeys.forEach(function(k) { ba[k] = 0; });
    return {
      monthIndex: idx + 1,
      bulanKey: annualYear + '-' + ('0' + (idx + 1)).slice(-2),
      label: lbl,
      shortLabel: monthShorts[idx],
      total: 0,
      byShift: { 'SIF 1': 0, 'SIF 2': 0, 'SIF 3': 0 },
      byUsia: { Balita: 0, Anak: 0, Dewasa: 0, Lansia: 0 },
      byGender: { 'Laki-laki': 0, Perempuan: 0 },
      byJaminan: bj,
      byAsal: ba,
      thoraxTotal: 0,
      thoraxSesuai: 0,
      capaianThorax: 0,
      thoraxStatus: 'EVALUASI',
      filmTotal: 0,
      filmReject: 0,
      angkaReject: 0,
      rejectStatus: 'TERCAPAI'
    };
  });

  var annThoraxTotal = 0, annThoraxSesuai = 0, annFilmTotal = 0, annFilmReject = 0;
  all.forEach(function(t) {
    if (Number(t.tahun) !== annualYear) return;
    var mp = parseInt(String(t.periodeBulan || '').split('-')[1], 10);
    if (!mp || mp < 1 || mp > 12) return;
    var row = monthlyBreakdown[mp - 1];
    row.total++;
    if (row.byShift[t.sif] !== undefined) row.byShift[t.sif]++;
    if (row.byUsia[t.kategoriUsia] !== undefined) row.byUsia[t.kategoriUsia]++;
    if (row.byGender[t.jenisKelamin] !== undefined) row.byGender[t.jenisKelamin]++;
    row.byJaminan[t.jenisJaminan] = (row.byJaminan[t.jenisJaminan] || 0) + 1;
    row.byAsal[t.asalPasien] = (row.byAsal[t.asalPasien] || 0) + 1;

    var fTot = Number(t.jmlFilmTerpakai || 0) + Number(t.jmlFilmDitolak || 0);
    var fRej = Number(t.jmlFilmDitolak || 0);
    row.filmTotal += fTot; row.filmReject += fRej;
    annFilmTotal += fTot; annFilmReject += fRej;

    if (t.isThorax && t.statusWaktuTunggu !== 'Menunggu Ekspertise') {
      row.thoraxTotal++; annThoraxTotal++;
      if (t.statusWaktuTunggu === 'Sesuai Standar') { row.thoraxSesuai++; annThoraxSesuai++; }
    }
  });

  monthlyBreakdown.forEach(function(row) {
    row.capaianThorax = row.thoraxTotal > 0 ? Math.round((row.thoraxSesuai / row.thoraxTotal) * 10000) / 100 : 0;
    row.thoraxStatus = (row.thoraxTotal > 0 && row.capaianThorax >= targets.thoraxTargetPercent) ? 'TERCAPAI' : 'EVALUASI';
    row.angkaReject = row.filmTotal > 0 ? Math.round((row.filmReject / row.filmTotal) * 10000) / 100 : 0;
    row.rejectStatus = row.angkaReject <= targets.rejectMaxPercent ? 'TERCAPAI' : 'EVALUASI';
  });

  var annCapaianThorax = annThoraxTotal > 0 ? Math.round((annThoraxSesuai / annThoraxTotal) * 10000) / 100 : 0;
  var annAngkaReject = annFilmTotal > 0 ? Math.round((annFilmReject / annFilmTotal) * 10000) / 100 : 0;

  var totalKunjungan = filtered.length;
  var thoraxSelesai = filtered.filter(function(t) {
    return t.isThorax && t.statusWaktuTunggu !== 'Menunggu Ekspertise';
  });
  var thoraxSesuai = thoraxSelesai.filter(function(t) {
    return t.statusWaktuTunggu === 'Sesuai Standar';
  });
  var capaianThorax = thoraxSelesai.length > 0
    ? Math.round((thoraxSesuai.length / thoraxSelesai.length) * 10000) / 100
    : 0;

  var totalFilmTerpakai = 0;
  var totalFilmReject = 0;
  var byMonth = {};
  var byAsal = {};
  var byJaminan = {};
  var byUsia = { Balita: 0, Anak: 0, Dewasa: 0, Lansia: 0 };
  var byGender = { 'Laki-laki': 0, 'Perempuan': 0 };
  var byShift = { 'SIF 1': 0, 'SIF 2': 0, 'SIF 3': 0 };
  var byModalitas = {};
  var byPemeriksaan = {};
  var byAlasanReject = {};

  filtered.forEach(function(t) {
    totalFilmTerpakai += Number(t.jmlFilmTerpakai || 0);
    totalFilmReject += Number(t.jmlFilmDitolak || 0);

    var mKey = t.periodeBulan || 'Lainnya';
    if (!byMonth[mKey]) byMonth[mKey] = { total: 0, thoraxTotal: 0, thoraxSesuai: 0, filmTotal: 0, filmReject: 0 };
    byMonth[mKey].total++;
    byMonth[mKey].filmTotal += Number(t.jmlFilmTerpakai || 0) + Number(t.jmlFilmDitolak || 0);
    byMonth[mKey].filmReject += Number(t.jmlFilmDitolak || 0);
    if (t.isThorax && t.statusWaktuTunggu !== 'Menunggu Ekspertise') {
      byMonth[mKey].thoraxTotal++;
      if (t.statusWaktuTunggu === 'Sesuai Standar') byMonth[mKey].thoraxSesuai++;
    }

    byAsal[t.asalPasien] = (byAsal[t.asalPasien] || 0) + 1;
    byJaminan[t.jenisJaminan] = (byJaminan[t.jenisJaminan] || 0) + 1;
    if (byUsia[t.kategoriUsia] !== undefined) byUsia[t.kategoriUsia]++;
    if (byGender[t.jenisKelamin] !== undefined) byGender[t.jenisKelamin]++;
    if (byShift[t.sif] !== undefined) byShift[t.sif]++;
    byModalitas[t.modalitas] = (byModalitas[t.modalitas] || 0) + 1;
    byPemeriksaan[t.jenisPemeriksaan] = (byPemeriksaan[t.jenisPemeriksaan] || 0) + 1;
    if (t.statusFilm === 'Reject' && t.alasanReject) {
      byAlasanReject[t.alasanReject] = (byAlasanReject[t.alasanReject] || 0) + Number(t.jmlFilmDitolak || 1);
    }
  });

  var byDay = {};
  filtered.forEach(function(t) {
    var dKey = String(t.tanggalMasuk || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dKey)) return;
    if (!byDay[dKey]) byDay[dKey] = { total: 0, sif1: 0, sif2: 0, sif3: 0, thorax: 0, reject: 0 };
    byDay[dKey].total++;
    if (t.sif === 'SIF 1') byDay[dKey].sif1++;
    else if (t.sif === 'SIF 2') byDay[dKey].sif2++;
    else if (t.sif === 'SIF 3') byDay[dKey].sif3++;
    if (t.isThorax) byDay[dKey].thorax++;
    if (t.statusFilm === 'Reject') byDay[dKey].reject += Math.max(1, Number(t.jmlFilmDitolak || 1));
  });

  function buildDayPoint_(iso) {
    var it = byDay[iso] || { total: 0, sif1: 0, sif2: 0, sif3: 0, thorax: 0, reject: 0 };
    var p = iso.split('-');
    var fullDate = p.length === 3 ? (p[2] + '/' + p[1] + '/' + p[0]) : iso;
    return {
      tanggal: iso,
      label: fullDate.slice(0, 5),
      fullDate: fullDate,
      total: it.total,
      sif1: it.sif1,
      sif2: it.sif2,
      sif3: it.sif3,
      thorax: it.thorax,
      reject: it.reject
    };
  }

  var dailyTrend = [];
  var rStart = '', rEnd = '';
  if (f.periodeTipe === 'Bulanan' && /^\d{4}-\d{2}$/.test(String(f.periodeBulan || ''))) {
    var bp = String(f.periodeBulan).split('-');
    var lastD = new Date(Number(bp[0]), Number(bp[1]), 0).getDate();
    rStart = f.periodeBulan + '-01';
    rEnd = f.periodeBulan + '-' + ('0' + lastD).slice(-2);
  } else if (f.periodeTipe === 'Kustom' && f.startDate && f.endDate && f.startDate <= f.endDate) {
    rStart = String(f.startDate).slice(0, 10);
    rEnd = String(f.endDate).slice(0, 10);
  }
  if (rStart && rEnd) {
    var sDt = new Date(rStart + 'T00:00:00');
    var eDt = new Date(rEnd + 'T00:00:00');
    var span = Math.round((eDt.getTime() - sDt.getTime()) / 86400000);
    if (!isNaN(span) && span >= 0 && span <= 62) {
      for (var di = 0; di <= span; di++) {
        var cur = new Date(sDt.getFullYear(), sDt.getMonth(), sDt.getDate() + di);
        var cIso = cur.getFullYear() + '-' + ('0' + (cur.getMonth() + 1)).slice(-2) + '-' + ('0' + cur.getDate()).slice(-2);
        dailyTrend.push(buildDayPoint_(cIso));
      }
    }
  }
  if (!dailyTrend.length) {
    dailyTrend = Object.keys(byDay).sort().map(buildDayPoint_);
  }

  var denomFilm = totalFilmTerpakai + totalFilmReject;
  var angkaReject = denomFilm > 0 ? Math.round((totalFilmReject / denomFilm) * 10000) / 100 : 0;

  var sortedMonths = Object.keys(byMonth).sort();
  var monthlyTrend = sortedMonths.map(function(m) {
    var b = byMonth[m];
    return {
      bulan: m,
      total: b.total,
      thoraxTotal: b.thoraxTotal,
      thoraxSesuai: b.thoraxSesuai,
      capaianThorax: b.thoraxTotal > 0 ? Math.round((b.thoraxSesuai / b.thoraxTotal) * 10000) / 100 : 0,
      angkaReject: b.filmTotal > 0 ? Math.round((b.filmReject / b.filmTotal) * 10000) / 100 : 0
    };
  });

  var examList = Object.keys(byPemeriksaan).map(function(k) {
    return { nama: k, jumlah: byPemeriksaan[k] };
  }).sort(function(a, b) { return b.jumlah - a.jumlah; });

  var thoraxStatus = (thoraxSelesai.length > 0 && capaianThorax >= targets.thoraxTargetPercent) ? 'TERCAPAI' : 'EVALUASI';
  var rejectStatus = angkaReject <= targets.rejectMaxPercent ? 'TERCAPAI' : 'EVALUASI';

  var narasi = [];
  if (thoraxStatus === 'TERCAPAI') {
    narasi.push('Indikator Waktu Tunggu Foto Thorax mencapai ' + capaianThorax.toFixed(2) + '% (TERCAPAI, melampaui standar >=' + targets.thoraxTargetPercent + '% dengan batas <=' + targets.thoraxMaxMinutes + ' menit).');
  } else {
    var gap = Math.max(0, Math.round((targets.thoraxTargetPercent - capaianThorax) * 100) / 100);
    narasi.push('PERLU EVALUASI: Capaian Waktu Tunggu Foto Thorax sebesar ' + capaianThorax.toFixed(2) + '%, masih kurang ' + gap.toFixed(2) + '% dari standar >=' + targets.thoraxTargetPercent + '%. Direkomendasikan optimalisasi antrean ekspertise dokter radiologi.');
  }
  if (rejectStatus === 'TERCAPAI') {
    narasi.push('Indikator Angka Reject Film terkendali pada ' + angkaReject.toFixed(2) + '% (TERCAPAI, di bawah ambang batas maksimal <=' + targets.rejectMaxPercent + '%).');
  } else {
    narasi.push('PERLU EVALUASI: Angka Reject Film sebesar ' + angkaReject.toFixed(2) + '% melebihi ambang batas <=' + targets.rejectMaxPercent + '%. Direkomendasikan supervisi teknik posisi & kalibrasi printer/eksposur.');
  }

  return {
    targets: targets,
    annualYear: annualYear,
    kpi: {
      totalKunjungan: totalKunjungan,
      menungguEkspertise: filtered.filter(function(t) { return t.statusWaktuTunggu === 'Menunggu Ekspertise'; }).length,
      thoraxTotal: thoraxSelesai.length,
      thoraxSesuai: thoraxSesuai.length,
      capaianThorax: capaianThorax,
      thoraxStatus: thoraxStatus,
      totalFilmTerpakai: totalFilmTerpakai,
      totalFilmReject: totalFilmReject,
      angkaReject: angkaReject,
      rejectStatus: rejectStatus
    },
    dailyTrend: dailyTrend,
    monthlyTrend: monthlyTrend,
    monthlyBreakdown: monthlyBreakdown,
    annualQualitySummary: {
      thoraxTotal: annThoraxTotal,
      thoraxSesuai: annThoraxSesuai,
      capaianThorax: annCapaianThorax,
      thoraxStatus: (annThoraxTotal > 0 && annCapaianThorax >= targets.thoraxTargetPercent) ? 'TERCAPAI' : 'EVALUASI',
      filmTotal: annFilmTotal,
      filmReject: annFilmReject,
      angkaReject: annAngkaReject,
      rejectStatus: annAngkaReject <= targets.rejectMaxPercent ? 'TERCAPAI' : 'EVALUASI'
    },
    byAsal: byAsal,
    byJaminan: byJaminan,
    byUsia: byUsia,
    byGender: byGender,
    byShift: byShift,
    byModalitas: byModalitas,
    byAlasanReject: byAlasanReject,
    top10Exams: examList.slice(0, 10),
    allActiveExams: examList,
    narasi: narasi
  };
}

function logReportGeneration(token, payload) {
  var user = requirePermission_(token, 'generate_laporan');
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw new Error('Server sedang sibuk.');
  try {
    var sheet = getSS_().getSheetByName(SHEET_NAMES.REPORTS);
    var ts = Utilities.formatDate(new Date(), TIMEZONE, 'dd/MM/yyyy HH:mm') + ' WIB';
    var idLap = 'LAP-' + Utilities.formatDate(new Date(), TIMEZONE, 'yyyyMMdd-HHmmss');
    sheet.appendRow([
      idLap, ts, String(payload.format || 'PDF'),
      String(payload.periodeTipe || 'Bulanan'),
      String(payload.periodeLabel || ''),
      Number(payload.totalPasien || 0),
      Number(payload.capaianThorax || 0),
      Number(payload.angkaReject || 0),
      user.namaLengkap
    ]);
    sheet.getRange(sheet.getLastRow(), 2).setNumberFormat('@');
    return { success: true, logs: getReportLogs(token) };
  } finally {
    lock.releaseLock();
  }
}

function getReportLogs(token) {
  requirePermission_(token, 'generate_laporan');
  var sheet = getSS_().getSheetByName(SHEET_NAMES.REPORTS);
  if (!sheet || sheet.getLastRow() <= 1) return [];
  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 9).getValues();
  var out = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    out.push({
      idLaporan: String(rows[i][0]),
      timestamp: formatCellDateTimeId_(rows[i][1]),
      format: String(rows[i][2]),
      periodeTipe: String(rows[i][3]),
      periodeLabel: String(rows[i][4]),
      totalPasien: Number(rows[i][5] || 0),
      capaianThorax: Number(rows[i][6] || 0),
      angkaReject: Number(rows[i][7] || 0),
      pembuat: String(rows[i][8])
    });
  }
  return out;
}
