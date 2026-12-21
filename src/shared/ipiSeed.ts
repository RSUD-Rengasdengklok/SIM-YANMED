import type {
  IpiBed,
  IpiEpisode,
  IpiLogRecord,
  IpiRefItem,
  IpiShiftCensus,
  IpiSkpLog,
  IpiUnitCode,
  ShiftCode,
} from './types';
import {
  calcIpiDaysBetween,
  calcIpiKategoriBbl,
  calcIpiKebutuhanPerawat,
  calcIpiUsia,
  IPI_DEFAULT_BEDS,
  IPI_DEFAULT_REFERENCES,
  IPI_UNIT_LABELS,
  parseIpiApgarScores,
  toIpiQuarter,
} from './ipi';
import { getTodayWibIso } from './ranap';

export interface IpiStateBundle {
  beds: IpiBed[];
  episodes: IpiEpisode[];
  census: IpiShiftCensus[];
  skpLogs: IpiSkpLog[];
  logs: IpiLogRecord[];
  references: IpiRefItem[];
}

export function createInitialIpiSeed(): IpiStateBundle {
  const beds: IpiBed[] = IPI_DEFAULT_BEDS.map((b) => ({ ...b }));
  const references: IpiRefItem[] = IPI_DEFAULT_REFERENCES.map((r) => ({ ...r }));
  const todayIso = getTodayWibIso();
  const baseDate = new Date(`${todayIso}T00:00:00`);
  const yearNow = baseDate.getFullYear();

  const shiftIso = (daysAgo: number): string => {
    const dt = new Date(baseDate.getTime() - daysAgo * 86400000);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  };

  let seq = 1;
  const nextEpId = (tgl: string) => `IPI-${tgl.slice(0, 4)}-${String(seq++).padStart(5, '0')}`;

  const episodes: IpiEpisode[] = [];

  // 10 Active OCCUPIED Patients (3 Ventilator, 2 Inkubator, 1 CPAP) + 1 CLEANING bed
  const activeSpecs: Array<{
    bedId: string;
    noRm: string;
    nama: string;
    jk: 'L' | 'P';
    dob: string;
    jaminan: string;
    asal: string;
    daysAgo: number;
    jam: string;
    dpjp: string;
    icd: string;
    diag: string;
    alat: string;
    inc: boolean;
    prio?: string;
    apache?: string;
    berat?: number;
    gestasi?: string;
    apgar?: string;
    asfiksia?: string;
    imd?: string;
    pmk?: string;
    asi?: string;
    risikoJatuh?: string;
    statusInfeksius?: string;
    surveilansPpi?: string;
    jenisInsiden?: string;
    sasaranKeselamatan?: string;
  }> = [
    {
      bedId: 'BED-ICU-01', noRm: '00-28-41-01', nama: 'Tn. Ahmad Subarjo', jk: 'L', dob: '1964-05-12',
      jaminan: 'BPJS Kesehatan', asal: 'IGD', daysAgo: 3, jam: '08:20', dpjp: 'dr. Muhammad Husain, Sp.An',
      icd: 'J96.0', diag: 'Gagal Napas Akut (Acute Respiratory Failure)', alat: 'Ventilator Mekanik',
      inc: false, prio: 'Prioritas 1', apache: 'APACHE II: 22',
      risikoJatuh: 'Tinggi', statusInfeksius: 'Non Infeksius', surveilansPpi: 'Tidak Ada',
    },
    {
      bedId: 'BED-ICU-02', noRm: '00-28-41-19', nama: 'Ny. Siti Fatimah', jk: 'P', dob: '1971-11-03',
      jaminan: 'BPJS Kesehatan', asal: 'IBS / Kamar Operasi', daysAgo: 2, jam: '14:40', dpjp: 'dr. Fuad Nashrullhaq Mulyana, Sp.An-TI',
      icd: 'R57.2', diag: 'Syok Septik (Septic Shock)', alat: 'Ventilator Mekanik',
      inc: false, prio: 'Prioritas 1', apache: 'SOFA: 9',
      risikoJatuh: 'Tinggi', statusInfeksius: 'Infeksius', surveilansPpi: 'Tidak Ada',
    },
    {
      bedId: 'BED-ICU-03', noRm: '00-28-42-05', nama: 'Tn. Dedi Kurniawan', jk: 'L', dob: '1958-08-19',
      jaminan: 'UHC / Karawang Sehat', asal: 'IGD', daysAgo: 2, jam: '19:15', dpjp: 'dr. Ryan Tresna Putra, Sp.PD',
      icd: 'I50.0', diag: 'Gagal Jantung Kongestif (CHF)', alat: 'HFNC',
      inc: false, prio: 'Prioritas 2', apache: 'APACHE II: 15',
      risikoJatuh: 'Tinggi', statusInfeksius: 'Non Infeksius', surveilansPpi: 'Tidak Ada',
    },
    {
      bedId: 'BED-ICU-04', noRm: '00-28-42-44', nama: 'Ny. Rina Wati', jk: 'P', dob: '1993-02-27',
      jaminan: 'BPJS Kesehatan', asal: 'PONEK / VK', daysAgo: 1, jam: '22:10', dpjp: 'dr. Yandi Jayaprana, Sp.OG',
      icd: 'O15.0', diag: 'Eklampsia / Preeklampsia Berat Pasca SC', alat: 'O2 Kanul/NRM',
      inc: false, prio: 'Prioritas 2', apache: 'SOFA: 5',
      risikoJatuh: 'Sedang', statusInfeksius: 'Non Infeksius', surveilansPpi: 'Tidak Ada',
    },
    {
      bedId: 'BED-ISO-ICU-01', noRm: '00-28-43-02', nama: 'Tn. Slamet Riyadi', jk: 'L', dob: '1969-09-14',
      jaminan: 'BPJS Kesehatan', asal: 'Rawat Inap (Step-Up)', daysAgo: 4, jam: '10:05', dpjp: 'dr. Muhammad Husain, Sp.An',
      icd: 'J18.0', diag: 'Bronkopneumonia Berat', alat: 'HFNC',
      inc: false, prio: 'Prioritas 1', apache: 'APACHE II: 19',
      risikoJatuh: 'Tinggi', statusInfeksius: 'Infeksius', surveilansPpi: 'Hospital Acquired Pneumonia',
    },
    {
      bedId: 'BED-PICU-01', noRm: '00-28-43-18', nama: 'An. Rafa Pratama', jk: 'L', dob: `${yearNow - 6}-04-10`,
      jaminan: 'BPJS Kesehatan', asal: 'IGD', daysAgo: 2, jam: '11:30', dpjp: 'dr. Erick Kristianto Adityatama, Sp.A',
      icd: 'A91', diag: 'Dengue Shock Syndrome (DSS) / DHF Berat', alat: 'O2 Kanul/NRM', inc: false,
      risikoJatuh: 'Tinggi', statusInfeksius: 'Non Infeksius', surveilansPpi: 'Tidak Ada',
    },
    {
      bedId: 'BED-NICU-01', noRm: '00-28-44-01', nama: 'By. Ny. Wulandari', jk: 'L', dob: shiftIso(3),
      jaminan: 'BPJS Kesehatan', asal: 'PONEK / VK', daysAgo: 3, jam: '03:45', dpjp: 'dr. Erick Kristianto Adityatama, Sp.A',
      icd: 'P22.0', diag: 'Respiratory Distress Syndrome (RDS / HMD)', alat: 'Ventilator Mekanik',
      inc: true, berat: 1420, gestasi: '31', apgar: '4/7', asfiksia: 'Ya',
      risikoJatuh: 'Tinggi', statusInfeksius: 'Non Infeksius', surveilansPpi: 'Tidak Ada',
    },
    {
      bedId: 'BED-NICU-02', noRm: '00-28-44-09', nama: 'By. Ny. Lilis Suryani', jk: 'P', dob: shiftIso(2),
      jaminan: 'UHC / Karawang Sehat', asal: 'PONEK / VK', daysAgo: 2, jam: '16:20', dpjp: 'dr. Erick Kristianto Adityatama, Sp.A',
      icd: 'P07.1', diag: 'Berat Badan Lahir Rendah (BBLR 1500-2500g)', alat: 'CPAP',
      inc: true, berat: 1720, gestasi: '34', apgar: '6/8', asfiksia: 'Ya',
      risikoJatuh: 'Tinggi', statusInfeksius: 'Non Infeksius', surveilansPpi: 'Tidak Ada',
    },
    {
      bedId: 'BED-PERINA-01', noRm: '00-28-44-22', nama: 'By. Ny. Dewi Kartika', jk: 'P', dob: shiftIso(2),
      jaminan: 'BPJS Kesehatan', asal: 'PONEK / VK', daysAgo: 2, jam: '09:10', dpjp: 'dr. Erick Kristianto Adityatama, Sp.A',
      icd: 'P59.9', diag: 'Ikterus Neonatorum / Hiperbilirubinemia', alat: 'Tanpa Alat',
      inc: false, berat: 2850, gestasi: '38', apgar: '8/9', imd: 'Ya', pmk: 'Eksklusi', asi: 'Ya',
      risikoJatuh: 'Sedang', statusInfeksius: 'Non Infeksius', surveilansPpi: 'Tidak Ada',
    },
    {
      bedId: 'BED-PERINA-02', noRm: '00-28-44-35', nama: 'By. Ny. Nurhayati', jk: 'L', dob: shiftIso(1),
      jaminan: 'Umum', asal: 'NICU (Step-Down)', daysAgo: 1, jam: '15:00', dpjp: 'dr. Erick Kristianto Adityatama, Sp.A',
      icd: 'P07.1', diag: 'Berat Badan Lahir Rendah (BBLR 1500-2500g)', alat: 'O2 Kanul/NRM',
      inc: false, berat: 2150, gestasi: '35', apgar: '7/9', imd: 'Ya', pmk: 'Ya', asi: 'Ya',
      risikoJatuh: 'Sedang', statusInfeksius: 'Non Infeksius', surveilansPpi: 'Tidak Ada',
    },
  ];

  activeSpecs.forEach((s) => {
    const bed = beds.find((b) => b.idBed === s.bedId);
    if (!bed) return;
    const tglMasuk = shiftIso(s.daysAgo);
    const idEpisode = nextEpId(tglMasuk);
    const usia = calcIpiUsia(s.dob, bed.kodeUnit, tglMasuk);
    const isNeo = bed.kodeUnit === 'NICU' || bed.kodeUnit === 'PERINA';
    const pakaiVent = s.alat === 'Ventilator Mekanik';
    const apgarParsed = isNeo ? parseIpiApgarScores(s.apgar || '8/9') : { m1: null, m5: null };
    const isAsf = isNeo && (s.asfiksia === 'Ya' || (apgarParsed.m1 !== null && apgarParsed.m1 < 7));
    const isBblr = isNeo && s.berat !== undefined && s.berat < 2500;
    const risikoJatuh = s.risikoJatuh || (bed.kodeUnit === 'ICU' || bed.kodeUnit === 'PICU' ? 'Tinggi' : 'Sedang');

    const ep: IpiEpisode = {
      idEpisode,
      timestampInput: `${tglMasuk}T${s.jam}:00+07:00`,
      periodeBulan: tglMasuk.slice(5, 7),
      periodeTriwulan: toIpiQuarter(tglMasuk.slice(5, 7)),
      tahun: Number(tglMasuk.slice(0, 4)),
      sifMasuk: Number(s.jam.slice(0, 2)) >= 7 && Number(s.jam.slice(0, 2)) < 14 ? 'SIF 1' : Number(s.jam.slice(0, 2)) < 21 ? 'SIF 2' : 'SIF 3',
      petugasInput: 'Ns. Hendra Wijaya, S.Kep',
      kodeUnit: bed.kodeUnit,
      namaUnit: bed.namaUnit,
      idBed: bed.idBed,
      noBed: bed.noBed,
      tipeBed: bed.tipeBed,
      statusRawat: 'DIRAWAT',
      noRm: s.noRm,
      namaPasien: s.nama,
      nik: '',
      jenisKelamin: s.jk,
      tanggalLahir: s.dob,
      usiaTeks: usia.usiaTeks,
      kategoriUsia: usia.kategoriUsia,
      jenisJaminan: s.jaminan,
      asalMasuk: s.asal,
      tglMasuk,
      jamMasuk: s.jam,
      dpjpUtama: s.dpjp,
      dpjpKonsulen: '',
      kodeIcd10: s.icd,
      diagnosisMasuk: s.diag,
      diagnosisKeluar: '',
      alatBantuNapas: s.alat,
      tglMulaiVentilator: pakaiVent ? tglMasuk : '',
      tglLepasVentilator: '',
      totalHariVentilator: pakaiVent ? calcIpiDaysBetween(tglMasuk, todayIso) : 0,
      pakaiInkubator: s.inc,
      pakaiMonitor: true,
      kriteriaPrioritasIcu: bed.kodeUnit === 'ICU' ? s.prio || 'Prioritas 1' : 'N/A',
      skorApacheSofa: bed.kodeUnit === 'ICU' ? s.apache || '' : 'N/A',
      isReadmissionIcu72j: false,
      jamSejakKeluarSebelumnya: null,
      kejadianJatuhCacat: false,
      kondisiPindahRanap: 'N/A',
      isReadmissionPicu48j: false,
      alasanMasukKembali: '',
      dpjpSebelumnya: '',
      beratLahirGram: isNeo ? s.berat || null : null,
      kategoriBbl: isNeo && s.berat ? calcIpiKategoriBbl(s.berat) : 'N/A',
      keteranganBbl: isNeo && s.berat ? calcIpiKategoriBbl(s.berat) : 'N/A',
      statusPenangananBblr: isBblr ? 'Berhasil' : 'N/A',
      kriteriaInklusiBblr: isBblr ? 'Inklusi' : 'N/A',
      usiaGestasiMinggu: isNeo ? s.gestasi || '37' : 'N/A',
      apgarMenit1: apgarParsed.m1,
      kriteriaAsfiksiaApgar: isNeo ? (isAsf ? 'Iya' : 'Tidak') : 'N/A',
      terpasangAlatNapasAsf: isAsf ? (s.alat !== 'Tanpa Alat' ? 'Iya' : 'Tidak') : 'N/A',
      apgarMenit5: apgarParsed.m5,
      kriteriaInklusiAsfiksia: isAsf ? 'Inklusi' : 'N/A',
      apgar15: isNeo ? s.apgar || '8/9' : 'N/A',
      tempatLahir: isNeo ? 'Dalam RSUD' : 'N/A',
      eksklusiKongenitalFatal: false,
      kasusAsfiksia: isNeo ? (isAsf ? 'Ya' : 'Tidak') : 'N/A',
      outcomeAsfiksia: 'N/A',
      pelaksanaanImd1Jam: bed.kodeUnit === 'PERINA' ? s.imd || 'Ya' : 'N/A',
      pelaksanaanPmk: bed.kodeUnit === 'PERINA' ? s.pmk || 'Eksklusi' : 'N/A',
      edukasiAsiEksklusif: bed.kodeUnit === 'PERINA' ? s.asi || 'Ya' : 'N/A',
      risikoJatuh,
      upayaCegahJatuh: risikoJatuh === 'Tinggi' ? 'Patuh' : 'N/A',
      identifikasiPasien: 'Patuh',
      jenisInsiden: s.jenisInsiden || 'Tidak Cedera',
      sasaranKeselamatan: s.sasaranKeselamatan || 'Tidak Ada',
      statusInfeksius: s.statusInfeksius || 'Non Infeksius',
      surveilansPpi: s.surveilansPpi || 'Tidak Ada',
      tglKeluar: '',
      jamKeluar: '',
      caraKeluar: '',
      unitTujuanPindah: '',
      kategoriMeninggal: '',
      lamaDirawatLos: 0,
      kejadianVapHais: s.surveilansPpi === 'Ventilator Acquired Pneumonia',
      catatanKlinis: 'Observasi hemodinamik & saturasi ketat.',
    };

    episodes.push(ep);
    bed.statusBed = 'OCCUPIED';
    bed.activeEpisodeId = idEpisode;
  });

  const cleaningBed = beds.find((b) => b.idBed === 'BED-ICU-05');
  if (cleaningBed) {
    cleaningBed.statusBed = 'CLEANING';
    cleaningBed.catatanBed = 'Dekontaminasi pasca transfer ke Ranap';
  }

  // Historical completed episodes
  const histTemplates: Array<{
    unit: IpiUnitCode;
    bedId: string;
    noBed: string;
    nama: string;
    jk: 'L' | 'P';
    dob: string;
    dpjp: string;
    icd: string;
    diag: string;
    alat: string;
    caraKeluar: string;
    los: number;
    daysAgoKeluar: number;
    jaminan: string;
    asal: string;
    readmIcu?: boolean;
    readmPicu?: boolean;
    jamSelisih?: number;
    alasanMasukKembali?: string;
    dpjpSebelumnya?: string;
    kondisiPicu?: string;
    berat?: number;
    asfiksia?: string;
    outAsfiksia?: string;
    imd?: string;
    pmk?: string;
    asi?: string;
    apgar?: string;
    risikoJatuh?: string;
    jenisInsiden?: string;
    sasaranKeselamatan?: string;
    statusInfeksius?: string;
    surveilansPpi?: string;
  }> = [
    { unit: 'ICU', bedId: 'BED-ICU-05', noBed: 'ICU-05', nama: 'Tn. Haryanto', jk: 'L', dob: '1962-03-11', dpjp: 'dr. Muhammad Husain, Sp.An', icd: 'I21.9', diag: 'Infark Miokard Akut (STEMI/NSTEMI)', alat: 'O2 Kanul/NRM', caraKeluar: 'Pindah Ruang Rawat Inap', los: 4, daysAgoKeluar: 1, jaminan: 'BPJS Kesehatan', asal: 'IGD', risikoJatuh: 'Tinggi' },
    { unit: 'ICU', bedId: 'BED-ICU-06', noBed: 'ICU-06', nama: 'Ny. Warsini', jk: 'P', dob: '1955-07-22', dpjp: 'dr. Fitriani Tri Rahayu, Sp.N', icd: 'I61.9', diag: 'Stroke Hemoragik (Intracerebral Hemorrhage)', alat: 'Ventilator Mekanik', caraKeluar: 'Meninggal >= 48 Jam', los: 5, daysAgoKeluar: 4, jaminan: 'BPJS Kesehatan', asal: 'IGD', risikoJatuh: 'Tinggi' },
    { unit: 'ICU', bedId: 'BED-ICU-07', noBed: 'ICU-07', nama: 'Tn. Mulyadi', jk: 'L', dob: '1970-12-01', dpjp: 'dr. Ditto Ruldifar Pribadi, Sp.B', icd: 'K65.0', diag: 'Peritonitis Generalisata Pasca Laparotomi', alat: 'Ventilator Mekanik', caraKeluar: 'Pindah Ruang Rawat Inap', los: 4, daysAgoKeluar: 6, jaminan: 'UHC / Karawang Sehat', asal: 'IBS / Kamar Operasi', risikoJatuh: 'Tinggi', surveilansPpi: 'Infeksi Daerah Operasi', statusInfeksius: 'Infeksius' },
    { unit: 'ICU', bedId: 'BED-ICU-01', noBed: 'ICU-01', nama: 'Tn. Endang Supriatna', jk: 'L', dob: '1967-04-18', dpjp: 'dr. Ryan Tresna Putra, Sp.PD', icd: 'E10.1', diag: 'Ketoasidosis Diabetikum (KAD)', alat: 'HFNC', caraKeluar: 'Pindah Ruang Rawat Inap', los: 3, daysAgoKeluar: 9, jaminan: 'BPJS Kesehatan', asal: 'IGD', risikoJatuh: 'Sedang', jenisInsiden: 'Kondisi Potensial Cedera', sasaranKeselamatan: 'Keamanan Obat' },
    { unit: 'ICU', bedId: 'BED-ICU-02', noBed: 'ICU-02', nama: 'Tn. Endang Supriatna', jk: 'L', dob: '1967-04-18', dpjp: 'dr. Muhammad Husain, Sp.An', icd: 'E10.1', diag: 'Ketoasidosis Diabetikum (KAD)', alat: 'Ventilator Mekanik', caraKeluar: 'Pindah Ruang Rawat Inap', los: 3, daysAgoKeluar: 5, jaminan: 'BPJS Kesehatan', asal: 'Rawat Inap (Step-Up)', readmIcu: true, jamSelisih: 28.5, alasanMasukKembali: 'Asidosis metabolik berulang & gagal napas pasca pindah rawat inap', dpjpSebelumnya: 'dr. Ryan Tresna Putra, Sp.PD', risikoJatuh: 'Tinggi' },
    { unit: 'ICU', bedId: 'BED-ICU-03', noBed: 'ICU-03', nama: 'Ny. Sumarni', jk: 'P', dob: '1959-01-09', dpjp: 'dr. Rury Maharani Adna, Sp.PD', icd: 'N17.9', diag: 'Acute Kidney Injury (AKI) Berat', alat: 'O2 Kanul/NRM', caraKeluar: 'Pindah Ruang Rawat Inap', los: 4, daysAgoKeluar: 13, jaminan: 'BPJS Kesehatan', asal: 'Rawat Inap (Step-Up)', risikoJatuh: 'Tinggi', surveilansPpi: 'Phlebitis' },
    { unit: 'ICU', bedId: 'BED-ICU-04', noBed: 'ICU-04', nama: 'Tn. Jajang Nurjaman', jk: 'L', dob: '1980-06-25', dpjp: 'dr. Ditto Ruldifar Pribadi, Sp.B', icd: 'S06.9', diag: 'Cedera Kepala Berat (TBI)', alat: 'Ventilator Mekanik', caraKeluar: 'Dirujuk RS Lain', los: 2, daysAgoKeluar: 16, jaminan: 'Jasa Raharja', asal: 'IGD', risikoJatuh: 'Tinggi' },
    { unit: 'ICU', bedId: 'BED-ISO-ICU-02', noBed: 'ISO-ICU-02', nama: 'Tn. Asep Saepudin', jk: 'L', dob: '1965-10-30', dpjp: 'dr. Fuad Nashrullhaq Mulyana, Sp.An-TI', icd: 'R57.2', diag: 'Syok Septik (Septic Shock)', alat: 'Ventilator Mekanik', caraKeluar: 'Meninggal < 48 Jam', los: 1, daysAgoKeluar: 20, jaminan: 'BPJS Kesehatan', asal: 'IGD', risikoJatuh: 'Tinggi', statusInfeksius: 'Infeksius' },
    { unit: 'PICU', bedId: 'BED-PICU-02', noBed: 'PICU-02', nama: 'An. Keyla Putri', jk: 'P', dob: `${yearNow - 4}-08-14`, dpjp: 'dr. Erick Kristianto Adityatama, Sp.A', icd: 'J18.0', diag: 'Bronkopneumonia Berat', alat: 'HFNC', caraKeluar: 'Pindah Ruang Rawat Inap', los: 4, daysAgoKeluar: 3, jaminan: 'BPJS Kesehatan', asal: 'IGD', kondisiPicu: 'Stabil', risikoJatuh: 'Tinggi', statusInfeksius: 'Infeksius' },
    { unit: 'PICU', bedId: 'BED-PICU-01', noBed: 'PICU-01', nama: 'An. Bima Sakti', jk: 'L', dob: `${yearNow - 7}-02-19`, dpjp: 'dr. Erick Kristianto Adityatama, Sp.A', icd: 'G41.9', diag: 'Status Epileptikus', alat: 'O2 Kanul/NRM', caraKeluar: 'Pindah Ruang Rawat Inap', los: 3, daysAgoKeluar: 8, jaminan: 'UHC / Karawang Sehat', asal: 'IGD', kondisiPicu: 'Stabil', risikoJatuh: 'Tinggi', jenisInsiden: 'Kejadian Nyaris Cedera', sasaranKeselamatan: 'Komunikasi Efektif' },
    { unit: 'PICU', bedId: 'BED-PICU-01', noBed: 'PICU-01', nama: 'An. Bima Sakti', jk: 'L', dob: `${yearNow - 7}-02-19`, dpjp: 'dr. Erick Kristianto Adityatama, Sp.A', icd: 'G41.9', diag: 'Status Epileptikus', alat: 'HFNC', caraKeluar: 'Pindah Ruang Rawat Inap', los: 2, daysAgoKeluar: 5, jaminan: 'UHC / Karawang Sehat', asal: 'Rawat Inap (Step-Up)', readmPicu: true, jamSelisih: 19.5, alasanMasukKembali: 'Kejang berulang dengan desaturasi <48 jam pasca step-down ruang anak', dpjpSebelumnya: 'dr. Erick Kristianto Adityatama, Sp.A', kondisiPicu: 'Stabil', risikoJatuh: 'Tinggi' },
    { unit: 'PICU', bedId: 'BED-PICU-02', noBed: 'PICU-02', nama: 'An. Nabila Azahra', jk: 'P', dob: `${yearNow - 3}-11-05`, dpjp: 'dr. Erick Kristianto Adityatama, Sp.A', icd: 'A91', diag: 'Dengue Shock Syndrome (DSS) / DHF Berat', alat: 'O2 Kanul/NRM', caraKeluar: 'Pindah Ruang Rawat Inap', los: 3, daysAgoKeluar: 14, jaminan: 'BPJS Kesehatan', asal: 'IGD', kondisiPicu: 'Stabil', risikoJatuh: 'Sedang' },
    { unit: 'NICU', bedId: 'BED-NICU-01', noBed: 'NICU-01', nama: 'By. Ny. Rahma', jk: 'L', dob: shiftIso(11), dpjp: 'dr. Erick Kristianto Adityatama, Sp.A', icd: 'P07.1', diag: 'Berat Badan Lahir Rendah (BBLR 1500-2500g)', alat: 'CPAP', caraKeluar: 'Pindah NICU / Perinatologi', los: 5, daysAgoKeluar: 6, jaminan: 'BPJS Kesehatan', asal: 'PONEK / VK', berat: 1920, apgar: '5/8', asfiksia: 'Ya', outAsfiksia: 'Berhasil', risikoJatuh: 'Tinggi' },
    { unit: 'NICU', bedId: 'BED-NICU-02', noBed: 'NICU-02', nama: 'By. Ny. Tuti Alawiyah', jk: 'P', dob: shiftIso(17), dpjp: 'dr. Erick Kristianto Adityatama, Sp.A', icd: 'P21.0', diag: 'Asfiksia Neonatorum Berat', alat: 'Ventilator Mekanik', caraKeluar: 'Pindah NICU / Perinatologi', los: 6, daysAgoKeluar: 11, jaminan: 'UHC / Karawang Sehat', asal: 'PONEK / VK', berat: 1380, apgar: '3/6', asfiksia: 'Ya', outAsfiksia: 'Berhasil', risikoJatuh: 'Tinggi' },
    { unit: 'NICU', bedId: 'BED-NICU-01', noBed: 'NICU-01', nama: 'By. Ny. Yulianti', jk: 'L', dob: shiftIso(24), dpjp: 'dr. Erick Kristianto Adityatama, Sp.A', icd: 'P07.1', diag: 'Berat Badan Lahir Rendah (BBLR 1500-2500g)', alat: 'CPAP', caraKeluar: 'Pulang Sembuh / Perbaikan', los: 7, daysAgoKeluar: 17, jaminan: 'BPJS Kesehatan', asal: 'PONEK / VK', berat: 2100, apgar: '7/9', asfiksia: 'Tidak', risikoJatuh: 'Sedang' },
    { unit: 'PERINA', bedId: 'BED-PERINA-03', noBed: 'PERINA-03', nama: 'By. Ny. Nengsih', jk: 'P', dob: shiftIso(6), dpjp: 'dr. Erick Kristianto Adityatama, Sp.A', icd: 'P59.9', diag: 'Ikterus Neonatorum / Hiperbilirubinemia', alat: 'Tanpa Alat', caraKeluar: 'Pulang Sembuh / Perbaikan', los: 3, daysAgoKeluar: 3, jaminan: 'BPJS Kesehatan', asal: 'PONEK / VK', berat: 2900, apgar: '8/9', imd: 'Ya', pmk: 'Eksklusi', asi: 'Ya', risikoJatuh: 'Rendah' },
    { unit: 'PERINA', bedId: 'BED-PERINA-04', noBed: 'PERINA-04', nama: 'By. Ny. Susi Susanti', jk: 'L', dob: shiftIso(10), dpjp: 'dr. Erick Kristianto Adityatama, Sp.A', icd: 'P22.1', diag: 'Transient Tachypnea of the Newborn (TTN)', alat: 'O2 Kanul/NRM', caraKeluar: 'Pulang Sembuh / Perbaikan', los: 4, daysAgoKeluar: 6, jaminan: 'BPJS Kesehatan', asal: 'PONEK / VK', berat: 4150, apgar: '8/9', imd: 'Ya', pmk: 'Eksklusi', asi: 'Ya', risikoJatuh: 'Sedang' },
    { unit: 'PERINA', bedId: 'BED-PERINA-05', noBed: 'PERINA-05', nama: 'By. Ny. Iis Dahlia', jk: 'P', dob: shiftIso(15), dpjp: 'dr. Erick Kristianto Adityatama, Sp.A', icd: 'P70.4', diag: 'Hipoglikemia Neonatal', alat: 'Tanpa Alat', caraKeluar: 'Pulang Sembuh / Perbaikan', los: 3, daysAgoKeluar: 12, jaminan: 'Umum', asal: 'PONEK / VK', berat: 2300, apgar: '7/9', imd: 'Ya', pmk: 'Ya', asi: 'Ya', risikoJatuh: 'Sedang' },
    { unit: 'PERINA', bedId: 'BED-PERINA-06', noBed: 'PERINA-06', nama: 'By. Ny. Aan Hasanah', jk: 'L', dob: shiftIso(19), dpjp: 'dr. Erick Kristianto Adityatama, Sp.A', icd: 'P07.1', diag: 'Berat Badan Lahir Rendah (BBLR 1500-2500g)', alat: 'Tanpa Alat', caraKeluar: 'Pulang Sembuh / Perbaikan', los: 5, daysAgoKeluar: 14, jaminan: 'UHC / Karawang Sehat', asal: 'NICU (Step-Down)', berat: 2050, apgar: '6/8', imd: 'Eksklusi', pmk: 'Ya', asi: 'Ya', risikoJatuh: 'Sedang' },
  ];

  histTemplates.forEach((h, idx) => {
    const tglKeluar = shiftIso(h.daysAgoKeluar);
    const tglMasuk = shiftIso(h.daysAgoKeluar + h.los);
    const idEpisode = nextEpId(tglMasuk);
    const usia = calcIpiUsia(h.dob, h.unit, tglMasuk);
    const isNeo = h.unit === 'NICU' || h.unit === 'PERINA';
    const pakaiVent = h.alat === 'Ventilator Mekanik';
    const berat = isNeo ? h.berat || 2600 : null;
    const katBbl = isNeo && berat ? calcIpiKategoriBbl(berat) : 'N/A';
    const isBblr = isNeo && berat !== null && berat < 2500;
    const apgarStr = isNeo ? h.apgar || '8/9' : 'N/A';
    const apgarParsed = isNeo ? parseIpiApgarScores(apgarStr) : { m1: null, m5: null };
    const isAsf = isNeo && (h.asfiksia === 'Ya' || (apgarParsed.m1 !== null && apgarParsed.m1 < 7));
    const risikoJatuh = h.risikoJatuh || (h.unit === 'ICU' || h.unit === 'PICU' ? 'Tinggi' : 'Sedang');

    episodes.push({
      idEpisode,
      timestampInput: `${tglMasuk}T09:00:00+07:00`,
      periodeBulan: tglMasuk.slice(5, 7),
      periodeTriwulan: toIpiQuarter(tglMasuk.slice(5, 7)),
      tahun: Number(tglMasuk.slice(0, 4)),
      sifMasuk: idx % 3 === 0 ? 'SIF 1' : idx % 3 === 1 ? 'SIF 2' : 'SIF 3',
      petugasInput: 'Ns. Hendra Wijaya, S.Kep',
      kodeUnit: h.unit,
      namaUnit: IPI_UNIT_LABELS[h.unit],
      idBed: h.bedId,
      noBed: h.noBed,
      tipeBed: h.unit === 'NICU' ? 'Inkubator' : h.unit === 'PERINA' ? 'Box Bayi' : 'Reguler',
      statusRawat:
        h.caraKeluar.includes('Meninggal')
          ? 'MENINGGAL'
          : h.caraKeluar === 'Dirujuk RS Lain'
            ? 'DIRUJUK'
            : h.caraKeluar === 'Pindah Ruang Rawat Inap'
              ? 'PINDAH_RANAP'
              : h.caraKeluar.includes('Pindah')
                ? 'PINDAH_UNIT'
                : 'PULANG',
      noRm: `00-27-${String(10 + idx).padStart(2, '0')}-${String(11 + (idx % 80)).padStart(2, '0')}`,
      namaPasien: h.nama,
      nik: '',
      jenisKelamin: h.jk,
      tanggalLahir: h.dob,
      usiaTeks: usia.usiaTeks,
      kategoriUsia: usia.kategoriUsia,
      jenisJaminan: h.jaminan,
      asalMasuk: h.asal,
      tglMasuk,
      jamMasuk: '09:15',
      dpjpUtama: h.dpjp,
      dpjpKonsulen: '',
      kodeIcd10: h.icd,
      diagnosisMasuk: h.diag,
      diagnosisKeluar: h.diag,
      alatBantuNapas: h.alat,
      tglMulaiVentilator: pakaiVent ? tglMasuk : '',
      tglLepasVentilator: pakaiVent ? tglKeluar : '',
      totalHariVentilator: pakaiVent ? h.los : 0,
      pakaiInkubator: h.unit === 'NICU',
      pakaiMonitor: true,
      kriteriaPrioritasIcu: h.unit === 'ICU' ? 'Prioritas 1' : 'N/A',
      skorApacheSofa: h.unit === 'ICU' ? 'APACHE II: 16' : 'N/A',
      isReadmissionIcu72j: Boolean(h.readmIcu),
      jamSejakKeluarSebelumnya: h.jamSelisih ?? (h.readmIcu ? 28.5 : h.readmPicu ? 19.5 : null),
      kejadianJatuhCacat: false,
      kondisiPindahRanap: h.unit === 'PICU' ? h.kondisiPicu || 'Stabil' : 'N/A',
      isReadmissionPicu48j: Boolean(h.readmPicu),
      alasanMasukKembali: h.alasanMasukKembali || '',
      dpjpSebelumnya: h.dpjpSebelumnya || '',
      beratLahirGram: berat,
      kategoriBbl: katBbl,
      keteranganBbl: katBbl,
      statusPenangananBblr: isBblr ? (h.caraKeluar.includes('Meninggal') ? 'Tidak Berhasil' : 'Berhasil') : 'N/A',
      kriteriaInklusiBblr: isBblr ? 'Inklusi' : 'N/A',
      usiaGestasiMinggu: isNeo ? '36' : 'N/A',
      apgarMenit1: apgarParsed.m1,
      kriteriaAsfiksiaApgar: isNeo ? (isAsf ? 'Iya' : 'Tidak') : 'N/A',
      terpasangAlatNapasAsf: isAsf ? (h.alat !== 'Tanpa Alat' ? 'Iya' : 'Tidak') : 'N/A',
      apgarMenit5: apgarParsed.m5,
      kriteriaInklusiAsfiksia: isAsf ? 'Inklusi' : 'N/A',
      apgar15: apgarStr,
      tempatLahir: isNeo ? 'Dalam RSUD' : 'N/A',
      eksklusiKongenitalFatal: false,
      kasusAsfiksia: isNeo ? (isAsf ? 'Ya' : 'Tidak') : 'N/A',
      outcomeAsfiksia: isAsf ? h.outAsfiksia || 'Berhasil' : 'N/A',
      pelaksanaanImd1Jam: h.unit === 'PERINA' ? h.imd || 'Ya' : 'N/A',
      pelaksanaanPmk: h.unit === 'PERINA' ? h.pmk || (isBblr ? 'Ya' : 'Eksklusi') : 'N/A',
      edukasiAsiEksklusif: h.unit === 'PERINA' ? h.asi || 'Ya' : 'N/A',
      risikoJatuh,
      upayaCegahJatuh: risikoJatuh === 'Tinggi' ? 'Patuh' : 'N/A',
      identifikasiPasien: 'Patuh',
      jenisInsiden: h.jenisInsiden || 'Tidak Cedera',
      sasaranKeselamatan: h.sasaranKeselamatan || 'Tidak Ada',
      statusInfeksius: h.statusInfeksius || 'Non Infeksius',
      surveilansPpi: h.surveilansPpi || 'Tidak Ada',
      tglKeluar,
      jamKeluar: '14:30',
      caraKeluar: h.caraKeluar,
      unitTujuanPindah: h.caraKeluar === 'Pindah Ruang Rawat Inap' ? 'Ruang Rawat Inap' : '',
      kategoriMeninggal:
        h.caraKeluar === 'Meninggal < 48 Jam'
          ? '<48 Jam'
          : h.caraKeluar === 'Meninggal >= 48 Jam'
            ? '>=48 Jam'
            : '',
      lamaDirawatLos: h.los,
      kejadianVapHais: h.surveilansPpi === 'Ventilator Acquired Pneumonia',
      catatanKlinis: 'Episode selesai sesuai standar tata laksana klinis.',
    });
  });

  // Spread across earlier months of the current year so 12-month recap has full data
  const currentMonthNum = baseDate.getMonth() + 1;
  const unitsRot: IpiUnitCode[] = ['ICU', 'ICU', 'PICU', 'NICU', 'PERINA', 'PERINA'];
  const jamRot = ['BPJS Kesehatan', 'BPJS Kesehatan', 'UHC / Karawang Sehat', 'Umum', 'Jasa Raharja'];
  const asalRot = ['IGD', 'PONEK / VK', 'IBS / Kamar Operasi', 'Rawat Inap (Step-Up)'];
  const keluarRot = ['Pindah Ruang Rawat Inap', 'Pulang Sembuh / Perbaikan', 'Pulang Sembuh / Perbaikan', 'Dirujuk RS Lain', 'Meninggal >= 48 Jam'];
  const neoBeratRot = [1390, 1980, 2950, 4120, 2180, 3100];
  const neoApgarRot = ['3/6', '5/8', '8/9', '6/8', '8/10', '7/9'];
  const risikoRot = ['Tinggi', 'Sedang', 'Tinggi', 'Rendah'];

  for (let m = 1; m < currentMonthNum; m++) {
    const moStr = String(m).padStart(2, '0');
    for (let k = 0; k < 4; k++) {
      const u = unitsRot[(m + k) % unitsRot.length];
      const dIn = String(3 + k * 6).padStart(2, '0');
      const los = 3 + ((m + k) % 3);
      const dOut = String(Math.min(28, 3 + k * 6 + los)).padStart(2, '0');
      const tIn = `${yearNow}-${moStr}-${dIn}`;
      const tOut = `${yearNow}-${moStr}-${dOut}`;
      const ck = keluarRot[(m + k) % keluarRot.length];
      const pakaiVent = u === 'ICU' && k % 2 === 0;
      const isNeo = u === 'NICU' || u === 'PERINA';
      const berat = isNeo ? neoBeratRot[(m + k) % neoBeratRot.length] : null;
      const katBbl = isNeo && berat ? calcIpiKategoriBbl(berat) : 'N/A';
      const isBblr = isNeo && berat !== null && berat < 2500;
      const apgarStr = isNeo ? neoApgarRot[(m + k) % neoApgarRot.length] : 'N/A';
      const apgarParsed = isNeo ? parseIpiApgarScores(apgarStr) : { m1: null, m5: null };
      const isAsf = isNeo && (u === 'NICU' || (apgarParsed.m1 !== null && apgarParsed.m1 < 7));
      const risikoJatuh = u === 'ICU' || u === 'PICU' ? 'Tinggi' : risikoRot[(m + k) % risikoRot.length];
      const hasKpc = m % 3 === 0 && k === 1;
      const hasPhlebitis = m % 2 === 0 && k === 2;
      const survPpi = hasPhlebitis ? 'Phlebitis' : 'Tidak Ada';

      episodes.push({
        idEpisode: nextEpId(tIn),
        timestampInput: `${tIn}T10:00:00+07:00`,
        periodeBulan: moStr,
        periodeTriwulan: toIpiQuarter(moStr),
        tahun: yearNow,
        sifMasuk: k % 3 === 0 ? 'SIF 1' : k % 3 === 1 ? 'SIF 2' : 'SIF 3',
        petugasInput: 'Tim IPI RSUD',
        kodeUnit: u,
        namaUnit: IPI_UNIT_LABELS[u],
        idBed: `BED-${u}-01`,
        noBed: `${u}-01`,
        tipeBed: u === 'NICU' ? 'Inkubator' : u === 'PERINA' ? 'Box Bayi' : 'Reguler',
        statusRawat: ck.includes('Meninggal') ? 'MENINGGAL' : ck === 'Dirujuk RS Lain' ? 'DIRUJUK' : ck === 'Pindah Ruang Rawat Inap' ? 'PINDAH_RANAP' : 'PULANG',
        noRm: `00-26-${moStr}-${String(10 + k).padStart(2, '0')}`,
        namaPasien: isNeo ? `By. Ny. Pasien ${moStr}-${k + 1}` : `Pasien ${u} ${moStr}-${k + 1}`,
        nik: '',
        jenisKelamin: (m + k) % 2 === 0 ? 'L' : 'P',
        tanggalLahir: isNeo ? tIn : '1974-06-15',
        usiaTeks: isNeo ? '2 Hari' : '52 Th 0 Bln',
        kategoriUsia: isNeo ? 'Neonatus (0-28 hr)' : 'Dewasa (19-59 th)',
        jenisJaminan: jamRot[(m + k) % jamRot.length],
        asalMasuk: isNeo ? 'PONEK / VK' : asalRot[(m + k) % asalRot.length],
        tglMasuk: tIn,
        jamMasuk: '10:00',
        dpjpUtama: isNeo || u === 'PICU' ? 'dr. Erick Kristianto Adityatama, Sp.A' : 'dr. Muhammad Husain, Sp.An',
        dpjpKonsulen: '',
        kodeIcd10: u === 'NICU' ? 'P07.1' : u === 'PERINA' ? 'P59.9' : 'J96.0',
        diagnosisMasuk: u === 'NICU' ? 'Berat Badan Lahir Rendah (BBLR 1500-2500g)' : u === 'PERINA' ? 'Ikterus Neonatorum / Hiperbilirubinemia' : 'Gagal Napas Akut (Acute Respiratory Failure)',
        diagnosisKeluar: u === 'NICU' ? 'Berat Badan Lahir Rendah (BBLR 1500-2500g)' : u === 'PERINA' ? 'Ikterus Neonatorum / Hiperbilirubinemia' : 'Gagal Napas Akut (Acute Respiratory Failure)',
        alatBantuNapas: pakaiVent ? 'Ventilator Mekanik' : u === 'NICU' ? 'CPAP' : 'O2 Kanul/NRM',
        tglMulaiVentilator: pakaiVent ? tIn : '',
        tglLepasVentilator: pakaiVent ? tOut : '',
        totalHariVentilator: pakaiVent ? los : 0,
        pakaiInkubator: u === 'NICU',
        pakaiMonitor: true,
        kriteriaPrioritasIcu: u === 'ICU' ? 'Prioritas 1' : 'N/A',
        skorApacheSofa: u === 'ICU' ? 'APACHE II: 17' : 'N/A',
        isReadmissionIcu72j: false,
        jamSejakKeluarSebelumnya: null,
        kejadianJatuhCacat: false,
        kondisiPindahRanap: u === 'PICU' ? 'Stabil' : 'N/A',
        isReadmissionPicu48j: false,
        alasanMasukKembali: '',
        dpjpSebelumnya: '',
        beratLahirGram: berat,
        kategoriBbl: katBbl,
        keteranganBbl: katBbl,
        statusPenangananBblr: isBblr ? (ck.includes('Meninggal') ? 'Tidak Berhasil' : 'Berhasil') : 'N/A',
        kriteriaInklusiBblr: isBblr ? 'Inklusi' : 'N/A',
        usiaGestasiMinggu: isNeo ? (isBblr ? '34' : '38') : 'N/A',
        apgarMenit1: apgarParsed.m1,
        kriteriaAsfiksiaApgar: isNeo ? (isAsf ? 'Iya' : 'Tidak') : 'N/A',
        terpasangAlatNapasAsf: isAsf ? 'Iya' : 'N/A',
        apgarMenit5: apgarParsed.m5,
        kriteriaInklusiAsfiksia: isAsf ? 'Inklusi' : 'N/A',
        apgar15: apgarStr,
        tempatLahir: isNeo ? 'Dalam RSUD' : 'N/A',
        eksklusiKongenitalFatal: false,
        kasusAsfiksia: isNeo ? (isAsf ? 'Ya' : 'Tidak') : 'N/A',
        outcomeAsfiksia: isAsf ? (ck.includes('Meninggal') ? 'Gagal' : 'Berhasil') : 'N/A',
        pelaksanaanImd1Jam: u === 'PERINA' ? 'Ya' : 'N/A',
        pelaksanaanPmk: u === 'PERINA' ? (isBblr ? 'Ya' : 'Eksklusi') : 'N/A',
        edukasiAsiEksklusif: u === 'PERINA' ? 'Ya' : 'N/A',
        risikoJatuh,
        upayaCegahJatuh: risikoJatuh === 'Tinggi' ? 'Patuh' : 'N/A',
        identifikasiPasien: 'Patuh',
        jenisInsiden: hasKpc ? 'Kondisi Potensial Cedera' : 'Tidak Cedera',
        sasaranKeselamatan: hasKpc ? 'Komunikasi Efektif' : 'Tidak Ada',
        statusInfeksius: m % 3 === 1 && k === 0 ? 'Infeksius' : 'Non Infeksius',
        surveilansPpi: survPpi,
        tglKeluar: tOut,
        jamKeluar: '13:00',
        caraKeluar: ck,
        unitTujuanPindah: ck === 'Pindah Ruang Rawat Inap' ? 'Ruang Rawat Inap' : '',
        kategoriMeninggal: ck === 'Meninggal >= 48 Jam' ? '>=48 Jam' : '',
        lamaDirawatLos: los,
        kejadianVapHais: false,
        catatanKlinis: '',
      });
    }
  }

  // Shift Census for past 10 days
  const census: IpiShiftCensus[] = [];
  const activeUnitList: IpiUnitCode[] = ['ICU', 'PICU', 'NICU', 'PERINA'];
  const shiftList: ShiftCode[] = ['SIF 1', 'SIF 2', 'SIF 3'];
  for (let d = 1; d <= 10; d++) {
    const tgl = shiftIso(d);
    const mo = tgl.slice(5, 7);
    const yr = Number(tgl.slice(0, 4));
    activeUnitList.forEach((u) => {
      shiftList.forEach((sif) => {
        if (d === 2 && u === 'ICU' && sif === 'SIF 3') return;
        if (d === 4 && u === 'NICU' && sif === 'SIF 2') return;
        const sisa = u === 'ICU' ? 5 : u === 'PERINA' ? 3 : u === 'NICU' ? 2 : 1;
        const vent = u === 'ICU' ? 2 : u === 'NICU' ? 1 : 0;
        const ideal = calcIpiKebutuhanPerawat(u, sisa, vent);
        const perawat = ideal + (u === 'ICU' ? 1 : 0);
        census.push({
          idSensus: `SNS-${tgl.replace(/-/g, '')}-${u}-${sif.replace(/\s+/g, '')}`,
          tanggal: tgl,
          periodeBulan: mo,
          periodeTriwulan: toIpiQuarter(mo),
          tahun: yr,
          kodeUnit: u,
          namaUnit: IPI_UNIT_LABELS[u],
          sif,
          petugasPj: u === 'ICU' ? 'Ns. Hendra Wijaya, S.Kep' : u === 'PERINA' ? 'Bd. Rahmawati, A.Md.Keb' : 'Ns. Siti Aminah, S.Kep',
          pasienAwal: sisa,
          pasienMasuk: d % 3 === 0 ? 1 : 0,
          pindahMasuk: 0,
          keluarHidupPindah: d % 3 === 0 ? 1 : 0,
          pulangAps: 0,
          dirujuk: 0,
          meninggalKurang48: 0,
          meninggalLebih48: 0,
          pasienSisaAkhir: sisa,
          jmlPasienVentilator: vent,
          jmlPerawatJaga: perawat,
          statusRasioPerawat: perawat >= ideal ? 'Sesuai' : `Kurang (Min ${ideal})`,
          statusKonfirmasi: 'Ada Pasien/Mutasi',
          catatanOperan: 'Kondisi pasien terpantau stabil, alkes siap pakai.',
          timestampKonfirmasi: `${tgl}T20:45:00+07:00`,
        });
      });
    });
  }

  // 6 SKP Daily Observations
  const skpLogs: IpiSkpLog[] = [];
  for (let d = 1; d <= 5; d++) {
    const tgl = shiftIso(d);
    const mo = tgl.slice(5, 7);
    const yr = Number(tgl.slice(0, 4));
    activeUnitList.forEach((u) => {
      skpLogs.push({
        idLog: `SKP-${tgl.replace(/-/g, '')}-${u}-SIF1`,
        tanggal: tgl,
        periodeBulan: mo,
        periodeTriwulan: toIpiQuarter(mo),
        tahun: yr,
        kodeUnit: u,
        sif: 'SIF 1',
        skp1Num: 10, skp1Den: 10,
        skp2Num: 9, skp2Den: 10,
        skp3Num: 8, skp3Den: 8,
        skp4Num: 6, skp4Den: 6,
        skp5Num: 18, skp5Den: 20,
        skp6Num: 10, skp6Den: 10,
        petugasInput: 'Tim Mutu IPI',
      });
    });
  }

  const moNow = todayIso.slice(5, 7);
  const logs: IpiLogRecord[] = [
    {
      idRecord: 'REC-SDM-001',
      timestamp: `${todayIso}T08:00:00+07:00`,
      tipeRecord: 'SDM_UNIT',
      periodeBulan: moNow,
      tahun: yearNow,
      kodeUnit: 'ICU',
      pembuat: 'dr. Muhammad Husain, Sp.An',
      judulAtauKategori: 'Komposisi SDM ICU Lantai 3 (9 Bed)',
      detailDeskripsi: '1 Dokter Intensivis (Sp.An), 16 Perawat S1 Ners tersertifikasi ICU Dasar/BTCLS, 2 Pekarya.',
      tindakLanjutAtauFormat: 'Jadwal 3 shift (4-5 perawat/shift) memenuhi rasio 1:1 ventilator & 1:2 non-ventilator.',
      statusTindakLanjut: 'Terpenuhi',
    },
    {
      idRecord: 'REC-SDM-002',
      timestamp: `${todayIso}T08:15:00+07:00`,
      tipeRecord: 'SDM_UNIT',
      periodeBulan: moNow,
      tahun: yearNow,
      kodeUnit: 'NICU',
      pembuat: 'Ns. Siti Aminah, S.Kep',
      judulAtauKategori: 'Komposisi SDM Klaster Neonatal (NICU 2 Bed + Perina 6 Bed)',
      detailDeskripsi: '2 Dokter Spesialis Anak, 12 Perawat/Bidan terlatih Resusitasi Neonatus & PMK.',
      tindakLanjutAtauFormat: 'Pengusulan pelatihan NICU Lanjut bagi 2 perawat baru pada triwulan depan.',
      statusTindakLanjut: 'Dalam Proses',
    },
    {
      idRecord: 'REC-KND-001',
      timestamp: `${todayIso}T10:30:00+07:00`,
      tipeRecord: 'KENDALA_RTL',
      periodeBulan: moNow,
      tahun: yearNow,
      kodeUnit: 'ICU',
      pembuat: 'Ns. Hendra Wijaya, S.Kep',
      judulAtauKategori: 'Kalibrasi Berkala Ventilator Mekanik #7 & #8',
      detailDeskripsi: 'Jadwal kalibrasi sensor oksigen dan preventive maintenance oleh IPSRS jatuh tempo akhir bulan.',
      tindakLanjutAtauFormat: 'Sudah diajukan tiket IPSRS #IP-2026-118; kalibrasi bergilir agar minimal 7 ventilator tetap standby.',
      statusTindakLanjut: 'Dalam Proses',
    },
    {
      idRecord: 'REC-KND-002',
      timestamp: `${todayIso}T11:00:00+07:00`,
      tipeRecord: 'KENDALA_RTL',
      periodeBulan: moNow,
      tahun: yearNow,
      kodeUnit: 'NICU',
      pembuat: 'Ns. Siti Aminah, S.Kep',
      judulAtauKategori: 'Ketersediaan Sirkuit CPAP Neonatal Sekali Pakai',
      detailDeskripsi: 'Stok cadangan sirkuit CPAP ukuran S tersisa 4 set di gudang ruangan.',
      tindakLanjutAtauFormat: 'Permintaan penambahan stok ke Instalasi Farmasi/Logistik telah disetujui, estimasi tiba 2 hari.',
      statusTindakLanjut: 'Selesai',
    },
  ];

  return { beds, episodes, census, skpLogs, logs, references };
}
