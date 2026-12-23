import {
  enrichIbsOperation,
  getIbsWibToday,
  type IbsKamarOk,
  type IbsKendalaRtl,
  type IbsLingkunganSkpLog,
  type IbsOperation,
  type IbsRefItem,
  type IbsSdmRecord,
  type IbsShift,
  type IbsShiftSensus,
  type IbsStateBundle,
  type IbsTindakanMaster,
} from './ibs';

export const DEFAULT_IBS_KAMAR_OK: IbsKamarOk[] = [
  {
    kodeOk: 'OK-1',
    namaOk: 'Kamar Operasi 1 (Bedah Sentral I)',
    tipeLayanan: 'Mayor / Umum / Obgyn',
    aktif: true,
    statusSaatIni: 'READY',
    idOperasiAktif: '',
    catatan: 'HVAC HEPA Aktif (19-24 C, 40-60%)',
  },
  {
    kodeOk: 'OK-2',
    namaOk: 'Kamar Operasi 2 (Bedah Sentral II)',
    tipeLayanan: 'Minor / Umum / Obgyn / Cito',
    aktif: true,
    statusSaatIni: 'READY',
    idOperasiAktif: '',
    catatan: 'Siap Elektif & Cito Paralel',
  },
  {
    kodeOk: 'OK-3',
    namaOk: 'Kamar Operasi 3 (Ekspansi)',
    tipeLayanan: 'Cadangan / Spesialistik',
    aktif: false,
    statusSaatIni: 'READY',
    idOperasiAktif: '',
    catatan: 'Non-aktif bawaan, aktifkan melalui Master Data bila ekspansi dibuka',
  },
];

export const DEFAULT_IBS_TINDAKAN: IbsTindakanMaster[] = [
  { kodeTindakan: 'TND-001', namaTindakan: 'Sectio Caesarea (SC) Transperitonealis Profunda', ksmSmf: 'Bedah Kebidanan', defaultGolongan: 'Operasi Besar', defaultLuka: 'Operasi Bersih Tercemar', defaultIcd10: 'O82', defaultDiagnosis: 'Persalinan dengan Sectio Caesarea' },
  { kodeTindakan: 'TND-002', namaTindakan: 'Sectio Caesarea (SC) + MOW (Tubektomi)', ksmSmf: 'Bedah Kebidanan', defaultGolongan: 'Operasi Besar', defaultLuka: 'Operasi Bersih Tercemar', defaultIcd10: 'O82.1', defaultDiagnosis: 'SC Emergensi / Elektif + Kontrasepsi Mantap' },
  { kodeTindakan: 'TND-003', namaTindakan: 'Kistektomi Ovarium / Salpingo-Ooforektomi', ksmSmf: 'Bedah Kebidanan', defaultGolongan: 'Operasi Besar', defaultLuka: 'Operasi Bersih', defaultIcd10: 'D27', defaultDiagnosis: 'Kista Ovarium' },
  { kodeTindakan: 'TND-004', namaTindakan: 'Laparotomi Kehamilan Ektopik Terganggu (KET)', ksmSmf: 'Bedah Kebidanan', defaultGolongan: 'Operasi Besar', defaultLuka: 'Operasi Bersih Tercemar', defaultIcd10: 'O00.1', defaultDiagnosis: 'Kehamilan Ektopik Terganggu' },
  { kodeTindakan: 'TND-005', namaTindakan: 'Histerektomi Abdominal Total / Subtotal', ksmSmf: 'Bedah Kebidanan', defaultGolongan: 'Operasi Khusus', defaultLuka: 'Operasi Bersih Tercemar', defaultIcd10: 'D25.9', defaultDiagnosis: 'Mioma Uteri / Perdarahan Uterus Abnormal' },
  { kodeTindakan: 'TND-006', namaTindakan: 'Kuretase Diagnostik / Evakuasi Abortus Inkomplit', ksmSmf: 'Bedah Kebidanan', defaultGolongan: 'Operasi Sedang', defaultLuka: 'Operasi Bersih Tercemar', defaultIcd10: 'O06.4', defaultDiagnosis: 'Abortus Inkomplit / Blighted Ovum' },
  { kodeTindakan: 'TND-007', namaTindakan: 'Repair Ruptur Perineum Grade III / IV', ksmSmf: 'Bedah Kebidanan', defaultGolongan: 'Operasi Sedang', defaultLuka: 'Operasi Tercemar', defaultIcd10: 'O70.2', defaultDiagnosis: 'Ruptur Perineum Berat Pascapersalinan' },
  { kodeTindakan: 'TND-008', namaTindakan: 'Marsupialisasi Kista Bartholin', ksmSmf: 'Bedah Kebidanan', defaultGolongan: 'Operasi Kecil', defaultLuka: 'Operasi Tercemar', defaultIcd10: 'N75.0', defaultDiagnosis: 'Kista / Abses Kelenjar Bartholin' },
  { kodeTindakan: 'TND-009', namaTindakan: 'Miomektomi Abdominal', ksmSmf: 'Bedah Kebidanan', defaultGolongan: 'Operasi Besar', defaultLuka: 'Operasi Bersih', defaultIcd10: 'D25.1', defaultDiagnosis: 'Mioma Uteri Intramural' },
  { kodeTindakan: 'TND-010', namaTindakan: 'Eksterpasi Polip Serviks / Endometrium', ksmSmf: 'Bedah Kebidanan', defaultGolongan: 'Operasi Kecil', defaultLuka: 'Operasi Bersih Tercemar', defaultIcd10: 'N84.1', defaultDiagnosis: 'Polip Serviks' },
  { kodeTindakan: 'TND-011', namaTindakan: 'Apendektomi Terbuka (Appendicitis Akut)', ksmSmf: 'Bedah Umum', defaultGolongan: 'Operasi Sedang', defaultLuka: 'Operasi Bersih Tercemar', defaultIcd10: 'K35.8', defaultDiagnosis: 'Apendisitis Akut' },
  { kodeTindakan: 'TND-012', namaTindakan: 'Apendektomi Perforata + Laparotomi Pencucian', ksmSmf: 'Bedah Umum', defaultGolongan: 'Operasi Besar', defaultLuka: 'Operasi Kotor', defaultIcd10: 'K35.2', defaultDiagnosis: 'Apendisitis Perforata dengan Peritonitis' },
  { kodeTindakan: 'TND-013', namaTindakan: 'Herniotomi & Herniorafi (Mesh / Lichtenstein)', ksmSmf: 'Bedah Umum', defaultGolongan: 'Operasi Sedang', defaultLuka: 'Operasi Bersih', defaultIcd10: 'K40.9', defaultDiagnosis: 'Hernia Inguinalis Lateralis Reponibilis' },
  { kodeTindakan: 'TND-014', namaTindakan: 'Herniotomi Inkarserata / Strangulata', ksmSmf: 'Bedah Umum', defaultGolongan: 'Operasi Besar', defaultLuka: 'Operasi Tercemar', defaultIcd10: 'K40.3', defaultDiagnosis: 'Hernia Inguinalis Inkarserata' },
  { kodeTindakan: 'TND-015', namaTindakan: 'Hemoroidektomi (Milligan-Morgan)', ksmSmf: 'Bedah Umum', defaultGolongan: 'Operasi Sedang', defaultLuka: 'Operasi Tercemar', defaultIcd10: 'K64.3', defaultDiagnosis: 'Hemoroid Interna Grade III/IV' },
  { kodeTindakan: 'TND-016', namaTindakan: 'Eksisi Lipoma / Soft Tissue Tumor (STT)', ksmSmf: 'Bedah Umum', defaultGolongan: 'Operasi Kecil', defaultLuka: 'Operasi Bersih', defaultIcd10: 'D17.9', defaultDiagnosis: 'Lipoma / Tumor Jaringan Lunak' },
  { kodeTindakan: 'TND-017', namaTindakan: 'Eksisi Fibroadenoma Mammae (FAM)', ksmSmf: 'Bedah Umum', defaultGolongan: 'Operasi Sedang', defaultLuka: 'Operasi Bersih', defaultIcd10: 'D24', defaultDiagnosis: 'Fibroadenoma Mammae' },
  { kodeTindakan: 'TND-018', namaTindakan: 'Insisi dan Drainase Abses (Perianal / Gluteus / Mammae)', ksmSmf: 'Bedah Umum', defaultGolongan: 'Operasi Kecil', defaultLuka: 'Operasi Kotor', defaultIcd10: 'L02.9', defaultDiagnosis: 'Abses Kutis / Subkutis' },
  { kodeTindakan: 'TND-019', namaTindakan: 'Debridement Ulkus Diabetikum / Gangren Pedis', ksmSmf: 'Bedah Umum', defaultGolongan: 'Operasi Sedang', defaultLuka: 'Operasi Kotor', defaultIcd10: 'E11.5', defaultDiagnosis: 'Ulkus Diabetikum Terinfeksi' },
  { kodeTindakan: 'TND-020', namaTindakan: 'Laparotomi Eksplorasi (Ileus / Peritonitis / Trauma)', ksmSmf: 'Bedah Umum', defaultGolongan: 'Operasi Khusus', defaultLuka: 'Operasi Kotor', defaultIcd10: 'K65.0', defaultDiagnosis: 'Peritonitis Generalisata / Ileus Obstruktif' },
  { kodeTindakan: 'TND-021', namaTindakan: 'Fistulektomi / Fistulotomi Perianal', ksmSmf: 'Bedah Umum', defaultGolongan: 'Operasi Sedang', defaultLuka: 'Operasi Tercemar', defaultIcd10: 'K60.3', defaultDiagnosis: 'Fistula Ani' },
  { kodeTindakan: 'TND-022', namaTindakan: 'Eksisi Kista Ateroma / Ganglion', ksmSmf: 'Bedah Umum', defaultGolongan: 'Operasi Kecil', defaultLuka: 'Operasi Bersih', defaultIcd10: 'L72.1', defaultDiagnosis: 'Kista Epidermoid / Ganglion' },
  { kodeTindakan: 'TND-023', namaTindakan: 'Sirkumsisi dengan Penyulit (Fimosis / Parafimosis)', ksmSmf: 'Bedah Umum', defaultGolongan: 'Operasi Kecil', defaultLuka: 'Operasi Bersih', defaultIcd10: 'N47.1', defaultDiagnosis: 'Fimosis / Parafimosis' },
  { kodeTindakan: 'TND-024', namaTindakan: 'Amputasi Digiti / Transmetatarsal (Gangren)', ksmSmf: 'Bedah Umum', defaultGolongan: 'Operasi Sedang', defaultLuka: 'Operasi Kotor', defaultIcd10: 'I96', defaultDiagnosis: 'Gangren Digiti Pedis' },
  { kodeTindakan: 'TND-025', namaTindakan: 'Repair Vulnus Laceratum Luas / Eksplorasi Tendon', ksmSmf: 'Bedah Umum', defaultGolongan: 'Operasi Sedang', defaultLuka: 'Operasi Tercemar', defaultIcd10: 'T14.1', defaultDiagnosis: 'Vulnus Laceratum Ekstremitas' },
];

export const DEFAULT_IBS_REFERENSI: IbsRefItem[] = [
  // KSM / SMF
  { id: 'ref-ksm-01', kategori: 'KSM', kode: 'KSM-01', nilai: 'Bedah Umum', subInfo: 'SMF Bedah Umum' },
  { id: 'ref-ksm-02', kategori: 'KSM', kode: 'KSM-02', nilai: 'Bedah Kebidanan', subInfo: 'SMF Obstetri & Ginekologi (Obgyn)' },
  { id: 'ref-ksm-03', kategori: 'KSM', kode: 'KSM-03', nilai: 'Bedah Ortopedi', subInfo: 'Ekspansi Layanan' },
  { id: 'ref-ksm-04', kategori: 'KSM', kode: 'KSM-04', nilai: 'Bedah THT', subInfo: 'Ekspansi Layanan' },
  { id: 'ref-ksm-05', kategori: 'KSM', kode: 'KSM-05', nilai: 'Bedah Mata', subInfo: 'Ekspansi Layanan' },
  { id: 'ref-ksm-06', kategori: 'KSM', kode: 'KSM-06', nilai: 'Bedah Urologi', subInfo: 'Ekspansi Layanan' },
  { id: 'ref-ksm-07', kategori: 'KSM', kode: 'KSM-07', nilai: 'Bedah Mulut', subInfo: 'Ekspansi Layanan' },

  // Dokter Spesialis RSUD Rengasdengklok
  { id: 'ref-dr-01', kategori: 'DOKTER_OPERATOR', kode: 'DR-01', nilai: 'dr. Ditto Rudifar Pribadi, Sp.B', subInfo: 'Bedah Umum' },
  { id: 'ref-dr-02', kategori: 'DOKTER_OPERATOR', kode: 'DR-02', nilai: 'dr. Yandi Jayaprana, Sp.OG', subInfo: 'Bedah Kebidanan' },
  { id: 'ref-dr-03', kategori: 'DOKTER_OPERATOR', kode: 'DR-03', nilai: 'dr. Jeffri Syahputra, Sp.OG', subInfo: 'Bedah Kebidanan' },
  { id: 'ref-an-01', kategori: 'DOKTER_ANESTESI', kode: 'AN-01', nilai: 'dr. M. Husain, Sp.An', subInfo: 'Anestesiologi' },
  { id: 'ref-pa-01', kategori: 'DOKTER_ANAK', kode: 'PA-01', nilai: 'dr. Nia Kaniasari Definingsih, Sp.A', subInfo: 'Dokter Anak Standby' },
  { id: 'ref-pa-02', kategori: 'DOKTER_ANAK', kode: 'PA-02', nilai: 'dr. Erick Kristianto Adityatama, Sp.A', subInfo: 'Dokter Anak Standby' },

  // 10 SDM IBS Resmi 2025
  { id: 'ref-sdm-01', kategori: 'SDM_IBS', kode: 'SDM-01', nilai: 'Asep Saepudin, S.Kep., Ners', subInfo: 'Ka. Inst | Ners | NIP 197709112005011005' },
  { id: 'ref-sdm-02', kategori: 'SDM_IBS', kode: 'SDM-02', nilai: 'Sudali Dayu, S.Kep., Ners', subInfo: 'PJ Perawat Bedah | Ners' },
  { id: 'ref-sdm-03', kategori: 'SDM_IBS', kode: 'SDM-03', nilai: 'Tia Ariesta Afrilia, S.Kep., Ners', subInfo: 'PJ Perawat Bedah | Ners' },
  { id: 'ref-sdm-04', kategori: 'SDM_IBS', kode: 'SDM-04', nilai: 'Nugi Aprilliana Subandar, A.Md.Kep', subInfo: 'Perawat Bedah | DIII' },
  { id: 'ref-sdm-05', kategori: 'SDM_IBS', kode: 'SDM-05', nilai: 'Siti Aisah Hermawan, A.Md.Kep', subInfo: 'Perawat Bedah | DIII' },
  { id: 'ref-sdm-06', kategori: 'SDM_IBS', kode: 'SDM-06', nilai: 'Cahyudin, A.Md.Kep', subInfo: 'Perawat Bedah | DIII' },
  { id: 'ref-sdm-07', kategori: 'SDM_IBS', kode: 'SDM-07', nilai: 'Gina Aprilia, A.Md.Kep', subInfo: 'Perawat Bedah | DIII' },
  { id: 'ref-sdm-08', kategori: 'SDM_IBS', kode: 'SDM-08', nilai: 'Andini Nur Maslahatunnisa, A.Md.Kep', subInfo: 'Perawat Bedah | DIII' },
  { id: 'ref-sdm-09', kategori: 'SDM_IBS', kode: 'SDM-09', nilai: 'Sistri Wiladinata, S.Kep., Ners', subInfo: 'Perawat Bedah | Ners' },
  { id: 'ref-sdm-10', kategori: 'SDM_IBS', kode: 'SDM-10', nilai: 'Zulia Nurfauziah, S.Tr.Kes', subInfo: 'PJ Penata Anestesi | DIV' },

  // Sifat Operasi
  { id: 'ref-sft-01', kategori: 'SIFAT_OPERASI', kode: 'SFT-01', nilai: 'Elektif', subInfo: 'Terjadwal (Senin-Jumat 08:00-16:00)' },
  { id: 'ref-sft-02', kategori: 'SIFAT_OPERASI', kode: 'SFT-02', nilai: 'Cito (Dalam Jam Kerja)', subInfo: 'Darurat pada jam kerja reguler' },
  { id: 'ref-sft-03', kategori: 'SIFAT_OPERASI', kode: 'SFT-03', nilai: 'Cito (Di Luar Jam Kerja / On-Call)', subInfo: 'Darurat luar jam kerja / piket On-Call' },
  { id: 'ref-sft-04', kategori: 'SIFAT_OPERASI', kode: 'SFT-04', nilai: 'ODCS', subInfo: 'One Day Care Surgery' },

  // Status Infeksi
  { id: 'ref-inf-01', kategori: 'STATUS_INFEKSI', kode: 'INF-01', nilai: 'Non-Infeksius', subInfo: 'Kasus standar non-infeksius' },
  { id: 'ref-inf-02', kategori: 'STATUS_INFEKSI', kode: 'INF-02', nilai: 'Infeksius', subInfo: 'Kasus menular / dekontaminasi khusus' },

  // Klasifikasi Luka
  { id: 'ref-lk-01', kategori: 'KLASIFIKASI_LUKA', kode: 'LK-01', nilai: 'Operasi Bersih', subInfo: 'Clean' },
  { id: 'ref-lk-02', kategori: 'KLASIFIKASI_LUKA', kode: 'LK-02', nilai: 'Operasi Bersih Tercemar', subInfo: 'Clean-Contaminated' },
  { id: 'ref-lk-03', kategori: 'KLASIFIKASI_LUKA', kode: 'LK-03', nilai: 'Operasi Tercemar', subInfo: 'Contaminated' },
  { id: 'ref-lk-04', kategori: 'KLASIFIKASI_LUKA', kode: 'LK-04', nilai: 'Operasi Kotor', subInfo: 'Dirty / Infected' },

  // Golongan Operasi
  { id: 'ref-gol-01', kategori: 'GOLONGAN_OPERASI', kode: 'GOL-01', nilai: 'Operasi Kecil', subInfo: 'Perbup Karawang No. 6/2025' },
  { id: 'ref-gol-02', kategori: 'GOLONGAN_OPERASI', kode: 'GOL-02', nilai: 'Operasi Sedang', subInfo: 'Perbup Karawang No. 6/2025' },
  { id: 'ref-gol-03', kategori: 'GOLONGAN_OPERASI', kode: 'GOL-03', nilai: 'Operasi Besar', subInfo: 'Perbup Karawang No. 6/2025' },
  { id: 'ref-gol-04', kategori: 'GOLONGAN_OPERASI', kode: 'GOL-04', nilai: 'Operasi Khusus', subInfo: 'Perbup Karawang No. 6/2025' },

  // Jenis Anestesi
  { id: 'ref-ans-01', kategori: 'JENIS_ANESTESI', kode: 'ANS-01', nilai: 'Anestesi Umum (General)', subInfo: 'GA / TIVA / Inhalasi' },
  { id: 'ref-ans-02', kategori: 'JENIS_ANESTESI', kode: 'ANS-02', nilai: 'Anestesi Regional', subInfo: 'Spinal / Epidural / Blok' },
  { id: 'ref-ans-03', kategori: 'JENIS_ANESTESI', kode: 'ANS-03', nilai: 'Anestesi Lokal', subInfo: 'Infiltrasi Lokal' },
  { id: 'ref-ans-04', kategori: 'JENIS_ANESTESI', kode: 'ANS-04', nilai: 'Anestesi Konversi', subInfo: 'Regional ke Umum' },

  // Cara Bayar
  { id: 'ref-cb-01', kategori: 'CARA_BAYAR', kode: 'CB-01', nilai: 'BPJS Kesehatan', subInfo: 'Jaminan Kesehatan Nasional / BPJS' },
  { id: 'ref-cb-02', kategori: 'CARA_BAYAR', kode: 'CB-02', nilai: 'UHC', subInfo: 'Universal Health Coverage / Karawang Sehat' },
  { id: 'ref-cb-03', kategori: 'CARA_BAYAR', kode: 'CB-03', nilai: 'Umum', subInfo: 'Biaya Pribadi / Tunai' },
  { id: 'ref-cb-04', kategori: 'CARA_BAYAR', kode: 'CB-04', nilai: 'Asuransi', subInfo: 'Asuransi Kesehatan Swasta' },
  { id: 'ref-cb-05', kategori: 'CARA_BAYAR', kode: 'CB-05', nilai: 'Perusahaan', subInfo: 'Jaminan Perusahaan / Rekanan' },
  { id: 'ref-cb-06', kategori: 'CARA_BAYAR', kode: 'CB-06', nilai: 'Jaminan', subInfo: 'Jaminan Lainnya / Program Pemerintah' },

  // Ruangan Asal (13)
  { id: 'ref-rg-01', kategori: 'RUANGAN_ASAL', kode: 'RG-01', nilai: 'IGD', subInfo: 'Instalasi Gawat Darurat' },
  { id: 'ref-rg-02', kategori: 'RUANGAN_ASAL', kode: 'RG-02', nilai: 'Rawat Jalan', subInfo: 'Poliklinik / Rawat Jalan' },
  { id: 'ref-rg-03', kategori: 'RUANGAN_ASAL', kode: 'RG-03', nilai: 'Ranap Fatmawati', subInfo: 'Ruang Rawat Inap Fatmawati' },
  { id: 'ref-rg-04', kategori: 'RUANGAN_ASAL', kode: 'RG-04', nilai: 'Ranap Sutan Syahrir', subInfo: 'Ruang Rawat Inap Sutan Syahrir' },
  { id: 'ref-rg-05', kategori: 'RUANGAN_ASAL', kode: 'RG-05', nilai: 'Ranap M. Hatta', subInfo: 'Ruang Rawat Inap M. Hatta' },
  { id: 'ref-rg-06', kategori: 'RUANGAN_ASAL', kode: 'RG-06', nilai: 'Ranap Soekarni', subInfo: 'Ruang Rawat Inap Soekarni' },
  { id: 'ref-rg-07', kategori: 'RUANGAN_ASAL', kode: 'RG-07', nilai: 'Ranap Soekarno', subInfo: 'Ruang Rawat Inap Soekarno' },
  { id: 'ref-rg-08', kategori: 'RUANGAN_ASAL', kode: 'RG-08', nilai: 'VK', subInfo: 'Kamar Bersalin / VK' },
  { id: 'ref-rg-09', kategori: 'RUANGAN_ASAL', kode: 'RG-09', nilai: 'ICU', subInfo: 'Intensive Care Unit' },
  { id: 'ref-rg-10', kategori: 'RUANGAN_ASAL', kode: 'RG-10', nilai: 'PICU', subInfo: 'Pediatric Intensive Care Unit' },
  { id: 'ref-rg-11', kategori: 'RUANGAN_ASAL', kode: 'RG-11', nilai: 'NICU', subInfo: 'Neonatal Intensive Care Unit' },
  { id: 'ref-rg-12', kategori: 'RUANGAN_ASAL', kode: 'RG-12', nilai: 'Perina', subInfo: 'Perinatologi' },
  { id: 'ref-rg-13', kategori: 'RUANGAN_ASAL', kode: 'RG-13', nilai: 'Ponek', subInfo: 'PONEK' },

  // Tujuan Pasca-Op (14)
  { id: 'ref-tj-01', kategori: 'TUJUAN_PASCA_OP', kode: 'TJ-01', nilai: 'ODC (One Day Care)', subInfo: 'Pulang Langsung' },
  { id: 'ref-tj-02', kategori: 'TUJUAN_PASCA_OP', kode: 'TJ-02', nilai: 'Ranap Soekarno', subInfo: 'Ruang Rawat Inap Soekarno' },
  { id: 'ref-tj-03', kategori: 'TUJUAN_PASCA_OP', kode: 'TJ-03', nilai: 'Ranap M. Hatta', subInfo: 'Ruang Rawat Inap M. Hatta' },
  { id: 'ref-tj-04', kategori: 'TUJUAN_PASCA_OP', kode: 'TJ-04', nilai: 'Ranap Sutan Syahrir', subInfo: 'Ruang Rawat Inap Sutan Syahrir' },
  { id: 'ref-tj-05', kategori: 'TUJUAN_PASCA_OP', kode: 'TJ-05', nilai: 'Ranap Fatmawati', subInfo: 'Ruang Rawat Inap Fatmawati' },
  { id: 'ref-tj-06', kategori: 'TUJUAN_PASCA_OP', kode: 'TJ-06', nilai: 'Ranap Soekarni', subInfo: 'Ruang Rawat Inap Soekarni' },
  { id: 'ref-tj-07', kategori: 'TUJUAN_PASCA_OP', kode: 'TJ-07', nilai: 'IGD', subInfo: 'Instalasi Gawat Darurat' },
  { id: 'ref-tj-08', kategori: 'TUJUAN_PASCA_OP', kode: 'TJ-08', nilai: 'Perinatologi', subInfo: 'Perinatologi' },
  { id: 'ref-tj-09', kategori: 'TUJUAN_PASCA_OP', kode: 'TJ-09', nilai: 'PICU', subInfo: 'PICU' },
  { id: 'ref-tj-10', kategori: 'TUJUAN_PASCA_OP', kode: 'TJ-10', nilai: 'NICU', subInfo: 'NICU' },
  { id: 'ref-tj-11', kategori: 'TUJUAN_PASCA_OP', kode: 'TJ-11', nilai: 'ICU', subInfo: 'ICU' },
  { id: 'ref-tj-12', kategori: 'TUJUAN_PASCA_OP', kode: 'TJ-12', nilai: 'HCU', subInfo: 'HCU' },
  { id: 'ref-tj-13', kategori: 'TUJUAN_PASCA_OP', kode: 'TJ-13', nilai: 'IBS', subInfo: 'Observasi Lanjutan di IBS' },
  { id: 'ref-tj-14', kategori: 'TUJUAN_PASCA_OP', kode: 'TJ-14', nilai: 'Meninggal', subInfo: 'Pasien Meninggal' },

  // Alasan Tunda / Batal (7)
  { id: 'ref-al-01', kategori: 'ALASAN_TUNDA_BATAL', kode: 'AL-01', nilai: 'Kondisi Klinis Pasien Tidak Stabil / Belum Puasa', subInfo: 'Faktor Pasien' },
  { id: 'ref-al-02', kategori: 'ALASAN_TUNDA_BATAL', kode: 'AL-02', nilai: 'Permintaan / Penolakan Pasien atau Keluarga', subInfo: 'Faktor Pasien' },
  { id: 'ref-al-03', kategori: 'ALASAN_TUNDA_BATAL', kode: 'AL-03', nilai: 'Keterlambatan / Jadwal Dokter Operator', subInfo: 'Faktor Operator' },
  { id: 'ref-al-04', kategori: 'ALASAN_TUNDA_BATAL', kode: 'AL-04', nilai: 'Keterlambatan / Clearance Dokter Anestesi', subInfo: 'Faktor Anestesi' },
  { id: 'ref-al-05', kategori: 'ALASAN_TUNDA_BATAL', kode: 'AL-05', nilai: 'Ketersediaan Darah / Penunjang / Administrasi', subInfo: 'Faktor Penunjang' },
  { id: 'ref-al-06', kategori: 'ALASAN_TUNDA_BATAL', kode: 'AL-06', nilai: 'Ketersediaan Kamar OK / Instrumen / Alkes', subInfo: 'Faktor Sarana' },
  { id: 'ref-al-07', kategori: 'ALASAN_TUNDA_BATAL', kode: 'AL-07', nilai: 'Prioritas Kasus Cito Darurat', subInfo: 'Faktor Operasional' },

  // Target 10 Indikator Mutu Resmi IBS & Lingkungan OK
  { id: 'ref-tg-01', kategori: 'TARGET_MUTU', kode: 'Target_SC_Cito_Menit', nilai: '30', subInfo: 'Menit maksimal (T2-T1)' },
  { id: 'ref-tg-02', kategori: 'TARGET_MUTU', kode: 'Target_SC_Cito_Persen', nilai: '80', subInfo: 'Minimal 80%' },
  { id: 'ref-tg-03', kategori: 'TARGET_MUTU', kode: 'Target_Penundaan_Max_Persen', nilai: '5', subInfo: 'Maksimal 5%' },
  { id: 'ref-tg-04', kategori: 'TARGET_MUTU', kode: 'Target_Tunggu_Elektif_Hari', nilai: '2', subInfo: 'Maksimal 2 hari' },
  { id: 'ref-tg-05', kategori: 'TARGET_MUTU', kode: 'Target_Tunggu_Elektif_Persen', nilai: '100', subInfo: 'Target 100%' },
  { id: 'ref-tg-06', kategori: 'TARGET_MUTU', kode: 'Target_SSC_Persen', nilai: '100', subInfo: 'Target 100%' },
  { id: 'ref-tg-07', kategori: 'TARGET_MUTU', kode: 'Target_Aldrette_Persen', nilai: '100', subInfo: 'Target 100%' },
  { id: 'ref-tg-08', kategori: 'TARGET_MUTU', kode: 'Target_BebasBendaAsing_Persen', nilai: '100', subInfo: 'Target 100%' },
  { id: 'ref-tg-09', kategori: 'TARGET_MUTU', kode: 'Target_KematianMejaOp_Max', nilai: '0', subInfo: 'Target 0%' },
  { id: 'ref-tg-10', kategori: 'TARGET_MUTU', kode: 'Target_TidakSalahSisi_Persen', nilai: '100', subInfo: 'Target 100%' },
  { id: 'ref-tg-11', kategori: 'TARGET_MUTU', kode: 'Target_TidakSalahTindakan_Persen', nilai: '100', subInfo: 'Target 100%' },
  { id: 'ref-tg-12', kategori: 'TARGET_MUTU', kode: 'Target_SiteMarking_Persen', nilai: '100', subInfo: 'Target 100%' },
  { id: 'ref-tg-13', kategori: 'TARGET_MUTU', kode: 'Suhu_OK_Min', nilai: '19', subInfo: 'Derajat Celsius' },
  { id: 'ref-tg-14', kategori: 'TARGET_MUTU', kode: 'Suhu_OK_Max', nilai: '24', subInfo: 'Derajat Celsius' },
  { id: 'ref-tg-15', kategori: 'TARGET_MUTU', kode: 'Lembap_OK_Min', nilai: '40', subInfo: 'Persen RH' },
  { id: 'ref-tg-16', kategori: 'TARGET_MUTU', kode: 'Lembap_OK_Max', nilai: '60', subInfo: 'Persen RH' },
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function shiftDate(ymd: string, deltaDays: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

export function createInitialIbsSeed(): IbsStateBundle {
  const today = getIbsWibToday();
  const [yStr, mStr] = today.split('-');
  const year = Number(yStr) || 2026;
  const curMonth = Number(mStr) || 12;

  const sdmList = DEFAULT_IBS_REFERENSI.filter((r) => r.kategori === 'SDM_IBS');

  const rawOps: IbsOperation[] = [];
  let seq = 1;

  const makeOp = (partial: Partial<IbsOperation> & { tglOperasi: string; tindakanIdx: number }): IbsOperation => {
    const t = DEFAULT_IBS_TINDAKAN[partial.tindakanIdx] || DEFAULT_IBS_TINDAKAN[0];
    const idOperasi = `IBS-${year}-${String(seq).padStart(4, '0')}`;
    seq += 1;
    const isObgyn = t.ksmSmf === 'Bedah Kebidanan';
    const base: IbsOperation = {
      idOperasi,
      timestampInput: `${partial.tglOperasi}T08:00:00+07:00`,
      tglDaftarRencana: partial.tglDaftarRencana || shiftDate(partial.tglOperasi, -1),
      tglOperasi: partial.tglOperasi,
      periodeBulan: 1,
      periodeTriwulan: 1,
      tahun: year,
      shiftPelaksanaan: partial.shiftPelaksanaan || 'Pagi (07:45-15:45)',
      petugasInput: 'Sudali Dayu, S.Kep., Ners',
      noRm: `00${String(142100 + seq * 37).slice(-6)}`,
      namaPasien: partial.namaPasien || (isObgyn ? `Ny. Pasien Sample ${seq}` : `Tn. Pasien Sample ${seq}`),
      nik: `3215${String(100000000000 + seq * 913).slice(-12)}`,
      jenisKelamin: isObgyn ? 'P' : partial.jenisKelamin || 'L',
      tanggalLahir: partial.tanggalLahir || (isObgyn ? '1996-04-12' : '1988-09-20'),
      usiaThn: 0,
      kategoriUsia: '',
      ruanganAsal: partial.ruanganAsal || (isObgyn ? 'VK' : 'Ranap Soekarno'),
      caraBayar: partial.caraBayar || 'BPJS Kesehatan',
      kamarOk: partial.kamarOk || (isObgyn ? 'OK-1' : 'OK-2'),
      ksmSmf: t.ksmSmf,
      sifatOperasi: partial.sifatOperasi || 'Elektif',
      isScEmergensiKat1: Boolean(partial.isScEmergensiKat1),
      statusInfeksi: partial.statusInfeksi || 'Non-Infeksius',
      klasifikasiLuka: t.defaultLuka,
      golonganOperasi: t.defaultGolongan,
      jenisAnestesi: partial.jenisAnestesi || (isObgyn ? 'Anestesi Regional' : 'Anestesi Umum (General)'),
      dokterOperator:
        partial.dokterOperator ||
        (isObgyn
          ? seq % 2 === 0
            ? 'dr. Yandi Jayaprana, Sp.OG'
            : 'dr. Jeffri Syahputra, Sp.OG'
          : 'dr. Ditto Rudifar Pribadi, Sp.B'),
      dokterAnestesi: 'dr. M. Husain, Sp.An',
      dokterAnakStandby: isObgyn
        ? seq % 2 === 0
          ? 'dr. Nia Kaniasari Definingsih, Sp.A'
          : 'dr. Erick Kristianto Adityatama, Sp.A'
        : '-',
      perawatInstrumen: sdmList[(seq + 1) % 9].nilai,
      perawatSirkuler: sdmList[(seq + 3) % 9].nilai,
      penataAnestesi: 'Zulia Nurfauziah, S.Tr.Kes',
      kodeIcd10: t.defaultIcd10,
      diagnosisPreOp: t.defaultDiagnosis,
      diagnosisPostOp: partial.statusPelaksanaan === 'Dibatalkan' ? '' : t.defaultDiagnosis,
      kesesuaianDiagPrePost: 'Sesuai',
      namaTindakanOperasi: t.namaTindakan,
      pemeriksaanPa: partial.pemeriksaanPa ?? false,
      jamJadwalRencana: partial.jamJadwalRencana || '09:00',
      jamKeputusanCitoT1: partial.jamKeputusanCitoT1 || '',
      jamMasukHolding: partial.jamMasukHolding || '08:35',
      jamMasukOk: partial.jamMasukOk || '08:50',
      jamMulaiAnestesi: partial.jamMulaiAnestesi || '08:55',
      jamInsisiMulaiT2: partial.jamInsisiMulaiT2 ?? '09:10',
      jamSelesaiOp: partial.jamSelesaiOp ?? '10:05',
      jamKeluarPacu: partial.jamKeluarPacu ?? '10:50',
      waktuTungguElektifHari: null,
      durasiTanggapScCitoMenit: null,
      keterlambatanMulaiMenit: null,
      durasiOperasiMenit: null,
      durasiPacuMenit: null,
      statusPelaksanaan: partial.statusPelaksanaan || 'Selesai',
      isDitundaLebih1Jam: Boolean(partial.isDitundaLebih1Jam),
      kategoriAlasanTundaBatal: partial.kategoriAlasanTundaBatal || '',
      alasanDetailTundaBatal: partial.alasanDetailTundaBatal || '',
      betulPasienIdentitas: true,
      siteMarkingBetulSayatan: partial.siteMarkingBetulSayatan ?? true,
      checklistSignIn: partial.checklistSignIn ?? true,
      checklistTimeOut: partial.checklistTimeOut ?? true,
      checklistSignOut: partial.checklistSignOut ?? true,
      statusSscLengkap: true,
      jenisSkorPacu: partial.jenisSkorPacu || (isObgyn ? 'Bromage' : 'Aldrette'),
      nilaiSkorPacu: partial.nilaiSkorPacu ?? '9',
      ketepatanPenilaianAldrette: partial.ketepatanPenilaianAldrette ?? true,
      insidenSalahSisi: false,
      insidenSalahTindakan: false,
      insidenTertinggalInstrumen: false,
      insidenTertinggalKassaBendaAsing: false,
      komplikasiAnestesi: '',
      tujuanPascaOp: partial.tujuanPascaOp || (isObgyn ? 'Ranap Fatmawati' : 'Ranap Soekarno'),
      meninggalMejaOp: false,
      catatanKlinis: partial.catatanKlinis || '',
    };
    return enrichIbsOperation(base);
  };

  // Seed historical completed data across earlier months for rich 12-month charts & Anti-Bug TDD demo
  const sampleNamesP = ['Ny. Siti Rahmawati', 'Ny. Dewi Lestari', 'Ny. Kartika Sari', 'Ny. Rina Marlina', 'Ny. Nurul Aini'];
  const sampleNamesL = ['Tn. Agus Setiawan', 'Tn. Budi Santoso', 'Tn. Dedi Kurniawan', 'Tn. Hendra Wijaya', 'Tn. Rahmat Hidayat'];
  const maxHistoricalMonth = Math.max(1, curMonth - 1);

  for (let m = 1; m <= maxHistoricalMonth; m += 1) {
    const mPad = pad2(m);
    rawOps.push(
      makeOp({
        tglOperasi: `${year}-${mPad}-04`,
        tglDaftarRencana: `${year}-${mPad}-03`,
        tindakanIdx: 0,
        namaPasien: sampleNamesP[m % sampleNamesP.length],
        caraBayar: m % 3 === 0 ? 'UHC' : 'BPJS Kesehatan',
        sifatOperasi: 'Elektif',
        kamarOk: 'OK-1',
      }),
      makeOp({
        tglOperasi: `${year}-${mPad}-09`,
        tglDaftarRencana: `${year}-${mPad}-09`,
        tindakanIdx: 10,
        namaPasien: sampleNamesL[m % sampleNamesL.length],
        jenisKelamin: 'L',
        sifatOperasi: 'Cito (Dalam Jam Kerja)',
        shiftPelaksanaan: 'Pagi (07:45-15:45)',
        ruanganAsal: 'IGD',
        kamarOk: 'OK-2',
        jamKeputusanCitoT1: '10:00',
        jamInsisiMulaiT2: '10:25',
        jamSelesaiOp: '11:20',
        jamKeluarPacu: '12:00',
      }),
      makeOp({
        tglOperasi: `${year}-${mPad}-14`,
        tglDaftarRencana: `${year}-${mPad}-13`,
        tindakanIdx: 12,
        namaPasien: sampleNamesL[(m + 2) % sampleNamesL.length],
        jenisKelamin: 'L',
        sifatOperasi: 'Elektif',
        kamarOk: 'OK-2',
        jamJadwalRencana: '09:00',
        jamInsisiMulaiT2: m % 4 === 0 ? '10:20' : '09:05', // occasional delay > 1h
        kategoriAlasanTundaBatal: m % 4 === 0 ? 'Prioritas Kasus Cito Darurat' : '',
        alasanDetailTundaBatal: m % 4 === 0 ? 'Slot OK-2 dialihkan ke kasus apendisitis perforata' : '',
      }),
      makeOp({
        tglOperasi: `${year}-${mPad}-21`,
        tglDaftarRencana: `${year}-${mPad}-21`,
        tindakanIdx: 1,
        namaPasien: sampleNamesP[(m + 1) % sampleNamesP.length],
        sifatOperasi: 'Cito (Di Luar Jam Kerja / On-Call)',
        shiftPelaksanaan: m % 2 === 0 ? 'Sore On-Call' : 'Malam On-Call',
        isScEmergensiKat1: m % 3 !== 0, // intentionally creates 0-denom month demo for TDD!
        ruanganAsal: 'VK',
        kamarOk: 'OK-1',
        jamJadwalRencana: '20:00',
        jamKeputusanCitoT1: '19:40',
        jamMasukHolding: '19:50',
        jamMasukOk: '19:55',
        jamMulaiAnestesi: '19:58',
        jamInsisiMulaiT2: m === 5 ? '20:18' : '20:04',
        jamSelesaiOp: '21:00',
        jamKeluarPacu: '21:45',
      })
    );
  }

  // Current month operational entries including TODAY's Live OK schedule
  const todayOp1 = makeOp({
    tglOperasi: today,
    tglDaftarRencana: shiftDate(today, -1),
    tindakanIdx: 0,
    namaPasien: 'Ny. Ani Suryani',
    kamarOk: 'OK-1',
    sifatOperasi: 'Elektif',
    statusPelaksanaan: 'Berlangsung',
    jamJadwalRencana: '08:30',
    jamMasukHolding: '08:10',
    jamMasukOk: '08:25',
    jamMulaiAnestesi: '08:30',
    jamInsisiMulaiT2: '08:42',
    jamSelesaiOp: '',
    jamKeluarPacu: '',
    checklistSignOut: false,
    nilaiSkorPacu: '',
    catatanKlinis: 'Operasi sedang berlangsung, hemodinamik stabil.',
  });

  const todayOp2 = makeOp({
    tglOperasi: today,
    tglDaftarRencana: today,
    tindakanIdx: 11,
    namaPasien: 'Tn. Wahyu Pratama',
    jenisKelamin: 'L',
    kamarOk: 'OK-2',
    ruanganAsal: 'IGD',
    statusInfeksi: 'Infeksius',
    sifatOperasi: 'Cito (Dalam Jam Kerja)',
    statusPelaksanaan: 'Holding',
    jamJadwalRencana: '10:30',
    jamKeputusanCitoT1: '09:50',
    jamMasukHolding: '10:12',
    jamMasukOk: '',
    jamMulaiAnestesi: '',
    jamInsisiMulaiT2: '',
    jamSelesaiOp: '',
    jamKeluarPacu: '',
    checklistTimeOut: false,
    checklistSignOut: false,
    nilaiSkorPacu: '',
    catatanKlinis: 'Persiapan dekontaminasi khusus pasca-op.',
  });

  const todayOp3 = makeOp({
    tglOperasi: today,
    tglDaftarRencana: shiftDate(today, -2),
    tindakanIdx: 14,
    namaPasien: 'Tn. Hendri Saputra',
    jenisKelamin: 'L',
    kamarOk: 'OK-2',
    sifatOperasi: 'ODCS',
    statusPelaksanaan: 'Terjadwal',
    jamJadwalRencana: '13:00',
    jamMasukHolding: '',
    jamMasukOk: '',
    jamMulaiAnestesi: '',
    jamInsisiMulaiT2: '',
    jamSelesaiOp: '',
    jamKeluarPacu: '',
    checklistSignIn: false,
    checklistTimeOut: false,
    checklistSignOut: false,
    nilaiSkorPacu: '',
    tujuanPascaOp: 'ODC (One Day Care)',
  });

  const todayOp4 = makeOp({
    tglOperasi: today,
    tglDaftarRencana: today,
    tindakanIdx: 0,
    namaPasien: 'Ny. Maya Sari',
    kamarOk: 'OK-1',
    sifatOperasi: 'Cito (Dalam Jam Kerja)',
    isScEmergensiKat1: true,
    ruanganAsal: 'VK',
    statusPelaksanaan: 'Selesai',
    jamJadwalRencana: '07:15',
    jamKeputusanCitoT1: '06:55',
    jamMasukHolding: '07:02',
    jamMasukOk: '07:08',
    jamMulaiAnestesi: '07:12',
    jamInsisiMulaiT2: '07:18',
    jamSelesaiOp: '08:05',
    jamKeluarPacu: '08:50',
    nilaiSkorPacu: '9',
    tujuanPascaOp: 'Ranap Fatmawati',
  });

  const todayOp5 = makeOp({
    tglOperasi: shiftDate(today, -1),
    tglDaftarRencana: shiftDate(today, -2),
    tindakanIdx: 15,
    namaPasien: 'Tn. Firman Hakim',
    jenisKelamin: 'L',
    kamarOk: 'OK-2',
    sifatOperasi: 'Elektif',
    statusPelaksanaan: 'Ditunda',
    isDitundaLebih1Jam: true,
    kategoriAlasanTundaBatal: 'Kondisi Klinis Pasien Tidak Stabil / Belum Puasa',
    alasanDetailTundaBatal: 'Pasien belum memenuhi durasi puasa 6 jam pra-anestesi',
    jamJadwalRencana: '11:00',
    jamMasukHolding: '',
    jamMasukOk: '',
    jamMulaiAnestesi: '',
    jamInsisiMulaiT2: '',
    jamSelesaiOp: '',
    jamKeluarPacu: '',
    checklistSignIn: false,
    checklistTimeOut: false,
    checklistSignOut: false,
    nilaiSkorPacu: '',
  });

  rawOps.unshift(todayOp1, todayOp2, todayOp3, todayOp4, todayOp5);

  const kamarOk = DEFAULT_IBS_KAMAR_OK.map((r) =>
    r.kodeOk === 'OK-1'
      ? { ...r, statusSaatIni: 'SEDANG_OPERASI' as const, idOperasiAktif: todayOp1.idOperasi }
      : { ...r }
  );

  // Seed Shift Sensus matrix for current month up to today
  const shiftSensus: IbsShiftSensus[] = [];
  const todayDay = Math.min(28, Number(today.split('-')[2]) || 10);
  const shifts: IbsShift[] = ['Pagi (07:45-15:45)', 'Sore On-Call', 'Malam On-Call'];
  for (let d = 1; d < todayDay; d += 1) {
    const tgl = `${year}-${pad2(curMonth)}-${pad2(d)}`;
    shifts.forEach((sh, si) => {
      const hasCase = d % 3 === 0 && si === 0;
      shiftSensus.push({
        idSensus: `SNS-${tgl}-${si + 1}`,
        tanggal: tgl,
        periodeBulan: curMonth,
        periodeTriwulan: Math.ceil(curMonth / 3),
        tahun: year,
        shift: sh,
        petugasPj: sdmList[(d + si) % 9].nilai,
        totalOpTerlaksana: hasCase ? 2 : 0,
        opElektif: hasCase ? 1 : 0,
        opCitoJamKerja: hasCase ? 1 : 0,
        opCitoLuarJam: 0,
        opDitunda: 0,
        opDibatalkan: 0,
        statusKonfirmasi: hasCase ? 'Terverifikasi' : 'Valid Nihil',
        catatanOperan: hasCase ? 'Seluruh instrumen & WHO SSC terverifikasi.' : 'Tidak ada tindakan operasi pada shift ini.',
        timestampKonfirmasi: `${tgl}T${si === 0 ? '15:45' : si === 1 ? '21:30' : '07:00'}:00+07:00`,
      });
    });
  }

  // Seed Lingkungan OK & 6 SKP logs
  const lingkunganLogs: IbsLingkunganSkpLog[] = [
    {
      idLog: `ENV-${today}-1`,
      tanggal: today,
      periodeBulan: curMonth,
      periodeTriwulan: Math.ceil(curMonth / 3),
      tahun: year,
      shift: 'Pagi (07:45-15:45)',
      kamarOk: 'OK-1',
      suhuOkC: 21.5,
      kelembapanPersen: 50,
      statusSuhuKelembapan: 'Sesuai Standar',
      cekHepaTekanan: true,
      cekMesinAnestesi: true,
      cekCrashCart: true,
      statusDekontaminasiKultur: 'Sesuai',
      skp1Num: 4, skp1Den: 4,
      skp2Num: 4, skp2Den: 4,
      skp3Num: 2, skp3Den: 2,
      skp4Num: 4, skp4Den: 4,
      skp5Num: 19, skp5Den: 20,
      skp6Num: 4, skp6Den: 4,
      petugasInput: 'Sudali Dayu, S.Kep., Ners',
    },
    {
      idLog: `ENV-${today}-2`,
      tanggal: today,
      periodeBulan: curMonth,
      periodeTriwulan: Math.ceil(curMonth / 3),
      tahun: year,
      shift: 'Pagi (07:45-15:45)',
      kamarOk: 'OK-2',
      suhuOkC: 22.0,
      kelembapanPersen: 52,
      statusSuhuKelembapan: 'Sesuai Standar',
      cekHepaTekanan: true,
      cekMesinAnestesi: true,
      cekCrashCart: true,
      statusDekontaminasiKultur: 'Sesuai',
      skp1Num: 3, skp1Den: 3,
      skp2Num: 3, skp2Den: 3,
      skp3Num: 1, skp3Den: 1,
      skp4Num: 3, skp4Den: 3,
      skp5Num: 14, skp5Den: 15,
      skp6Num: 3, skp6Den: 3,
      petugasInput: 'Tia Ariesta Afrilia, S.Kep., Ners',
    },
  ];

  // Seed 10 official SDM monthly records
  const sdmRecords: IbsSdmRecord[] = sdmList.map((s, idx) => ({
    id: `SDM-${year}-${pad2(curMonth)}-${s.kode}`,
    periodeBulan: curMonth,
    tahun: year,
    nama: s.nilai,
    jabatan: s.subInfo.split('|')[0]?.trim() || 'Perawat Bedah',
    hariKerja: 22 - (idx % 2),
    sakit: idx === 5 ? 1 : 0,
    izin: 0,
    alpa: 0,
    cuti: idx === 2 ? 1 : 0,
    keterlambatan: 0,
    jmlOperasi: 10 + ((idx * 3) % 14),
    dinasCitoLuarJam: idx === 9 ? 5 : (idx % 4) + 1,
    jagaOnCall: 4 + (idx % 3),
  }));

  // Seed Permasalahan / RTL (PDSA)
  const kendalaRtl: IbsKendalaRtl[] = [
    {
      id: 'RTL-001',
      periodeBulan: curMonth,
      tahun: year,
      pembuat: 'Asep Saepudin, S.Kep., Ners',
      masalah: 'Keterlambatan mulai operasi elektif saat slot OK-2 terpakai kasus cito IGD.',
      kategori: 'Operasional',
      upayaRtl: 'Penerapan buffer jadwal 30 menit dan eskalasi prioritas bersama DPJP serta penyiapan aktivasi OK-3.',
      targetWaktu: shiftDate(today, 14),
      statusRtl: 'Proses',
      timestamp: `${today}T09:00:00+07:00`,
    },
    {
      id: 'RTL-002',
      periodeBulan: curMonth,
      tahun: year,
      pembuat: 'Zulia Nurfauziah, S.Tr.Kes',
      masalah: 'Edukasi kepatuhan puasa pra-anestesi pasien elektif dari ruang rawat inap.',
      kategori: 'Faktor Pasien',
      upayaRtl: 'Koordinasi checklist pra-op H-1 dengan perawat penanggung jawab ruangan asal.',
      targetWaktu: shiftDate(today, 7),
      statusRtl: 'Open',
      timestamp: `${today}T10:15:00+07:00`,
    },
  ];

  return {
    operations: rawOps,
    shiftSensus,
    lingkunganLogs,
    sdmRecords,
    kendalaRtl,
    reportLogs: [],
    kamarOk,
    tindakan: DEFAULT_IBS_TINDAKAN.map((t) => ({ ...t })),
    referensi: DEFAULT_IBS_REFERENSI.map((r) => ({ ...r })),
    signatories: {
      kaInstalasiNama: 'Asep Saepudin, S.Kep., Ners',
      kaInstalasiNip: '197709112005011005',
      kaInstalasiJabatan: 'Kepala Instalasi Bedah Sentral',
      mengetahuiNama: 'dr. H. Kepala Bidang Pelayanan Medik',
      mengetahuiNip: '197901012008011001',
      mengetahuiJabatan: 'Kepala Bidang Pelayanan Medik',
      koordinatorNama: 'Sudali Dayu, S.Kep., Ners',
      koordinatorNip: '-',
      koordinatorJabatan: 'Koordinator / PJ Perawat Bedah IBS',
      narasiPdsa:
        'Evaluasi bulan berjalan menunjukkan kepatuhan WHO Surgical Safety Checklist dan Site Marking tetap tinggi. Fokus perbaikan selanjutnya adalah menekan penundaan elektif > 1 jam melalui sinkronisasi jadwal H-1 bersama ruang rawat inap serta kesiapan ekspansi OK-3.',
      rekomendasiEksekutif:
        'Pertahankan respon cepat SC Emergensi Kategori 1 <= 30 menit, lanjutkan audit kepatuhan Hand Hygiene 5 momen di kamar operasi, dan tinjau kesiapan sarana OK-3 untuk mengantisipasi lonjakan beban Cito.',
    },
    updatedAt: new Date().toISOString(),
  };
}
