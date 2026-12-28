import type {
  IgdBed,
  IgdDisposition,
  IgdFlowStage,
  IgdPatient,
  IgdStaff,
  IgdStaffCategory,
  IgdTargetWard,
  IgdTriageLevel,
  IgdZoneCode,
  UserProfile,
} from './types';

export interface IgdZoneMeta {
  key: IgdZoneCode;
  shortLabel: string;
  title: string;
  zoneLabel: string;
}

export const IGD_ZONES: IgdZoneMeta[] = [
  { key: 'RESUSITASI', shortLabel: 'Resusitasi', title: 'Zona Merah — Resusitasi Kritis', zoneLabel: 'Zona Merah (Resusitasi)' },
  { key: 'PONEK', shortLabel: 'Zona PONEK', title: 'Zona PONEK — Maternal & Neonatal', zoneLabel: 'Zona PONEK (Maternal & Neonatal)' },
  { key: 'KUNING_BEDAH', shortLabel: 'Kuning Bedah', title: 'Zona Kuning — Bedah & Trauma', zoneLabel: 'Zona Kuning Bedah' },
  { key: 'KUNING_MEDIK', shortLabel: 'Kuning Medik', title: 'Zona Kuning — Observasi Medik', zoneLabel: 'Zona Kuning Non-Bedah' },
  { key: 'HIJAU', shortLabel: 'Zona Hijau', title: 'Zona Hijau — Tindakan Non-Urgent', zoneLabel: 'Zona Hijau (Non-Urgent)' },
  { key: 'ISOLASI', shortLabel: 'Zona Isolasi', title: 'Zona Isolasi Tekanan Negatif', zoneLabel: 'Zona Isolasi Tekanan Negatif' },
];

export const IGD_ZONE_MAP: Record<IgdZoneCode, IgdZoneMeta> = IGD_ZONES.reduce(
  (acc, z) => {
    acc[z.key] = z;
    return acc;
  },
  {} as Record<IgdZoneCode, IgdZoneMeta>
);

export const IGD_TRIAGE_LEVELS: IgdTriageLevel[] = ['MERAH', 'KUNING', 'HIJAU', 'HITAM'];

export const IGD_ARRIVAL_MODES = [
  'Datang Sendiri',
  'Rujukan Puskesmas/RS',
  'Ambulans/SPGDT',
];

export const IGD_STAFF_CATEGORIES: Array<{ key: IgdStaffCategory; label: string }> = [
  { key: 'DOKTER_IGD', label: 'Dokter Umum IGD' },
  { key: 'PERAWAT_IGD', label: 'Perawat IGD' },
  { key: 'BIDAN_PONEK', label: 'Bidan PONEK' },
];

export const IGD_FLOW_STAGES: Array<{
  key: IgdFlowStage;
  step: number;
  label: string;
  nextAction: string | null;
  nextStage: IgdFlowStage | null;
}> = [
  { key: 'ARRIVED', step: 1, label: 'Kedatangan', nextAction: 'Selesaikan Triase', nextStage: 'TRIAGED' },
  { key: 'TRIAGED', step: 2, label: 'Triase Selesai', nextAction: 'Mulai Asesmen Dokter', nextStage: 'DOCTOR_ASSESSMENT' },
  { key: 'DOCTOR_ASSESSMENT', step: 3, label: 'Asesmen Dokter', nextAction: 'Order Penunjang / Konsul', nextStage: 'DIAGNOSTIC_AND_CONSULT' },
  { key: 'DIAGNOSTIC_AND_CONSULT', step: 4, label: 'Penunjang & Konsul DPJP', nextAction: 'Tetapkan Disposisi', nextStage: 'DECISION_MADE' },
  { key: 'DECISION_MADE', step: 5, label: 'Keputusan Disposisi', nextAction: 'Mulai Boarding Inap', nextStage: 'BOARDING_ADMISSION' },
  { key: 'BOARDING_ADMISSION', step: 6, label: 'Boarding Tunggu Ruangan', nextAction: 'Transfer / Keluar IGD', nextStage: 'COMPLETED' },
  { key: 'COMPLETED', step: 6, label: 'Selesai / Keluar IGD', nextAction: null, nextStage: null },
];

export const IGD_BOTTLENECK_OPTIONS = [
  '',
  'Menunggu Bed Rawat Inap Penuh',
  'Menunggu Jawaban Konsul DPJP',
  'Menunggu Hasil Lab/Radiologi',
  'Observasi Klinis Lanjutan',
  'Menunggu Konfirmasi Rujukan SISRUTE',
];

export const IGD_TARGET_WARDS: Array<{ key: IgdTargetWard; label: string }> = [
  { key: '', label: '— Pilih Ruang Tujuan —' },
  { key: 'BANGSAL_UMUM', label: 'Bangsal Rawat Inap Umum' },
  { key: 'ICU', label: 'ICU / ICCU (Intensive Care)' },
  { key: 'HCU', label: 'HCU (High Care Unit)' },
  { key: 'NICU_PICU', label: 'NICU / PICU (Perinatologi)' },
  { key: 'KAMAR_OPERASI', label: 'Kamar Operasi (OK Cito)' },
  { key: 'ISOLASI_INAP', label: 'Ruang Isolasi Rawat Inap' },
];

export const DEFAULT_IGD_BEDS: IgdBed[] = [
  { bedNumber: 'RES-01', zone: 'RESUSITASI', zoneLabel: 'Zona Merah (Resusitasi)', capacityType: 'Resusitasi Kritis' },
  { bedNumber: 'RES-02', zone: 'RESUSITASI', zoneLabel: 'Zona Merah (Resusitasi)', capacityType: 'Resusitasi Kritis' },
  { bedNumber: 'RES-03', zone: 'RESUSITASI', zoneLabel: 'Zona Merah (Resusitasi)', capacityType: 'Resusitasi Kritis' },
  { bedNumber: 'KB-01', zone: 'KUNING_BEDAH', zoneLabel: 'Zona Kuning Bedah', capacityType: 'Trauma & Bedah' },
  { bedNumber: 'KB-02', zone: 'KUNING_BEDAH', zoneLabel: 'Zona Kuning Bedah', capacityType: 'Trauma & Bedah' },
  { bedNumber: 'KB-03', zone: 'KUNING_BEDAH', zoneLabel: 'Zona Kuning Bedah', capacityType: 'Trauma & Bedah' },
  { bedNumber: 'KB-04', zone: 'KUNING_BEDAH', zoneLabel: 'Zona Kuning Bedah', capacityType: 'Trauma & Bedah' },
  { bedNumber: 'KM-01', zone: 'KUNING_MEDIK', zoneLabel: 'Zona Kuning Non-Bedah', capacityType: 'Observasi Medik' },
  { bedNumber: 'KM-02', zone: 'KUNING_MEDIK', zoneLabel: 'Zona Kuning Non-Bedah', capacityType: 'Observasi Medik' },
  { bedNumber: 'KM-03', zone: 'KUNING_MEDIK', zoneLabel: 'Zona Kuning Non-Bedah', capacityType: 'Observasi Medik' },
  { bedNumber: 'KM-04', zone: 'KUNING_MEDIK', zoneLabel: 'Zona Kuning Non-Bedah', capacityType: 'Observasi Medik' },
  { bedNumber: 'KM-05', zone: 'KUNING_MEDIK', zoneLabel: 'Zona Kuning Non-Bedah', capacityType: 'Observasi Medik' },
  { bedNumber: 'HJ-01', zone: 'HIJAU', zoneLabel: 'Zona Hijau (Non-Urgent)', capacityType: 'Tindakan Ringan' },
  { bedNumber: 'HJ-02', zone: 'HIJAU', zoneLabel: 'Zona Hijau (Non-Urgent)', capacityType: 'Tindakan Ringan' },
  { bedNumber: 'HJ-03', zone: 'HIJAU', zoneLabel: 'Zona Hijau (Non-Urgent)', capacityType: 'Tindakan Ringan' },
  { bedNumber: 'HJ-04', zone: 'HIJAU', zoneLabel: 'Zona Hijau (Non-Urgent)', capacityType: 'Tindakan Ringan' },
  { bedNumber: 'PNK-01', zone: 'PONEK', zoneLabel: 'Zona PONEK (Maternal & Neonatal)', capacityType: 'Kebidanan Darurat' },
  { bedNumber: 'PNK-02', zone: 'PONEK', zoneLabel: 'Zona PONEK (Maternal & Neonatal)', capacityType: 'Kebidanan Darurat' },
  { bedNumber: 'PNK-03', zone: 'PONEK', zoneLabel: 'Zona PONEK (Maternal & Neonatal)', capacityType: 'Neonatal / Inkubator' },
  { bedNumber: 'PNK-04', zone: 'PONEK', zoneLabel: 'Zona PONEK (Maternal & Neonatal)', capacityType: 'Observasi Maternal / Isolasi' },
  { bedNumber: 'ISO-01', zone: 'ISOLASI', zoneLabel: 'Zona Isolasi Tekanan Negatif', capacityType: 'Isolasi Airborne' },
  { bedNumber: 'ISO-02', zone: 'ISOLASI', zoneLabel: 'Zona Isolasi Tekanan Negatif', capacityType: 'Isolasi Infeksius' },
];

export function createDefaultIgdStaff(nowIso = new Date().toISOString()): IgdStaff[] {
  return [
    { staffId: 'MED-008', nipSip: '19910415 201801 1 011', fullName: 'dr. Aditya Pratama', category: 'DOKTER_IGD', specialtyOrUnit: 'Dokter Umum Jaga IGD', phone: '0813-9902-2001', schedule: 'Shift Pagi / Siang', status: 'AKTIF', updatedAt: nowIso },
    { staffId: 'MED-009', nipSip: '19920722 201901 2 014', fullName: 'dr. Melati Kusuma', category: 'DOKTER_IGD', specialtyOrUnit: 'Dokter Umum Jaga IGD & PONEK', phone: '0813-9902-2002', schedule: 'Shift Siang / Malam', status: 'AKTIF', updatedAt: nowIso },
    { staffId: 'MED-010', nipSip: '19931205 202001 1 018', fullName: 'dr. Fajar Nugraha', category: 'DOKTER_IGD', specialtyOrUnit: 'Dokter Umum Jaga IGD', phone: '0813-9902-2003', schedule: 'Shift Malam / Pagi', status: 'AKTIF', updatedAt: nowIso },
    { staffId: 'MED-011', nipSip: '19880112 201201 1 009', fullName: 'Ns. Hendra Wijaya, S.Kep', category: 'PERAWAT_IGD', specialtyOrUnit: 'Koordinator Keperawatan IGD', phone: '0815-7703-3001', schedule: 'Shift Pagi & Supervisi', status: 'AKTIF', updatedAt: nowIso },
    { staffId: 'MED-012', nipSip: '19940318 201903 2 012', fullName: 'Ns. Ratna Sari, S.Kep', category: 'PERAWAT_IGD', specialtyOrUnit: 'Perawat Pelaksana Zona Resusitasi & Medik', phone: '0815-7703-3002', schedule: 'Shift Pagi / Siang', status: 'AKTIF', updatedAt: nowIso },
    { staffId: 'MED-013', nipSip: '19930829 201803 1 015', fullName: 'Ns. Bambang Wijaya, S.Kep', category: 'PERAWAT_IGD', specialtyOrUnit: 'Perawat Pelaksana Zona Bedah & Isolasi', phone: '0815-7703-3003', schedule: 'Shift Siang / Malam', status: 'AKTIF', updatedAt: nowIso },
    { staffId: 'MED-014', nipSip: '19960507 202103 2 020', fullName: 'Ns. Siska Amelia, S.Kep', category: 'PERAWAT_IGD', specialtyOrUnit: 'Perawat Pelaksana Triase & Zona Hijau', phone: '0815-7703-3004', schedule: 'Shift Pagi / Malam', status: 'AKTIF', updatedAt: nowIso },
    { staffId: 'MED-015', nipSip: '19941011 201903 2 016', fullName: 'Bd. Dewi Lestari, S.Tr.Keb', category: 'BIDAN_PONEK', specialtyOrUnit: 'Bidan Koordinator PONEK & Maternal', phone: '0816-6604-4001', schedule: 'Shift Pagi / Siang', status: 'AKTIF', updatedAt: nowIso },
    { staffId: 'MED-016', nipSip: '19961224 202103 2 022', fullName: 'Bd. Nisa Fitriani, A.Md.Keb', category: 'BIDAN_PONEK', specialtyOrUnit: 'Bidan Pelaksana PONEK & Neonatal', phone: '0816-6604-4002', schedule: 'Shift Siang / Malam', status: 'AKTIF', updatedAt: nowIso },
  ];
}

export function createInitialIgdPatients(baseTimeMs = Date.now()): IgdPatient[] {
  const min = 60 * 1000;
  const hr = 60 * min;
  const ts = (offsetMs: number) => new Date(baseTimeMs - offsetMs).toISOString();

  return [
    {
      id: 'IGD-1001',
      mrNumber: 'RM-260891',
      name: 'Tn. H. Karmana Wijaya',
      age: 62,
      gender: 'L',
      arrivalMode: 'Ambulans/SPGDT',
      chiefComplaint: 'Nyeri dada kiri menjalar ke rahang & keringat dingin sejak 2 jam SMRS',
      kodeIcd10: 'I21.0',
      workingDiagnosis: 'STEMI Anterior Killip II + Krisis Hipertensi',
      triage: 'MERAH',
      zone: 'RESUSITASI',
      bedNumber: 'RES-01',
      doctorInCharge: 'dr. Aditya Pratama',
      nurseInCharge: 'Ns. Ratna Sari, S.Kep',
      flowStage: 'BOARDING_ADMISSION',
      timestamps: {
        arrivalAt: ts(6 * hr + 35 * min),
        triageAt: ts(6 * hr + 34 * min),
        doctorSeenAt: ts(6 * hr + 32 * min),
        diagnosticOrderAt: ts(6 * hr + 15 * min),
        diagnosticResultAt: ts(5 * hr + 20 * min),
        consultRequestedAt: ts(5 * hr + 10 * min),
        consultAnsweredAt: ts(4 * hr + 25 * min),
        decisionAt: ts(4 * hr + 15 * min),
        departureAt: '',
      },
      supportServices: {
        lab: { status: 'COMPLETED', note: 'Troponin I meningkat (4.8 ng/mL)', updatedAt: ts(320 * min) },
        radiology: { status: 'COMPLETED', note: 'Ro Thorax: Kardiomegali + Kongesti Paru', updatedAt: ts(310 * min) },
        pharmacy: { status: 'COMPLETED', note: 'Loading DAPT, Heparin & Nitrat IV', updatedAt: ts(290 * min) },
        specialistConsult: { status: 'COMPLETED', specialistName: 'dr. Ryan Tresna Putra, Sp.PD', note: 'Acc Rawat ICU / ICCU segera', updatedAt: ts(265 * min) },
      },
      disposition: 'RAWAT_INAP',
      targetWard: 'ICU',
      bottleneckReason: 'Menunggu Bed Rawat Inap Penuh',
      notes: 'Pasien tertahan boarding > 6 jam karena bed ICU masih proses dekontaminasi.',
      updatedAt: ts(15 * min),
    },
    {
      id: 'IGD-1002',
      mrNumber: 'RM-260892',
      name: 'Ny. Siti Nurlaela',
      age: 29,
      gender: 'P',
      arrivalMode: 'Rujukan Puskesmas/RS',
      chiefComplaint: 'Hamil 38 minggu, kejang 1x di rumah, tekanan darah 190/120 mmHg',
      kodeIcd10: 'O15.0',
      workingDiagnosis: 'G2P1A0 Hamil 38 Minggu + Eklamsia + Gawat Janin',
      triage: 'MERAH',
      zone: 'PONEK',
      bedNumber: 'PNK-01',
      doctorInCharge: 'dr. Melati Kusuma',
      nurseInCharge: 'Bd. Dewi Lestari, S.Tr.Keb',
      flowStage: 'BOARDING_ADMISSION',
      timestamps: {
        arrivalAt: ts(4 * hr + 40 * min),
        triageAt: ts(4 * hr + 39 * min),
        doctorSeenAt: ts(4 * hr + 37 * min),
        diagnosticOrderAt: ts(4 * hr + 20 * min),
        diagnosticResultAt: ts(3 * hr + 40 * min),
        consultRequestedAt: ts(3 * hr + 35 * min),
        consultAnsweredAt: ts(2 * hr + 50 * min),
        decisionAt: ts(2 * hr + 40 * min),
        departureAt: '',
      },
      supportServices: {
        lab: { status: 'COMPLETED', note: 'Proteinuria +3, Trombosit 98.000', updatedAt: ts(220 * min) },
        radiology: { status: 'NONE', note: '-', updatedAt: '' },
        pharmacy: { status: 'COMPLETED', note: 'Regimen MgSO4 & Nifedipin', updatedAt: ts(210 * min) },
        specialistConsult: { status: 'COMPLETED', specialistName: 'dr. Yandi Jayaprana, Sp.OG', note: 'Cito SC di Kamar Operasi', updatedAt: ts(170 * min) },
      },
      disposition: 'RAWAT_INAP',
      targetWard: 'KAMAR_OPERASI',
      bottleneckReason: 'Observasi Klinis Lanjutan',
      notes: 'Stabilisasi tekanan darah pra-induksi anestesi dan persiapan OK Cito.',
      updatedAt: ts(10 * min),
    },
    {
      id: 'IGD-1003',
      mrNumber: 'RM-260893',
      name: 'Tn. Dedi Supriyadi',
      age: 34,
      gender: 'L',
      arrivalMode: 'Ambulans/SPGDT',
      chiefComplaint: 'Luka robek paha kanan & deformitas tungkai pasca KLL di Jalur Pantura',
      kodeIcd10: 'S82.2',
      workingDiagnosis: 'Open Fracture Tibia Fibula Dextra Grade IIIA + CKR',
      triage: 'KUNING',
      zone: 'KUNING_BEDAH',
      bedNumber: 'KB-01',
      doctorInCharge: 'dr. Aditya Pratama',
      nurseInCharge: 'Ns. Bambang Wijaya, S.Kep',
      flowStage: 'DIAGNOSTIC_AND_CONSULT',
      timestamps: {
        arrivalAt: ts(3 * hr + 15 * min),
        triageAt: ts(3 * hr + 13 * min),
        doctorSeenAt: ts(3 * hr + 9 * min),
        diagnosticOrderAt: ts(2 * hr + 50 * min),
        diagnosticResultAt: ts(1 * hr + 45 * min),
        consultRequestedAt: ts(1 * hr + 40 * min),
        consultAnsweredAt: '',
        decisionAt: '',
        departureAt: '',
      },
      supportServices: {
        lab: { status: 'COMPLETED', note: 'Hb 10.8 g/dL, Gol Darah O+', updatedAt: ts(110 * min) },
        radiology: { status: 'COMPLETED', note: 'Ro Cruris Dextra & CT Kepala selesai', updatedAt: ts(105 * min) },
        pharmacy: { status: 'COMPLETED', note: 'Ketorolac IV, Ceftriaxone 2g, ATS/Tetagam', updatedAt: ts(120 * min) },
        specialistConsult: { status: 'IN_PROGRESS', specialistName: 'dr. Ditto Ruldifar Pribadi, Sp.B', note: 'Menunggu jawaban konsul jadwal debridement', updatedAt: ts(100 * min) },
      },
      disposition: 'PENDING',
      targetWard: 'KAMAR_OPERASI',
      bottleneckReason: 'Menunggu Jawaban Konsul DPJP',
      notes: 'Bidai spalk sudah terpasang, perdarahan aktif terkontrol.',
      updatedAt: ts(20 * min),
    },
    {
      id: 'IGD-1004',
      mrNumber: 'RM-260894',
      name: 'Ny. Hj. Mimin Mintarsih',
      age: 57,
      gender: 'P',
      arrivalMode: 'Datang Sendiri',
      chiefComplaint: 'Lemas seluruh tubuh, mual muntah, riwayat DM tidak terkontrol',
      kodeIcd10: 'E11.1',
      workingDiagnosis: 'Ketoasidosis Diabetikum (KAD) + Dehidrasi Sedang-Berat',
      triage: 'KUNING',
      zone: 'KUNING_MEDIK',
      bedNumber: 'KM-01',
      doctorInCharge: 'dr. Melati Kusuma',
      nurseInCharge: 'Ns. Ratna Sari, S.Kep',
      flowStage: 'BOARDING_ADMISSION',
      timestamps: {
        arrivalAt: ts(5 * hr + 10 * min),
        triageAt: ts(5 * hr + 8 * min),
        doctorSeenAt: ts(5 * hr + 4 * min),
        diagnosticOrderAt: ts(4 * hr + 45 * min),
        diagnosticResultAt: ts(3 * hr + 30 * min),
        consultRequestedAt: ts(3 * hr + 20 * min),
        consultAnsweredAt: ts(2 * hr + 30 * min),
        decisionAt: ts(2 * hr + 20 * min),
        departureAt: '',
      },
      supportServices: {
        lab: { status: 'COMPLETED', note: 'GDS 486 mg/dL, Keton darah (+), AGD Asidosis', updatedAt: ts(210 * min) },
        radiology: { status: 'COMPLETED', note: 'Ro Thorax dalam batas normal', updatedAt: ts(200 * min) },
        pharmacy: { status: 'COMPLETED', note: 'Rehidrasi NaCl 0.9% + Drip Insulin', updatedAt: ts(195 * min) },
        specialistConsult: { status: 'COMPLETED', specialistName: 'dr. Rury Maharani Adna, Sp.PD', note: 'Rawat HCU untuk koreksi elektrolit & drip insulin', updatedAt: ts(150 * min) },
      },
      disposition: 'RAWAT_INAP',
      targetWard: 'HCU',
      bottleneckReason: 'Menunggu Bed Rawat Inap Penuh',
      notes: 'Menunggu pasien HCU pindah ke Bangsal Penyakit Dalam.',
      updatedAt: ts(12 * min),
    },
    {
      id: 'IGD-1005',
      mrNumber: 'RM-260895',
      name: 'An. Rizky Ramadhan',
      age: 9,
      gender: 'L',
      arrivalMode: 'Datang Sendiri',
      chiefComplaint: 'Demam tinggi 4 hari, mimisan 1x pagi tadi, nyeri ulu hati',
      kodeIcd10: 'A91',
      workingDiagnosis: 'DHF Grade II (Demam Berdarah Dengue dengan Warning Signs)',
      triage: 'KUNING',
      zone: 'KUNING_MEDIK',
      bedNumber: 'KM-02',
      doctorInCharge: 'dr. Aditya Pratama',
      nurseInCharge: 'Ns. Siska Amelia, S.Kep',
      flowStage: 'DIAGNOSTIC_AND_CONSULT',
      timestamps: {
        arrivalAt: ts(1 * hr + 50 * min),
        triageAt: ts(1 * hr + 48 * min),
        doctorSeenAt: ts(1 * hr + 44 * min),
        diagnosticOrderAt: ts(1 * hr + 30 * min),
        diagnosticResultAt: '',
        consultRequestedAt: '',
        consultAnsweredAt: '',
        decisionAt: '',
        departureAt: '',
      },
      supportServices: {
        lab: { status: 'IN_PROGRESS', note: 'Darah Rutin Serial & NS1/IgG IgM Dengue', updatedAt: ts(90 * min) },
        radiology: { status: 'NONE', note: '-', updatedAt: '' },
        pharmacy: { status: 'COMPLETED', note: 'Infus RL 5 ml/kgBB/jam & Paracetamol IV', updatedAt: ts(85 * min) },
        specialistConsult: { status: 'NONE', specialistName: 'dr. Erick Kristianto Adityatama, Sp.A', note: 'Menunggu hasil trombosit & hematokrit terbaru', updatedAt: '' },
      },
      disposition: 'PENDING',
      targetWard: 'BANGSAL_UMUM',
      bottleneckReason: 'Menunggu Hasil Lab/Radiologi',
      notes: 'Observasi tanda syok dan perdarahan mukosa.',
      updatedAt: ts(8 * min),
    },
    {
      id: 'IGD-1006',
      mrNumber: 'RM-260896',
      name: 'Tn. Asep Saepudin',
      age: 48,
      gender: 'L',
      arrivalMode: 'Rujukan Puskesmas/RS',
      chiefComplaint: 'Batuk darah segar ±100 cc, sesak napas, riwayat TB tidak tuntas',
      kodeIcd10: 'A15.0',
      workingDiagnosis: 'Hemoptisis Ec Susp. TB Paru Relaps + Pneumonia',
      triage: 'KUNING',
      zone: 'ISOLASI',
      bedNumber: 'ISO-01',
      doctorInCharge: 'dr. Melati Kusuma',
      nurseInCharge: 'Ns. Bambang Wijaya, S.Kep',
      flowStage: 'DECISION_MADE',
      timestamps: {
        arrivalAt: ts(3 * hr + 40 * min),
        triageAt: ts(3 * hr + 38 * min),
        doctorSeenAt: ts(3 * hr + 35 * min),
        diagnosticOrderAt: ts(3 * hr + 15 * min),
        diagnosticResultAt: ts(2 * hr + 10 * min),
        consultRequestedAt: ts(2 * hr),
        consultAnsweredAt: ts(1 * hr + 15 * min),
        decisionAt: ts(1 * hr + 5 * min),
        departureAt: '',
      },
      supportServices: {
        lab: { status: 'COMPLETED', note: 'Hb 11.2, Leukosit 14.500, TCM diproses', updatedAt: ts(130 * min) },
        radiology: { status: 'COMPLETED', note: 'Ro Thorax: Kavitas & Infiltrat Apex Bilateral', updatedAt: ts(125 * min) },
        pharmacy: { status: 'COMPLETED', note: 'Asam Traneksamat IV & O2 Nasal Kanul', updatedAt: ts(140 * min) },
        specialistConsult: { status: 'COMPLETED', specialistName: 'dr. Ryan Tresna Putra, Sp.PD', note: 'Acc Rawat Ruang Isolasi Tekanan Negatif', updatedAt: ts(75 * min) },
      },
      disposition: 'RAWAT_INAP',
      targetWard: 'ISOLASI_INAP',
      bottleneckReason: 'Menunggu Bed Rawat Inap Penuh',
      notes: 'Menunggu konfirmasi kesiapan kamar Isolasi Rawat Inap.',
      updatedAt: ts(18 * min),
    },
  ];
}

/* ---- Access Helpers ---- */

export function canAccessIgdModule(user: UserProfile): boolean {
  return (
    user.unitCode === 'ALL' ||
    ['IGD', 'VK', 'RI', 'ICU', 'IBS'].includes(user.unitCode)
  );
}

export function canWriteIgd(user: UserProfile): boolean {
  return (
    user.role === 'SUPER_ADMIN' ||
    user.role === 'MANAJEMEN' ||
    user.unitCode === 'ALL' ||
    user.unitCode === 'IGD' ||
    user.unitCode === 'VK'
  );
}

export function canDeleteIgdPatient(user: UserProfile): boolean {
  return (
    user.role === 'SUPER_ADMIN' ||
    user.role === 'MANAJEMEN' ||
    (user.role === 'KEPALA_UNIT' && (user.unitCode === 'IGD' || user.unitCode === 'VK' || user.unitCode === 'ALL'))
  );
}

export function canManageIgdMasters(user: UserProfile): boolean {
  return (
    user.role === 'SUPER_ADMIN' ||
    user.role === 'MANAJEMEN' ||
    (user.role === 'KEPALA_UNIT' && (user.unitCode === 'IGD' || user.unitCode === 'VK' || user.unitCode === 'ALL'))
  );
}

export function getIgdDefaultZoneFilter(user: UserProfile): IgdZoneCode | 'ALL' {
  if (user.unitCode === 'VK' || user.username.toLowerCase().includes('ponek')) {
    return 'PONEK';
  }
  return 'ALL';
}

/* ---- Timing & Formatting Helpers ---- */

export function getIgdLosMs(patient: Pick<IgdPatient, 'flowStage' | 'timestamps'>, nowMs = Date.now()): number {
  const start = patient.timestamps?.arrivalAt ? new Date(patient.timestamps.arrivalAt).getTime() : nowMs;
  const end =
    patient.flowStage === 'COMPLETED' && patient.timestamps?.departureAt
      ? new Date(patient.timestamps.departureAt).getTime()
      : nowMs;
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  return Math.max(0, end - start);
}

export function getIgdBoardingMs(patient: Pick<IgdPatient, 'flowStage' | 'timestamps'>, nowMs = Date.now()): number {
  if (!patient.timestamps?.decisionAt) return 0;
  const start = new Date(patient.timestamps.decisionAt).getTime();
  const end =
    patient.flowStage === 'COMPLETED' && patient.timestamps?.departureAt
      ? new Date(patient.timestamps.departureAt).getTime()
      : nowMs;
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  return Math.max(0, end - start);
}

export function getIgdDiffMinutes(isoStart?: string, isoEnd?: string): number | null {
  if (!isoStart || !isoEnd) return null;
  const s = new Date(isoStart).getTime();
  const e = new Date(isoEnd).getTime();
  if (Number.isNaN(s) || Number.isNaN(e)) return null;
  return Math.max(0, (e - s) / 60000);
}

export function formatIgdDurationHMS(ms: number): string {
  const totalSec = Math.floor(Math.max(0, ms) / 1000);
  const hh = Math.floor(totalSec / 3600);
  const mm = Math.floor((totalSec % 3600) / 60);
  const ss = totalSec % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function formatIgdDurationHM(ms: number): string {
  const totalMin = Math.floor(Math.max(0, ms) / 60000);
  const hh = Math.floor(totalMin / 60);
  const mm = totalMin % 60;
  return hh > 0 ? `${hh}j ${mm}m` : `${mm}m`;
}

export function formatIgdTimeWIB(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  });
}

export function maskIgdPatientName(fullName: string, mask: boolean): string {
  if (!mask || !fullName) return fullName;
  return String(fullName)
    .split(/\s+/)
    .map((part, idx) => {
      if (!part || part.endsWith('.') || part.length <= 2) return part;
      return idx === 0 ? `${part.slice(0, 2)}***` : `${part.charAt(0)}***`;
    })
    .join(' ');
}

export function formatIgdDispositionLabel(disp: IgdDisposition): string {
  const map: Record<IgdDisposition, string> = {
    PENDING: 'Observasi',
    RAWAT_INAP: 'Rawat Inap',
    PULANG: 'Pulang',
    RUJUK: 'Rujuk SISRUTE',
    MENINGGAL: 'Meninggal',
  };
  return map[disp] || disp;
}

export function formatIgdWardLabel(ward: IgdTargetWard | string): string {
  const found = IGD_TARGET_WARDS.find((w) => w.key === ward);
  return found && found.key ? found.label : ward || '-';
}

export function formatIgdStaffCategoryLabel(cat: IgdStaffCategory): string {
  const found = IGD_STAFF_CATEGORIES.find((c) => c.key === cat);
  return found ? found.label : cat;
}

export function toLocalYmd(dateObj: Date): string {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isIgdDateInRange(iso: string | undefined, startYmd: string, endYmd: string): boolean {
  if (!startYmd && !endYmd) return true;
  if (!iso) return false;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const ymd = toLocalYmd(d);
  if (startYmd && ymd < startYmd) return false;
  if (endYmd && ymd > endYmd) return false;
  return true;
}

export function computeIgdSummaryKpis(patients: IgdPatient[], totalBeds: number, nowMs = Date.now()) {
  const active = patients.filter((p) => p.flowStage !== 'COMPLETED');
  const redCount = active.filter((p) => p.triage === 'MERAH').length;
  const yellowCount = active.filter((p) => p.triage === 'KUNING').length;
  const greenCount = active.filter((p) => p.triage === 'HIJAU').length;
  const losOver6h = active.filter((p) => getIgdLosMs(p, nowMs) > 6 * 3600 * 1000).length;
  const los4to6h = active.filter((p) => {
    const ms = getIgdLosMs(p, nowMs);
    return ms >= 4 * 3600 * 1000 && ms <= 6 * 3600 * 1000;
  }).length;
  const boarding = active.filter(
    (p) => p.flowStage === 'BOARDING_ADMISSION' || (p.disposition === 'RAWAT_INAP' && Boolean(p.timestamps?.decisionAt))
  );
  const avgBoardingMs = boarding.length
    ? boarding.reduce((acc, p) => acc + getIgdBoardingMs(p, nowMs), 0) / boarding.length
    : 0;
  const docDiffs = patients
    .map((p) => getIgdDiffMinutes(p.timestamps?.arrivalAt, p.timestamps?.doctorSeenAt))
    .filter((v): v is number => v !== null);
  const avgDoctorResponseMin = docDiffs.length ? docDiffs.reduce((a, b) => a + b, 0) / docDiffs.length : 0;
  const safeBeds = Math.max(1, totalBeds);
  const borPercent = Math.round((active.length / safeBeds) * 100);

  return {
    activeCount: active.length,
    totalBeds,
    freeBeds: Math.max(0, totalBeds - active.length),
    borPercent,
    redCount,
    yellowCount,
    greenCount,
    greenAndPonekCount: active.filter((p) => p.triage === 'HIJAU' || p.zone === 'PONEK').length,
    losOver6h,
    los4to6h,
    boardingCount: boarding.length,
    avgBoardingMs,
    avgDoctorResponseMin,
  };
}

export function computeIgdAnalytics(patients: IgdPatient[], nowMs = Date.now()) {
  const triageDiffs = patients
    .map((p) => getIgdDiffMinutes(p.timestamps?.arrivalAt, p.timestamps?.triageAt))
    .filter((v): v is number => v !== null);
  const avgDoorToTriage = triageDiffs.length ? triageDiffs.reduce((a, b) => a + b, 0) / triageDiffs.length : 0;

  const docDiffs = patients
    .map((p) => getIgdDiffMinutes(p.timestamps?.arrivalAt, p.timestamps?.doctorSeenAt))
    .filter((v): v is number => v !== null);
  const avgDoorToDoctor = docDiffs.length ? docDiffs.reduce((a, b) => a + b, 0) / docDiffs.length : 0;

  const compliantCount = patients.filter((p) => getIgdLosMs(p, nowMs) <= 6 * 3600 * 1000).length;
  const complianceRate = patients.length ? Math.round((compliantCount / patients.length) * 100) : 0;

  const boardingPatients = patients.filter((p) => Boolean(p.timestamps?.decisionAt) && p.disposition === 'RAWAT_INAP');
  const avgBoardingMin = boardingPatients.length
    ? Math.round(boardingPatients.reduce((acc, p) => acc + getIgdBoardingMs(p, nowMs) / 60000, 0) / boardingPatients.length)
    : 0;

  const bottleneckCounts: Record<string, number> = {};
  for (const b of IGD_BOTTLENECK_OPTIONS) {
    if (b) bottleneckCounts[b] = 0;
  }
  for (const p of patients) {
    if (p.bottleneckReason) {
      bottleneckCounts[p.bottleneckReason] = (bottleneckCounts[p.bottleneckReason] || 0) + 1;
    }
  }

  const wardStats = IGD_TARGET_WARDS.filter((w) => w.key).map((w) => {
    const matches = boardingPatients.filter((p) => p.targetWard === w.key);
    const totalMin = matches.reduce((acc, p) => acc + getIgdBoardingMs(p, nowMs) / 60000, 0);
    return {
      key: w.key,
      label: w.label,
      count: matches.length,
      avgMin: matches.length ? Math.round(totalMin / matches.length) : 0,
    };
  });

  return {
    avgDoorToTriage,
    avgDoorToDoctor,
    compliantCount,
    complianceRate,
    avgBoardingMin,
    bottleneckRows: Object.entries(bottleneckCounts).map(([reason, count]) => ({ reason, count })),
    wardStats,
  };
}

export function buildIgdPublicTvPayload(
  patients: IgdPatient[],
  totalBeds: number,
  nowMs = Date.now()
): {
  serverTime: string;
  totalBeds: number;
  summary: {
    activeCount: number;
    redCount: number;
    yellowCount: number;
    greenAndPonekCount: number;
    boardingCount: number;
    freeBeds: number;
  };
  patients: Array<
    Pick<
      IgdPatient,
      | 'id'
      | 'mrNumber'
      | 'name'
      | 'age'
      | 'gender'
      | 'triage'
      | 'zone'
      | 'bedNumber'
      | 'doctorInCharge'
      | 'nurseInCharge'
      | 'flowStage'
      | 'timestamps'
      | 'supportServices'
      | 'disposition'
      | 'targetWard'
      | 'bottleneckReason'
    >
  >;
} {
  const active = patients
    .filter((p) => p.flowStage !== 'COMPLETED')
    .slice()
    .sort((a, b) => {
      const triageRank: Record<IgdTriageLevel, number> = { MERAH: 1, KUNING: 2, HIJAU: 3, HITAM: 4 };
      const r = (triageRank[a.triage] || 9) - (triageRank[b.triage] || 9);
      if (r !== 0) return r;
      return getIgdLosMs(b, nowMs) - getIgdLosMs(a, nowMs);
    });
  const kpis = computeIgdSummaryKpis(patients, totalBeds, nowMs);
  return {
    serverTime: new Date(nowMs).toISOString(),
    totalBeds: kpis.totalBeds,
    summary: {
      activeCount: kpis.activeCount,
      redCount: kpis.redCount,
      yellowCount: kpis.yellowCount,
      greenAndPonekCount: kpis.greenAndPonekCount,
      boardingCount: kpis.boardingCount,
      freeBeds: kpis.freeBeds,
    },
    patients: active.map((p) => ({
      id: p.id,
      mrNumber: p.mrNumber,
      name: p.name,
      age: p.age,
      gender: p.gender,
      triage: p.triage,
      zone: p.zone,
      bedNumber: p.bedNumber,
      doctorInCharge: p.doctorInCharge,
      nurseInCharge: p.nurseInCharge,
      flowStage: p.flowStage,
      timestamps: p.timestamps,
      supportServices: p.supportServices,
      disposition: p.disposition,
      targetWard: p.targetWard,
      bottleneckReason: p.bottleneckReason,
    })),
  };
}

