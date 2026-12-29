import {
  type IbsKamarOk,
  type IbsRefItem,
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

export function createInitialIbsSeed(): IbsStateBundle {
  return {
    operations: [],
    lingkunganLogs: [],
    sdmRecords: [],
    kendalaRtl: [],
    reportLogs: [],
    kamarOk: DEFAULT_IBS_KAMAR_OK.map((r) => ({ ...r, statusSaatIni: 'READY', idOperasiAktif: '' })),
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
      narasiPdsa: '',
      rekomendasiEksekutif: '',
    },
    updatedAt: new Date().toISOString(),
  };
}
