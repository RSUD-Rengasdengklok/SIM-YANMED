import { DoctorMasterItem, FeatureKey, RoleCode, RolePermissionsMap, StaffMasterItem, UnitCode, UnitDefinition } from './types';
import { RADIOLOGY_146_EXAMS } from './radiologyCatalog';
import { INPATIENT_DEFAULT_LOCATIONS } from './inpatientRooms';

export const ASAL_PASIEN_DEFAULT = [
  'IGD',
  'Rawat Inap',
  'Rawat Jalan',
  'ICU',
  'MCU',
  'Luar',
  'PICU',
  'NICU',
  'Perina',
];

export const JAMINAN_DEFAULT = [
  'BPJS Kesehatan',
  'UHC / Karawang Sehat',
  'Umum',
  'Jasa Raharja',
  'Asuransi Swasta',
  'Perusahaan',
  'Kemenkes RI',
  'Global Fund',
];

export const UKURAN_FILM_DEFAULT = ['Tidak Cetak', '8 x 10', '11 x 14', '14 x 17'];

export const ALASAN_REJECT_DEFAULT = [
  'Posisi',
  'Eksposur',
  'Pergerakan Pasien',
  'Artefak',
  'Alat/Printer',
];

export const DEFAULT_DOCTORS: DoctorMasterItem[] = [
  // 12 Dokter Spesialis
  { id: 'DOK-001', nama: 'dr. Erick Kristianto Adityatama, Sp.A', nipSip: '503/6196/204/SIP.DS/IX/DPMPTSP/2025', spesialisasi: 'Anak', kontak: '08112751774', jadwal: 'On-Call Konsulen 24 Jam', statusAktif: true },
  { id: 'DOK-002', nama: 'dr. Rury Maharani Adna, Sp.PD', nipSip: '503/9317/57/SIP.DS/XII/DPMPTSP/2025', spesialisasi: 'Penyakit Dalam', kontak: '082390767706', jadwal: 'On-Call Konsulen 24 Jam', statusAktif: true },
  { id: 'DOK-003', nama: 'dr. Ryan Tresna Putra, Sp.PD', nipSip: '503/7553/240/SIP.DS/X/DPMPTSP/2025', spesialisasi: 'Penyakit Dalam', kontak: '081281090024', jadwal: 'On-Call Konsulen 24 Jam', statusAktif: true },
  { id: 'DOK-004', nama: 'dr. Ditto Ruldifar Pribadi, Sp.B', nipSip: '503/7555/242/SIP.DS/X/DPMPTSP/2025', spesialisasi: 'Bedah', kontak: '085384476294', jadwal: 'On-Call Konsulen 24 Jam', statusAktif: true },
  { id: 'DOK-005', nama: 'dr. Yandi Jayaprana, Sp.OG', nipSip: '503/8096/271/SIP.DS/XI/DPMPTSP/2025', spesialisasi: 'Kebidanan & Kandungan', kontak: '0811170173', jadwal: 'On-Call Konsulen 24 Jam', statusAktif: true },
  { id: 'DOK-006', nama: 'dr. Jeffri Syahputra, Sp.OG', nipSip: '503/7292/231/SIP.DS/X/DPMPTSP/2025', spesialisasi: 'Kebidanan & Kandungan', kontak: '082161399003', jadwal: 'On-Call Konsulen 24 Jam', statusAktif: true },
  { id: 'DOK-007', nama: 'dr. Pasca Alfajra, Sp.OG', nipSip: '503/5580/199/SIP.DS/VII/DPMPTSP/2026', spesialisasi: 'Kebidanan & Kandungan', kontak: '082390171043', jadwal: 'On-Call Konsulen 24 Jam', statusAktif: true },
  { id: 'DOK-008', nama: 'dr. Muhammad Husain, Sp.An', nipSip: '', spesialisasi: 'Anestesi', kontak: '', jadwal: 'On-Call Konsulen 24 Jam', statusAktif: true },
  { id: 'DOK-009', nama: 'dr. Nurlisha Ardhilla, Sp.PK', nipSip: '', spesialisasi: 'Patologi Klinik', kontak: '', jadwal: 'On-Call & Validasi Lab', statusAktif: true },
  { id: 'DOK-010', nama: 'dr. B Rexy Apriandi Wijaya, Sp.Rad', nipSip: '', spesialisasi: 'Radiologi', kontak: '', jadwal: 'On-Call & Ekspertise 24 Jam', statusAktif: true },
  { id: 'DOK-011', nama: 'dr. Fitriani Tri Rahayu, Sp.N', nipSip: '', spesialisasi: 'Saraf', kontak: '', jadwal: 'On-Call Konsulen 24 Jam', statusAktif: true },
  { id: 'DOK-012', nama: 'dr. Fuad Nashrullhaq Mulyana, Sp.An-TI', nipSip: '', spesialisasi: 'Anestesi', kontak: '', jadwal: 'On-Call Konsulen 24 Jam', statusAktif: true },

  // 11 Dokter IGD / Dokter Umum (GP)
  { id: 'DOK-013', nama: 'dr. Muhammad Shauma', nipSip: '', spesialisasi: 'Dokter Umum / IGD', kontak: '', jadwal: 'Rotasi Shift IGD 24 Jam', statusAktif: true },
  { id: 'DOK-014', nama: 'dr. Aisyah Nuur Ramdhani', nipSip: '', spesialisasi: 'Dokter Umum / IGD', kontak: '', jadwal: 'Rotasi Shift IGD 24 Jam', statusAktif: true },
  { id: 'DOK-015', nama: 'dr. Delia Putri Dzahri', nipSip: '', spesialisasi: 'Dokter Umum / IGD', kontak: '', jadwal: 'Rotasi Shift IGD 24 Jam', statusAktif: true },
  { id: 'DOK-016', nama: 'dr. Asep Duta Amwalia', nipSip: '', spesialisasi: 'Dokter Umum / IGD', kontak: '', jadwal: 'Rotasi Shift IGD 24 Jam', statusAktif: true },
  { id: 'DOK-017', nama: 'dr. Noval Fajrian Cipta', nipSip: '', spesialisasi: 'Dokter Umum / IGD', kontak: '', jadwal: 'Rotasi Shift IGD 24 Jam', statusAktif: true },
  { id: 'DOK-018', nama: 'dr. Alda Rizqia Damayanty', nipSip: '', spesialisasi: 'Dokter Umum / IGD', kontak: '', jadwal: 'Rotasi Shift IGD 24 Jam', statusAktif: true },
  { id: 'DOK-019', nama: 'dr. Annisya Permatasari', nipSip: '', spesialisasi: 'Dokter Umum / IGD', kontak: '', jadwal: 'Rotasi Shift IGD 24 Jam', statusAktif: true },
  { id: 'DOK-020', nama: 'dr. Siti Suryani', nipSip: '', spesialisasi: 'Dokter Umum / IGD', kontak: '', jadwal: 'Rotasi Shift IGD 24 Jam', statusAktif: true },
  { id: 'DOK-021', nama: 'dr. Galih Putra Pratama', nipSip: '', spesialisasi: 'Dokter Umum / IGD', kontak: '', jadwal: 'Rotasi Shift IGD 24 Jam', statusAktif: true },
  { id: 'DOK-022', nama: 'dr. Thariq Muslim, M.H', nipSip: '', spesialisasi: 'Dokter Umum / IGD', kontak: '', jadwal: 'Rotasi Shift IGD 24 Jam', statusAktif: true },
  { id: 'DOK-023', nama: 'dr. Noval Yufansa Pebrian', nipSip: '', spesialisasi: 'Dokter Umum / IGD', kontak: '', jadwal: 'Rotasi Shift IGD 24 Jam', statusAktif: true },
];

export const DEFAULT_RADIOGRAFERS: StaffMasterItem[] = [
  { id: 'RAD-001', nama: 'Ahmad Fauzi, A.Md.Rad', nipStr: '198804122015031002', jabatan: 'Kepala Unit Radiologi', unitCode: 'RAD', kontak: '081294401122', jadwal: 'Shift Pagi / Supervisi', statusAktif: true },
  { id: 'RAD-002', nama: 'Siti Nurhaliza, A.Md.Rad', nipStr: '199308212019032008', jabatan: 'Radiografer Pelaksana', unitCode: 'RAD', kontak: '085711223344', jadwal: 'Rotasi SIF 1-3', statusAktif: true },
  { id: 'RAD-003', nama: 'Rizky Pratama, A.Md.Rad', nipStr: '199501142020121005', jabatan: 'Radiografer Pelaksana', unitCode: 'RAD', kontak: '082199887766', jadwal: 'Rotasi SIF 1-3', statusAktif: true },
  { id: 'RAD-004', nama: 'Dewi Anggraini, A.Md.Rad', nipStr: '199406102020122009', jabatan: 'Radiografer Pelaksana', unitCode: 'RAD', kontak: '081344556677', jadwal: 'Rotasi SIF 1-3', statusAktif: true },
  { id: 'RAD-005', nama: 'Bagus Setiawan, A.Md.Rad', nipStr: '199611032022031004', jabatan: 'Radiografer Pelaksana', unitCode: 'RAD', kontak: '085277889900', jadwal: 'Rotasi SIF 1-3', statusAktif: true },
  { id: 'RAD-006', nama: 'Nadia Rahmawati, A.Md.Rad', nipStr: '199703282022032011', jabatan: 'Radiografer Pelaksana', unitCode: 'RAD', kontak: '081933445566', jadwal: 'Rotasi SIF 1-3', statusAktif: true },
  { id: 'RAD-007', nama: 'Taufik Hidayat, A.Md.Rad', nipStr: '199209192019031006', jabatan: 'Radiografer Pelaksana (CT/DR)', unitCode: 'RAD', kontak: '081266778899', jadwal: 'Rotasi SIF 1-3', statusAktif: true },
];

export const HOSPITAL_UNITS: UnitDefinition[] = [
  // PENUNJANG MEDIS (9)
  {
    code: 'RAD',
    name: 'Instalasi Radiologi',
    shortName: 'Radiologi',
    category: 'Penunjang Medis',
    slaLabel: 'Waktu Tunggu Foto Thorax (<=180 mnt)',
    slaMaxMinutes: 180,
    targetPercent: 80,
    secondaryMetricLabel: 'Angka Reject Film (<=2%)',
    secondaryTargetPercent: 2,
    secondaryDirection: 'max',
    examCatalog: RADIOLOGY_146_EXAMS.map((e) => e[0]),
    defaultStaff: DEFAULT_RADIOGRAFERS.map((r) => r.nama),
    defaultLocations: ['Digital Radiografi X-Ray', 'CT-Scan (Somato)', 'USG 2D', 'USG 3D', 'Portable X-Ray'],
    customFieldLabel: 'Catatan Klinis / Indikasi',
    customFieldPlaceholder: 'Contoh: Suspek pneumonia, kontrol post-thorax tube',
    description: '146 jenis pemeriksaan X-Ray, CT-Scan, USG, Portable, serta monitoring ekspertise 2-tahap & angka reject film.',
  },
  {
    code: 'LAB',
    name: 'Instalasi Laboratorium',
    shortName: 'Laboratorium',
    category: 'Penunjang Medis',
    slaLabel: 'TAT Hasil Darah Rutin / Cito (<=60 mnt)',
    slaMaxMinutes: 60,
    targetPercent: 85,
    secondaryMetricLabel: 'Pelaporan Nilai Kritis <=30 mnt',
    secondaryTargetPercent: 95,
    secondaryDirection: 'min',
    examCatalog: [
      'Darah Lengkap (CBC)', 'Gula Darah Sewaktu (GDS)', 'Gula Darah Puasa & 2JPP',
      'Kimia Klinik (SGOT/SGPT/Ureum/Kreatinin)', 'Elektrolit (Na, K, Cl)',
      'Analisa Gas Darah (AGD)', 'Troponin I / CK-MB', 'Urinalisis Lengkap',
      'Feses Lengkap', 'Dengue NS1 / IgG IgM', 'Widal / Tubex TF', 'HBsAg / Anti-HIV',
      'BTA / TCM GeneXpert', 'Kultur & Uji Kepekaan', 'Koagulasi (PT / APTT / INR)',
    ],
    defaultStaff: ['Dina Mariani, A.Md.AK', 'Fajar Kurnia, S.Tr.AK', 'Larasati Dewi, A.Md.AK'],
    defaultLocations: ['Ruang Hematologi', 'Ruang Kimia Klinik', 'Ruang Mikrobiologi', 'Loket Sampling IGD'],
    customFieldLabel: 'Hasil / Nilai Kritis',
    customFieldPlaceholder: 'Contoh: Hb 7.2 g/dL (Kritis - lapor DPJP)',
    description: 'Pengelolaan sampel hematologi, kimia klinik, mikrobiologi, TAT pemeriksaan, dan pelaporan nilai kritis.',
  },
  {
    code: 'FAR',
    name: 'Instalasi Farmasi',
    shortName: 'Farmasi',
    category: 'Penunjang Medis',
    slaLabel: 'Waktu Tunggu Obat Jadi (<=30 mnt)',
    slaMaxMinutes: 30,
    targetPercent: 80,
    secondaryMetricLabel: 'Kesesuaian Fornas (%)',
    secondaryTargetPercent: 90,
    secondaryDirection: 'min',
    examCatalog: [
      'Resep Obat Jadi Rawat Jalan', 'Resep Obat Racikan Rawat Jalan', 'Resep Cito IGD',
      'Distribusi UDD Rawat Inap', 'Resep Pulang Pasien', 'Pelayanan Informasi Obat (PIO)',
      'Rekonsiliasi Obat Masuk', 'Penyiapan Sitostatika / Injeksi IV', 'Permintaan Alkes & BMHP',
    ],
    defaultStaff: ['apt. Rina Wulandari, S.Farm', 'apt. Yoga Pratama, S.Farm', 'Nurul Hidayah, A.Md.Farm'],
    defaultLocations: ['Depo Rawat Jalan', 'Depo IGD 24 Jam', 'Depo Rawat Inap', 'Depo IBS / OK'],
    customFieldLabel: 'Detail Resep / Fornas',
    customFieldPlaceholder: 'Contoh: 5 R/ non-racik, sesuai Fornas, edukasi dosis',
    description: 'Monitoring waktu tunggu resep jadi/racikan, ketersediaan obat Fornas, dan distribusi depo 24 jam.',
  },
  {
    code: 'GIZ',
    name: 'Instalasi Gizi',
    shortName: 'Gizi',
    category: 'Penunjang Medis',
    slaLabel: 'Ketepatan Waktu Distribusi Diet (<=45 mnt)',
    slaMaxMinutes: 45,
    targetPercent: 90,
    secondaryMetricLabel: 'Sisa Makanan <=20%',
    secondaryTargetPercent: 85,
    secondaryDirection: 'min',
    examCatalog: [
      'Skrining Gizi Awal (MST/STRONG-Kids)', 'Asuhan Gizi Terapi (ADIME)',
      'Distribusi Diet Biasa (Nasi/Tim/Bubur)', 'Diet Rendah Garam (RG)', 'Diet Diabetes Melitus (DM)',
      'Diet Tinggi Kalori Tinggi Protein (TKTP)', 'Diet Cair / Enteral NGT', 'Konseling Gizi Rawat Jalan',
    ],
    defaultStaff: ['Fitria Lestari, S.Gz', 'Maya Sari, A.Md.Gz', 'Hendra Saputra, A.Md.Gz'],
    defaultLocations: ['Dapur Utama Gizi', 'Distribusi Ranap Lt. 1', 'Distribusi Ranap Lt. 2', 'Poli Gizi'],
    customFieldLabel: 'Jenis Diet / Alergi',
    customFieldPlaceholder: 'Contoh: Diet DM 1700 kkal rendah garam, alergi seafood',
    description: 'Skrining gizi pasien, pemesanan diet terapetik, ketepatan distribusi makan, dan evaluasi sisa makanan.',
  },
  {
    code: 'REH',
    name: 'Rehabilitasi Medik',
    shortName: 'Rehab Medik',
    category: 'Penunjang Medis',
    slaLabel: 'Waktu Tunggu Terapi (<=60 mnt)',
    slaMaxMinutes: 60,
    targetPercent: 85,
    secondaryMetricLabel: 'Kepatuhan Kunjungan Terapi',
    secondaryTargetPercent: 85,
    secondaryDirection: 'min',
    examCatalog: [
      'Fisioterapi Stroke / Neurologi', 'Terapi Nyeri Low Back Pain (TENS/US)',
      'Short Wave Diathermy (SWD)', 'Latihan ROM Pasca Fraktur', 'Nebulizer / Chest Physiotherapy',
      'Terapi Wicara & Disfagia', 'Okupasi Terapi Anak / Dewasa', 'Asesmen Dokter Sp.KFR',
    ],
    defaultStaff: ['Arif Rahman, Ftr', 'Sinta Dewi, A.Md.Ft', 'Budi Santoso, A.Md.OT'],
    defaultLocations: ['Ruang Fisioterapi', 'Ruang Okupasi Terapi', 'Ruang Terapi Wicara', 'Bedside Ranap'],
    customFieldLabel: 'Modalitas & Evaluasi Fungsi',
    customFieldPlaceholder: 'Contoh: Sesi ke-4, peningkatan ROM bahu kanan 20°',
    description: 'Pencatatan sesi fisioterapi, okupasi terapi, terapi wicara, dan perkembangan fungsi pasien.',
  },
  {
    code: 'BDR',
    name: 'Bank Darah (BDRS)',
    shortName: 'BDRS',
    category: 'Penunjang Medis',
    slaLabel: 'Waktu Siap Darah Cito (<=60 mnt)',
    slaMaxMinutes: 60,
    targetPercent: 90,
    secondaryMetricLabel: 'Reaksi Transfusi <=1%',
    secondaryTargetPercent: 1,
    secondaryDirection: 'max',
    examCatalog: [
      'Permintaan PRC (Packed Red Cell)', 'Permintaan WB (Whole Blood)',
      'Permintaan TC (Thrombocyte Concentrate)', 'Permintaan FFP (Fresh Frozen Plasma)',
      'Pemeriksaan Golongan Darah & Rhesus', 'Uji Silang Serasi (Crossmatch)',
      'Coombs Test Direct / Indirect', 'Pelaporan Reaksi Transfusi',
    ],
    defaultStaff: [
      'Budi Purnomo',
      'Luthfiyah Rohadatul Aisy, Amd.AK',
      'Detia Eka Putri, A.Md.Kes',
      'Sultan Rahmat Kurniawan, A.Md.Kes',
      'Millenia Ramadhani, A.Md.Kes',
      'Dinda Hani Yulianti, A.Md.AK',
      'Galuh Ramadhan Hadiwangsa, A.Md.AK',
      'Novalino Fahreza Zen, A.Md.Kes',
    ],
    defaultLocations: [
      'Ruang PONEK / VK Bersalin',
      'Instalasi Gawat Darurat (IGD)',
      'Ruang Rawat Inap Nifas & Kebidanan',
      'Intensive Care Unit (ICU / NICU)',
      'Instalasi Bedah Sentral (Kamar Operasi)',
      'Ruang Crossmatch BDRS',
      'Cold Chain Darah',
    ],
    customFieldLabel: 'Indikasi Transfusi & Diagnosa',
    customFieldPlaceholder: 'Contoh: Anemia Gravis Hb 5.4 g/dL, Perdarahan Post Partum',
    description: 'Monitoring stok & permintaan komponen darah (FEFO), crossmatch, restok UTD PMI, dan rekap keuangan.',
  },
  {
    code: 'RM',
    name: 'Instalasi Rekam Medis',
    shortName: 'Rekam Medis',
    category: 'Penunjang Medis',
    slaLabel: 'Penyediaan Berkas RM Rajal (<=10 mnt)',
    slaMaxMinutes: 10,
    targetPercent: 90,
    secondaryMetricLabel: 'Kelengkapan Resume 24 Jam',
    secondaryTargetPercent: 95,
    secondaryDirection: 'min',
    examCatalog: [
      'Pengkodean ICD-10 & ICD-9-CM', 'Assembling Berkas Rawat Inap',
      'Audit Kelengkapan Resume Medis', 'Penyediaan Berkas RM Rajal', 'Klaim Verifikasi BPJS / Casemix',
      'Penerbitan Surat Keterangan Medis / Visum', 'Digitalisasi / Alih Media RM',
    ],
    defaultStaff: ['Indra Gunawan, A.Md.RMIK', 'Ratih Permata, S.Tr.Kes', 'Rudi Hartono, A.Md.RMIK'],
    defaultLocations: ['Loket Pendaftaran Sentral', 'Ruang Filing RM', 'Ruang Koding & Casemix'],
    customFieldLabel: 'Kode ICD-10 / Kelengkapan',
    customFieldPlaceholder: 'Contoh: J18.9 Pneumonia, Resume lengkap <24 jam',
    description: 'Waktu penyediaan berkas, ketepatan pengkodean ICD, kelengkapan resume medis, dan indeks Casemix.',
  },
  {
    code: 'CSSD',
    name: 'Instalasi CSSD',
    shortName: 'CSSD',
    category: 'Penunjang Medis',
    slaLabel: 'Siklus Sterilisasi Set Instrumen (<=120 mnt)',
    slaMaxMinutes: 120,
    targetPercent: 95,
    secondaryMetricLabel: 'Lulus Uji Indikator Biologi',
    secondaryTargetPercent: 100,
    secondaryDirection: 'min',
    examCatalog: [
      'Sterilisasi Set Bedah Mayor (Autoclave)', 'Sterilisasi Set SC / VK',
      'Sterilisasi Instrumen Gigi & Poli', 'Sterilisasi Linen Operasi',
      'Sterilisasi Suhu Rendah (Plasma)', 'Uji Bowie-Dick & Indikator Biologi',
      'Distribusi Instrumen Steril Unit',
    ],
    defaultStaff: ['Supriadi, A.Md.Kep', 'Ani Suryani, S.Kep', 'Dede Kurnia, AMK'],
    defaultLocations: ['Zona Dekontaminasi', 'Zona Packing', 'Autoclave Steam 01-02', 'Gudang Steril'],
    customFieldLabel: 'Batch Mesin & Indikator',
    customFieldPlaceholder: 'Contoh: Autoclave-01 Batch #14, Suhu 134°C, Lulus BI',
    description: 'Kendali mutu dekontaminasi, packing, sterilisasi uap/plasma, dan distribusi instrumen steril lintas unit.',
  },
  {
    code: 'PJZ',
    name: 'Pemulasaraan Jenazah',
    shortName: 'Jenazah',
    category: 'Penunjang Medis',
    slaLabel: 'Waktu Respon Penjemputan (<=30 mnt)',
    slaMaxMinutes: 30,
    targetPercent: 95,
    secondaryMetricLabel: 'Kesesuaian SOP Serah Terima',
    secondaryTargetPercent: 100,
    secondaryDirection: 'min',
    examCatalog: [
      'Pemulasaraan Jenazah Umum', 'Pemulasaraan Jenazah Infeksius / Khusus',
      'Penyimpanan Cold Storage', 'Pelayanan Visum et Repertum (Luar)',
      'Koordinasi Ambulans Jenazah', 'Serah Terima Keluarga / Kepolisian',
    ],
    defaultStaff: ['M. Ridwan, S.Kom', 'Asep Saepudin', 'Ujang Suryana'],
    defaultLocations: ['Ruang Transit Jenazah', 'Cold Storage', 'Ruang Pemulasaraan'],
    customFieldLabel: 'Status Serah Terima / Ambulans',
    customFieldPlaceholder: 'Contoh: Surat kematian lengkap, diantar ambulans RS',
    description: 'Pencatatan waktu respon, pemulasaraan sesuai SOP, okupansi cold storage, dan serah terima keluarga.',
  },

  // PELAYANAN MEDIS (6)
  {
    code: 'IGD',
    name: 'Instalasi Gawat Darurat (IGD)',
    shortName: 'IGD',
    category: 'Pelayanan Medis',
    slaLabel: 'Waktu Tanggap Dokter (<=5 mnt)',
    slaMaxMinutes: 5,
    targetPercent: 95,
    secondaryMetricLabel: 'Boarding Time <=6 Jam',
    secondaryTargetPercent: 85,
    secondaryDirection: 'min',
    examCatalog: [
      'Triase Merah (Resusitasi)', 'Triase Kuning (Emergent / Urgent)', 'Triase Hijau (Non-Urgent)',
      'Triase Hitam (DOA)', 'Observasi Acute Care', 'Tindakan Bedah Minor / Jahit Luka',
      'Rujukan Terpadu SISRUTE', 'Stabilisasi Stroke / ACS',
    ],
    defaultStaff: ['dr. Dimas Pratama (IGD)', 'Ns. Rika Handayani, S.Kep', 'Ns. Feri Irawan, S.Kep'],
    defaultLocations: ['Zona Merah / Resusitasi', 'Zona Kuning', 'Zona Hijau', 'Ponek IGD'],
    customFieldLabel: 'Triase & Tanda Vital Awal',
    customFieldPlaceholder: 'Contoh: Triase Kuning, GCS 15, TD 150/90, SpO2 94%',
    description: 'Pelayanan gawat darurat 24 jam, pemantauan triase, waktu tanggap dokter, dan integrasi rujukan penunjang.',
  },
  {
    code: 'RJ',
    name: 'Instalasi Rawat Jalan',
    shortName: 'Rawat Jalan',
    category: 'Pelayanan Medis',
    slaLabel: 'Waktu Tunggu Poli (<=60 mnt)',
    slaMaxMinutes: 60,
    targetPercent: 80,
    secondaryMetricLabel: 'Kepuasan Pasien Rajal',
    secondaryTargetPercent: 85,
    secondaryDirection: 'min',
    examCatalog: [
      'Poli Penyakit Dalam', 'Poli Anak & Pediatri', 'Poli Bedah Umum',
      'Poli Kebidanan & Kandungan (Obgyn)', 'Poli Saraf / Neurologi', 'Poli Mata',
      'Poli THT-KL', 'Poli Gigi & Mulut', 'Poli Jantung', 'Poli Paru', 'Klinik MCU',
    ],
    defaultStaff: ['Ns. Mega Utami, S.Kep', 'Yuni Kartika, A.Md.Kep', 'Imam Fauzan, A.Md.Kep'],
    defaultLocations: ['Poli Lt. 1 (Dalam/Bedah)', 'Poli Lt. 2 (Anak/Obgyn)', 'Poli Gigi & Mata', 'Klinik MCU'],
    customFieldLabel: 'Poli & Jenis Kunjungan',
    customFieldPlaceholder: 'Contoh: Poli Dalam, Kontrol rutin + rujuk Lab/Rad',
    description: 'Monitoring antrean poliklinik spesialis, rasio kunjungan baru/lama, dan waktu tunggu pelayanan.',
  },
  {
    code: 'RI',
    name: 'Instalasi Rawat Inap',
    shortName: 'Rawat Inap',
    category: 'Pelayanan Medis',
    slaLabel: 'Waktu Transfer Pasien Baru (<=60 mnt)',
    slaMaxMinutes: 60,
    targetPercent: 85,
    secondaryMetricLabel: 'Kepatuhan Visite DPJP <14.00',
    secondaryTargetPercent: 85,
    secondaryDirection: 'min',
    examCatalog: [
      'Penerimaan Pasien Masuk (Admisi)', 'Visite Dokter DPJP', 'Asuhan Keperawatan Harian',
      'Persiapan Rujukan Internal (Rad/Lab/OK)', 'Perencanaan Pulang (Discharge Planning)',
      'Perawatan Luka & Infus', 'Edukasi Pasien & Keluarga',
    ],
    defaultStaff: ['Ns. Desi Ratnasari, S.Kep', 'Ns. Galih Nugroho, S.Kep', 'Lina Marlina, A.Md.Kep'],
    defaultLocations: INPATIENT_DEFAULT_LOCATIONS,
    customFieldLabel: 'Ruang / Kelas / Rencana',
    customFieldPlaceholder: 'Contoh: Zona Fatmawati · 301 · Bed 1 (Kelas 3), Observasi hari ke-3',
    description: 'Kendali hunian tempat tidur 5 zona (123 bed), kepatuhan visite DPJP, dan koordinasi order penunjang.',
  },
  {
    code: 'ICU',
    name: 'ICU / PICU / NICU',
    shortName: 'ICU/PICU/NICU',
    category: 'Pelayanan Medis',
    slaLabel: 'Waktu Respon Tim Kritis (<=10 mnt)',
    slaMaxMinutes: 10,
    targetPercent: 95,
    secondaryMetricLabel: 'Kepatuhan Bundle VAP/CLABSI',
    secondaryTargetPercent: 90,
    secondaryDirection: 'min',
    examCatalog: [
      'Perawatan ICU Dewasa (Ventilator)', 'Perawatan ICU Dewasa (Non-Ventilator)',
      'Perawatan PICU Pediatri', 'Perawatan NICU Neonatus', 'Perawatan HCU',
      'Pemasangan CVC / A-Line', 'Weaning Ventilator', 'Manajemen Sepsis & Syok',
    ],
    defaultStaff: ['Ns. Wahyu Hidayat, S.Kep', 'Ns. Intan Permata, S.Kep', 'Ns. Bayu Aji, S.Kep'],
    defaultLocations: ['ICU Dewasa', 'PICU', 'NICU', 'Ruang Perina', 'HCU'],
    customFieldLabel: 'Mode Ventilasi / Skor Risiko',
    customFieldPlaceholder: 'Contoh: Ventilator SIMV FiO2 40%, PEEP 6, EWS 7',
    description: 'Pemantauan pasien kritis dewasa/anak/neonatus, utilisasi ventilator, dan kepatuhan bundle PPI.',
  },
  {
    code: 'IBS',
    name: 'Kamar Operasi (IBS)',
    shortName: 'IBS / OK',
    category: 'Pelayanan Medis',
    slaLabel: 'Ketepatan Mulai Operasi (<=30 mnt)',
    slaMaxMinutes: 30,
    targetPercent: 85,
    secondaryMetricLabel: 'Kelengkapan Checklist SSC',
    secondaryTargetPercent: 100,
    secondaryDirection: 'min',
    examCatalog: [
      'Operasi Elektif Bedah Umum', 'Operasi Cito / Emergensi', 'Sectio Caesarea (SC) Elektif',
      'Sectio Caesarea (SC) Cito', 'Operasi Ortopedi', 'Operasi THT / Mata',
      'Operasi Urologi', 'Pemulihan Ruang RR / PACU',
    ],
    defaultStaff: ['Ns. Heri Susanto, S.Kep', 'Ns. Neni Rahayu, S.Kep', 'Agung Wijaya, A.Md.Kep.An'],
    defaultLocations: ['OK 1 (Mayor)', 'OK 2 (Obgyn/SC)', 'OK 3 (Cito)', 'Ruang Recovery (RR)'],
    customFieldLabel: 'Jenis Anestesi & Status SSC',
    customFieldPlaceholder: 'Contoh: Spinal Anestesi, SSC Sign-In/Out Lengkap',
    description: 'Jadwal operasi elektif & cito, waktu tunggu mulai insisi, surgical safety checklist, dan koordinasi BDRS/CSSD.',
  },
  {
    code: 'VK',
    name: 'Ruang Bersalin (VK / Kebidanan)',
    shortName: 'VK / Kebidanan',
    category: 'Pelayanan Medis',
    slaLabel: 'Respon Kegawatdaruratan Maternitas (<=10 mnt)',
    slaMaxMinutes: 10,
    targetPercent: 95,
    secondaryMetricLabel: 'Pelaksanaan IMD & Partograf',
    secondaryTargetPercent: 95,
    secondaryDirection: 'min',
    examCatalog: [
      'Persalinan Normal (Spontan)', 'Persalinan Tindakan (Vakum/Forsep)',
      'Observasi Inpartu / Kala I-IV', 'Penanganan Preeklamsia / Eklamsia',
      'Penanganan Perdarahan Postpartum (HPP)', 'Rujukan Persiapan SC ke IBS',
      'Perawatan Kuretase / Abortus', 'Inisiasi Menyusu Dini (IMD)',
    ],
    defaultStaff: ['Bd. Siti Aminah, S.Tr.Keb', 'Bd. Sri Wahyuni, A.Md.Keb', 'Bd. Novita Sari, S.Tr.Keb'],
    defaultLocations: ['Ruang Bersalin VK 1', 'Ruang Bersalin VK 2', 'Ruang Observasi Maternitas', 'Kamar Tindakan'],
    customFieldLabel: 'GPA / Usia Kehamilan / APGAR',
    customFieldPlaceholder: 'Contoh: G2P1A0 uk 38 mgg, APGAR 8/9, IMD Berhasil',
    description: 'Pelayanan kebidanan 24 jam, pemantauan kegawatdaruratan maternal-neonatal, partograf, dan koordinasi IBS/NICU.',
  },
];

export const UNIT_MAP: Record<UnitCode, UnitDefinition> = HOSPITAL_UNITS.reduce(
  (acc, u) => {
    acc[u.code] = u;
    return acc;
  },
  {} as Record<UnitCode, UnitDefinition>
);

export const FEATURE_LIST: Array<{ key: FeatureKey; label: string }> = [
  { key: 'dashboard', label: 'Dashboard Analitik Unit' },
  { key: 'input_data', label: 'Input Transaksi / Pemeriksaan Baru' },
  { key: 'edit_data', label: 'Edit Data Transaksi' },
  { key: 'hapus_data', label: 'Hapus Data Transaksi' },
  { key: 'verifikasi_hasil', label: 'Verifikasi / Input Ekspertise 2-Tahap' },
  { key: 'integrasi_rujukan', label: 'Integrasi & Rujukan Antar Unit' },
  { key: 'generate_laporan', label: 'Generate & Ekspor Laporan PDF/PPT/Excel' },
  { key: 'master_data', label: 'Kelola Master Data & Target Mutu' },
  { key: 'audit_log', label: 'Lihat Rekam Jejak Audit (CRUD)' },
  { key: 'manajemen_user_role', label: 'Kelola Akun Petugas & Hak Akses Role' },
  { key: 'akses_lintas_unit', label: 'Akses Penuh Lintas Semua 15 Unit' },
];

export const DEFAULT_ROLE_PERMISSIONS: RolePermissionsMap = {
  SUPER_ADMIN: {
    dashboard: true,
    input_data: true,
    edit_data: true,
    hapus_data: true,
    verifikasi_hasil: true,
    integrasi_rujukan: true,
    generate_laporan: true,
    master_data: true,
    audit_log: true,
    manajemen_user_role: true,
    akses_lintas_unit: true,
  },
  MANAJEMEN: {
    dashboard: true,
    input_data: false,
    edit_data: false,
    hapus_data: false,
    verifikasi_hasil: false,
    integrasi_rujukan: true,
    generate_laporan: true,
    master_data: true,
    audit_log: true,
    manajemen_user_role: true,
    akses_lintas_unit: true,
  },
  KA_INSTALASI: {
    dashboard: true,
    input_data: true,
    edit_data: true,
    hapus_data: true,
    verifikasi_hasil: true,
    integrasi_rujukan: true,
    generate_laporan: true,
    master_data: true,
    audit_log: true,
    manajemen_user_role: false,
    akses_lintas_unit: false,
  },
  KEPALA_UNIT: {
    dashboard: true,
    input_data: true,
    edit_data: true,
    hapus_data: true,
    verifikasi_hasil: true,
    integrasi_rujukan: true,
    generate_laporan: true,
    master_data: true,
    audit_log: true,
    manajemen_user_role: false,
    akses_lintas_unit: false,
  },
  MOD: {
    dashboard: true,
    input_data: true,
    edit_data: true,
    hapus_data: false,
    verifikasi_hasil: true,
    integrasi_rujukan: true,
    generate_laporan: true,
    master_data: false,
    audit_log: true,
    manajemen_user_role: false,
    akses_lintas_unit: true,
  },
  STAF_UNIT: {
    dashboard: true,
    input_data: true,
    edit_data: true,
    hapus_data: false,
    verifikasi_hasil: true,
    integrasi_rujukan: true,
    generate_laporan: false,
    master_data: false,
    audit_log: false,
    manajemen_user_role: false,
    akses_lintas_unit: false,
  },
};

export const ROLE_LABELS: Record<RoleCode, string> = {
  SUPER_ADMIN: 'Super Admin IT',
  MANAJEMEN: 'Manajemen Yanmed & Penunjang',
  KA_INSTALASI: 'Ka. Instalasi',
  KEPALA_UNIT: 'Kepala Unit',
  MOD: 'Manager on Duty (MOD)',
  STAF_UNIT: 'Staf / Pelaksana Unit',
};

export const MONTH_NAMES_ID = [
  'JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI',
  'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER',
];

export const MONTH_SHORTS_ID = [
  'JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN',
  'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES',
];

export function buildAllUnitExams() {
  const list = RADIOLOGY_146_EXAMS.map((e, i) => ({
    kode: `RAD-${String(i + 1).padStart(3, '0')}`,
    nama: e[0],
    modalitas: e[1],
    isThorax: e[2],
    unitCode: 'RAD' as UnitCode,
    statusAktif: true,
  }));

  HOSPITAL_UNITS.filter((u) => u.code !== 'RAD').forEach((u) => {
    u.examCatalog.forEach((nama, idx) => {
      list.push({
        kode: `${u.code}-${String(idx + 1).padStart(3, '0')}`,
        nama,
        modalitas: u.defaultLocations[idx % u.defaultLocations.length] || u.shortName,
        isThorax: false,
        unitCode: u.code,
        statusAktif: true,
      });
    });
  });

  return list;
}

export function buildAllUnitStaff(): StaffMasterItem[] {
  const staff = [...DEFAULT_RADIOGRAFERS];
  HOSPITAL_UNITS.filter((u) => u.code !== 'RAD').forEach((u) => {
    u.defaultStaff.forEach((nama, idx) => {
      staff.push({
        id: `${u.code}-${String(idx + 1).padStart(3, '0')}`,
        nama,
        nipStr: `199${idx}0${(idx + 2) % 9}15202003100${idx + 1}`,
        jabatan: idx === 0 ? `Koordinator ${u.shortName}` : `Petugas ${u.shortName}`,
        unitCode: u.code,
        kontak: `0812${u.code.charCodeAt(0)}00${idx + 1}223`,
        jadwal: idx === 0 ? 'Shift Pagi / Supervisi' : 'Rotasi SIF 1-3',
        statusAktif: true,
      });
    });
  });
  return staff;
}

export function buildDefaultTargets() {
  const byUnit: Record<string, { slaMaxMinutes: number; targetPercent: number; secondaryTargetPercent: number }> = {};
  HOSPITAL_UNITS.forEach((u) => {
    byUnit[u.code] = {
      slaMaxMinutes: u.slaMaxMinutes,
      targetPercent: u.targetPercent,
      secondaryTargetPercent: u.secondaryTargetPercent,
    };
  });
  return {
    thoraxMaxMinutes: 180,
    thoraxTargetPercent: 80,
    rejectMaxPercent: 2,
    byUnit,
  };
}
