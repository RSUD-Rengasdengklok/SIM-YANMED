import { supabase } from './supabase';
import type {
  IpiBed,
  IpiBedStatus,
  IpiBootstrapBundle,
  IpiCareStatus,
  IpiEpisode,
  IpiLogRecord,
  IpiPublicTvPayload,
  IpiRefCategory,
  IpiRefItem,
  IpiShiftCensus,
  IpiSkpLog,
  IpiUnitCode,
  ShiftCode,
  UserProfile,
} from '../shared/types';
import {
  buildIpiPublicTvPayload,
  calcIpiDaysBetween,
  calcIpiKategoriBbl,
  calcIpiKebutuhanPerawat,
  calcIpiUsia,
  canAccessIpiModule,
  canManageIpiMaster,
  detectIpiReadmission,
  IPI_DEFAULT_REFERENCES,
  IPI_UNIT_LABELS,
  IPI_UNIT_ORDER,
  normalizeIpiEpisode,
  parseIpiApgarScores,
  toIpiQuarter,
} from '../shared/ipi';
import { getCurrentWibTime, getTodayWibIso } from '../shared/ranap';
import { createInitialIpiSeed, type IpiStateBundle } from '../shared/ipiSeed';

const LOCAL_FALLBACK_KEY = 'sim_yanmed_ipi_local_fallback_v1';
const SEEDED_SB_KEY = 'sim_yanmed_ipi_seeded_sb_v1';
const FALLBACK_NOTICE =
  'Mode pratinjau lokal sementara aktif karena tabel Intensif & Perinatologi belum tersedia di Supabase. Jalankan skrip supabase_migrate_intensif_perina.sql di SQL Editor Supabase lalu muat ulang halaman untuk sinkronisasi database penuh.';

let fallbackActive = false;
let fallbackCache: IpiStateBundle | null = null;

function requireClient() {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
  return supabase;
}

function isMissingRelationOrRpc(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const code = String(err.code || '');
  const msg = String(err.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === '42703' ||
    code === 'PGRST205' ||
    code === 'PGRST204' ||
    code === 'PGRST202' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist') ||
    msg.includes('schema cache') ||
    msg.includes('get_ipi_public_tv')
  );
}

function extractSupabaseErrorMessage(err: unknown, fallback: string): string {
  if (!err) return fallback;
  if (err instanceof Error) return err.message || fallback;
  if (typeof err === 'object') {
    const e = err as { code?: string; message?: string; details?: string; hint?: string };
    const code = String(e.code || '').trim();
    const msg = String(e.message || '').trim();
    const details = String(e.details || '').trim();
    const hint = String(e.hint || '').trim();
    const rawDetail = [code ? `[${code}]` : '', msg, details, hint].filter(Boolean).join(' · ');

    if (
      code === '42501' ||
      msg.toLowerCase().includes('permission denied') ||
      msg.toLowerCase().includes('row-level security')
    ) {
      return `Izin akses tabel Intensif & Perinatologi ditolak oleh Supabase. Jalankan ulang file supabase_migrate_intensif_perina.sql terbaru di SQL Editor Supabase agar izin GRANT, RLS, dan cache skema diperbarui. (${rawDetail || '42501'})`;
    }
    if (rawDetail) return rawDetail;
  }
  return fallback;
}

function detectSifFromJam(jam: string): ShiftCode {
  const h = Number(String(jam || '08:00').slice(0, 2));
  if (h >= 7 && h < 14) return 'SIF 1';
  if (h >= 14 && h < 21) return 'SIF 2';
  return 'SIF 3';
}

function toBundleResponse(state: IpiStateBundle, isFallback = false): IpiBootstrapBundle {
  const hcuActive = state.beds.some((b) => b.kodeUnit === 'HCU' && b.isActive);
  const activeUnits = IPI_UNIT_ORDER.filter((u) => state.beds.some((b) => b.kodeUnit === u && b.isActive));
  return {
    beds: state.beds,
    episodes: state.episodes.map((e) => normalizeIpiEpisode(e)),
    census: state.census,
    skpLogs: state.skpLogs,
    logs: state.logs,
    references: state.references,
    hcuActive,
    activeUnits,
    serverTime: new Date().toISOString(),
    ...(isFallback ? { supabaseFallbackNotice: FALLBACK_NOTICE } : {}),
  };
}

// ============================================================================
// DB ROW MAPPERS (snake_case <-> camelCase)
// ============================================================================

function mapBed(row: Record<string, unknown>): IpiBed {
  return {
    idBed: String(row.id_bed || ''),
    kodeUnit: String(row.kode_unit || 'ICU') as IpiUnitCode,
    namaUnit: String(row.nama_unit || ''),
    lantai: String(row.lantai || 'Lantai 3'),
    tipeBed: String(row.tipe_bed || 'Reguler'),
    noBed: String(row.no_bed || ''),
    isActive: row.is_active !== false,
    statusBed: String(row.status_bed || 'READY') as IpiBedStatus,
    activeEpisodeId: String(row.active_episode_id || ''),
    catatanBed: String(row.catatan_bed || ''),
  };
}

function bedToDb(b: IpiBed) {
  return {
    id_bed: b.idBed,
    kode_unit: b.kodeUnit,
    nama_unit: b.namaUnit,
    lantai: b.lantai,
    tipe_bed: b.tipeBed,
    no_bed: b.noBed,
    is_active: b.isActive,
    status_bed: b.statusBed,
    active_episode_id: b.activeEpisodeId || '',
    catatan_bed: b.catatanBed || '',
    updated_at: new Date().toISOString(),
  };
}

function mapEpisode(row: Record<string, unknown>): IpiEpisode {
  return normalizeIpiEpisode({
    idEpisode: String(row.id_episode || ''),
    timestampInput: String(row.timestamp_input || ''),
    periodeBulan: String(row.periode_bulan || '01'),
    periodeTriwulan: String(row.periode_triwulan || 'Q1') as IpiEpisode['periodeTriwulan'],
    tahun: Number(row.tahun || new Date().getFullYear()),
    sifMasuk: String(row.sif_masuk || 'SIF 1') as ShiftCode,
    petugasInput: String(row.petugas_input || ''),
    kodeUnit: String(row.kode_unit || 'ICU') as IpiUnitCode,
    namaUnit: String(row.nama_unit || ''),
    idBed: String(row.id_bed || ''),
    noBed: String(row.no_bed || ''),
    tipeBed: String(row.tipe_bed || 'Reguler'),
    statusRawat: String(row.status_rawat || 'DIRAWAT') as IpiCareStatus,
    noRm: String(row.no_rm || ''),
    namaPasien: String(row.nama_pasien || ''),
    nik: String(row.nik || ''),
    jenisKelamin: row.jenis_kelamin === 'P' ? 'P' : 'L',
    tanggalLahir: row.tanggal_lahir ? String(row.tanggal_lahir).slice(0, 10) : '',
    usiaTeks: String(row.usia_teks || '-'),
    kategoriUsia: String(row.kategori_usia || ''),
    jenisJaminan: String(row.jenis_jaminan || 'BPJS Kesehatan'),
    asalMasuk: String(row.asal_masuk || 'IGD'),
    tglMasuk: row.tgl_masuk ? String(row.tgl_masuk).slice(0, 10) : getTodayWibIso(),
    jamMasuk: String(row.jam_masuk || '00:00'),
    dpjpUtama: String(row.dpjp_utama || ''),
    dpjpKonsulen: String(row.dpjp_konsulen || ''),
    kodeIcd10: String(row.kode_icd10 || ''),
    diagnosisMasuk: String(row.diagnosis_masuk || ''),
    diagnosisKeluar: String(row.diagnosis_keluar || ''),
    alatBantuNapas: String(row.alat_bantu_napas || 'Tanpa Alat'),
    tglMulaiVentilator: row.tgl_mulai_ventilator ? String(row.tgl_mulai_ventilator).slice(0, 10) : '',
    tglLepasVentilator: row.tgl_lepas_ventilator ? String(row.tgl_lepas_ventilator).slice(0, 10) : '',
    totalHariVentilator: Number(row.total_hari_ventilator || 0),
    pakaiInkubator: Boolean(row.pakai_inkubator),
    pakaiMonitor: row.pakai_monitor !== false,
    kriteriaPrioritasIcu: String(row.kriteria_prioritas_icu || 'N/A'),
    skorApacheSofa: String(row.skor_apache_sofa || 'N/A'),
    isReadmissionIcu72j: Boolean(row.is_readmission_icu_72j),
    jamSejakKeluarSebelumnya:
      row.jam_sejak_keluar_sebelumnya === null || row.jam_sejak_keluar_sebelumnya === undefined
        ? null
        : Number(row.jam_sejak_keluar_sebelumnya),
    kejadianJatuhCacat: Boolean(row.kejadian_jatuh_cacat),
    kondisiPindahRanap: String(row.kondisi_pindah_ranap || 'N/A'),
    isReadmissionPicu48j: Boolean(row.is_readmission_picu_48j),
    alasanMasukKembali: String(row.alasan_masuk_kembali || ''),
    dpjpSebelumnya: String(row.dpjp_sebelumnya || ''),
    beratLahirGram:
      row.berat_lahir_gram === null || row.berat_lahir_gram === undefined ? null : Number(row.berat_lahir_gram),
    kategoriBbl: String(row.kategori_bbl || 'N/A'),
    keteranganBbl: String(row.keterangan_bbl || 'N/A'),
    statusPenangananBblr: String(row.status_penanganan_bblr || 'N/A'),
    kriteriaInklusiBblr: String(row.kriteria_inklusi_bblr || 'N/A'),
    usiaGestasiMinggu: String(row.usia_gestasi_minggu || 'N/A'),
    apgarMenit1: row.apgar_menit_1 === null || row.apgar_menit_1 === undefined ? null : Number(row.apgar_menit_1),
    kriteriaAsfiksiaApgar: String(row.kriteria_asfiksia_apgar || 'N/A'),
    terpasangAlatNapasAsf: String(row.terpasang_alat_napas_asf || 'N/A'),
    apgarMenit5: row.apgar_menit_5 === null || row.apgar_menit_5 === undefined ? null : Number(row.apgar_menit_5),
    kriteriaInklusiAsfiksia: String(row.kriteria_inklusi_asfiksia || 'N/A'),
    apgar15: String(row.apgar_1_5 || 'N/A'),
    tempatLahir: String(row.tempat_lahir || 'N/A'),
    eksklusiKongenitalFatal: Boolean(row.eksklusi_kongenital_fatal),
    kasusAsfiksia: String(row.kasus_asfiksia || 'N/A'),
    outcomeAsfiksia: String(row.outcome_asfiksia || 'N/A'),
    pelaksanaanImd1Jam: String(row.pelaksanaan_imd_1jam || 'N/A'),
    pelaksanaanPmk: String(row.pelaksanaan_pmk || 'N/A'),
    edukasiAsiEksklusif: String(row.edukasi_asi_eksklusif || 'N/A'),
    risikoJatuh: String(row.risiko_jatuh || 'Sedang'),
    upayaCegahJatuh: String(row.upaya_cegah_jatuh || 'N/A'),
    identifikasiPasien: String(row.identifikasi_pasien || 'Patuh'),
    jenisInsiden: String(row.jenis_insiden || 'Tidak Cedera'),
    sasaranKeselamatan: String(row.sasaran_keselamatan || 'Tidak Ada'),
    statusInfeksius: String(row.status_infeksius || 'Non Infeksius'),
    surveilansPpi: String(row.surveilans_ppi || 'Tidak Ada'),
    tglKeluar: row.tgl_keluar ? String(row.tgl_keluar).slice(0, 10) : '',
    jamKeluar: String(row.jam_keluar || ''),
    caraKeluar: String(row.cara_keluar || ''),
    unitTujuanPindah: String(row.unit_tujuan_pindah || ''),
    kategoriMeninggal: String(row.kategori_meninggal || ''),
    lamaDirawatLos: Number(row.lama_dirawat_los || 0),
    kejadianVapHais: Boolean(row.kejadian_vap_hais),
    catatanKlinis: String(row.catatan_klinis || ''),
    parentEpisodeId: row.parent_episode_id ? String(row.parent_episode_id) : undefined,
  });
}

function episodeToDb(ep: IpiEpisode) {
  return {
    id_episode: ep.idEpisode,
    timestamp_input: ep.timestampInput || new Date().toISOString(),
    periode_bulan: ep.periodeBulan,
    periode_triwulan: ep.periodeTriwulan,
    tahun: ep.tahun,
    sif_masuk: ep.sifMasuk,
    petugas_input: ep.petugasInput || '',
    kode_unit: ep.kodeUnit,
    nama_unit: ep.namaUnit,
    id_bed: ep.idBed,
    no_bed: ep.noBed,
    tipe_bed: ep.tipeBed || 'Reguler',
    status_rawat: ep.statusRawat,
    no_rm: ep.noRm,
    nama_pasien: ep.namaPasien,
    nik: ep.nik || '',
    jenis_kelamin: ep.jenisKelamin,
    tanggal_lahir: ep.tanggalLahir ? ep.tanggalLahir.slice(0, 10) : null,
    usia_teks: ep.usiaTeks || '-',
    kategori_usia: ep.kategoriUsia || '',
    jenis_jaminan: ep.jenisJaminan || 'BPJS Kesehatan',
    asal_masuk: ep.asalMasuk || 'IGD',
    tgl_masuk: ep.tglMasuk.slice(0, 10),
    jam_masuk: ep.jamMasuk || '00:00',
    dpjp_utama: ep.dpjpUtama || '',
    dpjp_konsulen: ep.dpjpKonsulen || '',
    kode_icd10: ep.kodeIcd10 || '',
    diagnosis_masuk: ep.diagnosisMasuk || '',
    diagnosis_keluar: ep.diagnosisKeluar || '',
    alat_bantu_napas: ep.alatBantuNapas || 'Tanpa Alat',
    tgl_mulai_ventilator: ep.tglMulaiVentilator ? ep.tglMulaiVentilator.slice(0, 10) : null,
    tgl_lepas_ventilator: ep.tglLepasVentilator ? ep.tglLepasVentilator.slice(0, 10) : null,
    total_hari_ventilator: Number(ep.totalHariVentilator || 0),
    pakai_inkubator: Boolean(ep.pakaiInkubator),
    pakai_monitor: Boolean(ep.pakaiMonitor),
    kriteria_prioritas_icu: ep.kriteriaPrioritasIcu || 'N/A',
    skor_apache_sofa: ep.skorApacheSofa || 'N/A',
    is_readmission_icu_72j: Boolean(ep.isReadmissionIcu72j),
    jam_sejak_keluar_sebelumnya: ep.jamSejakKeluarSebelumnya ?? null,
    kejadian_jatuh_cacat: Boolean(ep.kejadianJatuhCacat),
    kondisi_pindah_ranap: ep.kondisiPindahRanap || 'N/A',
    is_readmission_picu_48j: Boolean(ep.isReadmissionPicu48j),
    alasan_masuk_kembali: ep.alasanMasukKembali || '',
    dpjp_sebelumnya: ep.dpjpSebelumnya || '',
    berat_lahir_gram: ep.beratLahirGram ?? null,
    kategori_bbl: ep.kategoriBbl || 'N/A',
    keterangan_bbl: ep.keteranganBbl || 'N/A',
    status_penanganan_bblr: ep.statusPenangananBblr || 'N/A',
    kriteria_inklusi_bblr: ep.kriteriaInklusiBblr || 'N/A',
    usia_gestasi_minggu: ep.usiaGestasiMinggu || 'N/A',
    apgar_menit_1: ep.apgarMenit1 ?? null,
    kriteria_asfiksia_apgar: ep.kriteriaAsfiksiaApgar || 'N/A',
    terpasang_alat_napas_asf: ep.terpasangAlatNapasAsf || 'N/A',
    apgar_menit_5: ep.apgarMenit5 ?? null,
    kriteria_inklusi_asfiksia: ep.kriteriaInklusiAsfiksia || 'N/A',
    apgar_1_5: ep.apgar15 || 'N/A',
    tempat_lahir: ep.tempatLahir || 'N/A',
    eksklusi_kongenital_fatal: Boolean(ep.eksklusiKongenitalFatal),
    kasus_asfiksia: ep.kasusAsfiksia || 'N/A',
    outcome_asfiksia: ep.outcomeAsfiksia || 'N/A',
    pelaksanaan_imd_1jam: ep.pelaksanaanImd1Jam || 'N/A',
    pelaksanaan_pmk: ep.pelaksanaanPmk || 'N/A',
    edukasi_asi_eksklusif: ep.edukasiAsiEksklusif || 'N/A',
    risiko_jatuh: ep.risikoJatuh || 'Sedang',
    upaya_cegah_jatuh: ep.upayaCegahJatuh || 'N/A',
    identifikasi_pasien: ep.identifikasiPasien || 'Patuh',
    jenis_insiden: ep.jenisInsiden || 'Tidak Cedera',
    sasaran_keselamatan: ep.sasaranKeselamatan || 'Tidak Ada',
    status_infeksius: ep.statusInfeksius || 'Non Infeksius',
    surveilans_ppi: ep.surveilansPpi || 'Tidak Ada',
    tgl_keluar: ep.tglKeluar ? ep.tglKeluar.slice(0, 10) : null,
    jam_keluar: ep.jamKeluar || '',
    cara_keluar: ep.caraKeluar || '',
    unit_tujuan_pindah: ep.unitTujuanPindah || '',
    kategori_meninggal: ep.kategoriMeninggal || '',
    lama_dirawat_los: Number(ep.lamaDirawatLos || 0),
    kejadian_vap_hais: Boolean(ep.kejadianVapHais),
    catatan_klinis: ep.catatanKlinis || '',
    parent_episode_id: ep.parentEpisodeId || null,
    updated_at: new Date().toISOString(),
  };
}

function mapCensus(row: Record<string, unknown>): IpiShiftCensus {
  return {
    idSensus: String(row.id_sensus || ''),
    tanggal: String(row.tanggal || '').slice(0, 10),
    periodeBulan: String(row.periode_bulan || '01'),
    periodeTriwulan: String(row.periode_triwulan || 'Q1') as IpiShiftCensus['periodeTriwulan'],
    tahun: Number(row.tahun || new Date().getFullYear()),
    kodeUnit: String(row.kode_unit || 'ICU') as IpiUnitCode,
    namaUnit: String(row.nama_unit || ''),
    sif: String(row.sif || 'SIF 1') as ShiftCode,
    petugasPj: String(row.petugas_pj || ''),
    pasienAwal: Number(row.pasien_awal || 0),
    pasienMasuk: Number(row.pasien_masuk || 0),
    pindahMasuk: Number(row.pindah_masuk || 0),
    keluarHidupPindah: Number(row.keluar_hidup_pindah || 0),
    pulangAps: Number(row.pulang_aps || 0),
    dirujuk: Number(row.dirujuk || 0),
    meninggalKurang48: Number(row.meninggal_kurang48 || 0),
    meninggalLebih48: Number(row.meninggal_lebih48 || 0),
    pasienSisaAkhir: Number(row.pasien_sisa_akhir || 0),
    jmlPasienVentilator: Number(row.jml_pasien_ventilator || 0),
    jmlPerawatJaga: Number(row.jml_perawat_jaga || 1),
    statusRasioPerawat: String(row.status_rasio_perawat || 'Sesuai'),
    statusKonfirmasi: String(row.status_konfirmasi || 'Ada Pasien/Mutasi'),
    catatanOperan: String(row.catatan_operan || ''),
    timestampKonfirmasi: String(row.timestamp_konfirmasi || ''),
  };
}

function censusToDb(c: IpiShiftCensus) {
  return {
    id_sensus: c.idSensus,
    tanggal: c.tanggal.slice(0, 10),
    periode_bulan: c.periodeBulan,
    periode_triwulan: c.periodeTriwulan,
    tahun: c.tahun,
    kode_unit: c.kodeUnit,
    nama_unit: c.namaUnit,
    sif: c.sif,
    petugas_pj: c.petugasPj,
    pasien_awal: c.pasienAwal,
    pasien_masuk: c.pasienMasuk,
    pindah_masuk: c.pindahMasuk,
    keluar_hidup_pindah: c.keluarHidupPindah,
    pulang_aps: c.pulangAps,
    dirujuk: c.dirujuk,
    meninggal_kurang48: c.meninggalKurang48,
    meninggal_lebih48: c.meninggalLebih48,
    pasien_sisa_akhir: c.pasienSisaAkhir,
    jml_pasien_ventilator: c.jmlPasienVentilator,
    jml_perawat_jaga: c.jmlPerawatJaga,
    status_rasio_perawat: c.statusRasioPerawat,
    status_konfirmasi: c.statusKonfirmasi,
    catatan_operan: c.catatanOperan,
    timestamp_konfirmasi: c.timestampKonfirmasi || new Date().toISOString(),
  };
}

function mapSkp(row: Record<string, unknown>): IpiSkpLog {
  return {
    idLog: String(row.id_log || ''),
    tanggal: String(row.tanggal || '').slice(0, 10),
    periodeBulan: String(row.periode_bulan || '01'),
    periodeTriwulan: String(row.periode_triwulan || 'Q1') as IpiSkpLog['periodeTriwulan'],
    tahun: Number(row.tahun || new Date().getFullYear()),
    kodeUnit: String(row.kode_unit || 'ICU') as IpiUnitCode,
    sif: String(row.sif || 'SIF 1') as ShiftCode,
    skp1Num: Number(row.skp1_num || 0),
    skp1Den: Number(row.skp1_den || 0),
    skp2Num: Number(row.skp2_num || 0),
    skp2Den: Number(row.skp2_den || 0),
    skp3Num: Number(row.skp3_num || 0),
    skp3Den: Number(row.skp3_den || 0),
    skp4Num: Number(row.skp4_num || 0),
    skp4Den: Number(row.skp4_den || 0),
    skp5Num: Number(row.skp5_num || 0),
    skp5Den: Number(row.skp5_den || 0),
    skp6Num: Number(row.skp6_num || 0),
    skp6Den: Number(row.skp6_den || 0),
    petugasInput: String(row.petugas_input || ''),
  };
}

function skpToDb(s: IpiSkpLog) {
  return {
    id_log: s.idLog,
    tanggal: s.tanggal.slice(0, 10),
    periode_bulan: s.periodeBulan,
    periode_triwulan: s.periodeTriwulan,
    tahun: s.tahun,
    kode_unit: s.kodeUnit,
    sif: s.sif,
    skp1_num: s.skp1Num,
    skp1_den: s.skp1Den,
    skp2_num: s.skp2Num,
    skp2_den: s.skp2Den,
    skp3_num: s.skp3Num,
    skp3_den: s.skp3Den,
    skp4_num: s.skp4Num,
    skp4_den: s.skp4Den,
    skp5_num: s.skp5Num,
    skp5_den: s.skp5Den,
    skp6_num: s.skp6Num,
    skp6_den: s.skp6Den,
    petugas_input: s.petugasInput,
  };
}

function mapLog(row: Record<string, unknown>): IpiLogRecord {
  return {
    idRecord: String(row.id_record || ''),
    timestamp: String(row.timestamp || ''),
    tipeRecord: String(row.tipe_record || 'KENDALA_RTL') as IpiLogRecord['tipeRecord'],
    periodeBulan: String(row.periode_bulan || '01'),
    tahun: Number(row.tahun || new Date().getFullYear()),
    kodeUnit: String(row.kode_unit || 'ALL') as IpiLogRecord['kodeUnit'],
    pembuat: String(row.pembuat || ''),
    judulAtauKategori: String(row.judul_atau_kategori || ''),
    detailDeskripsi: String(row.detail_deskripsi || ''),
    tindakLanjutAtauFormat: String(row.tindak_lanjut_atau_format || ''),
    statusTindakLanjut: String(row.status_tindak_lanjut || 'Dalam Proses'),
  };
}

function logToDb(l: IpiLogRecord) {
  return {
    id_record: l.idRecord,
    timestamp: l.timestamp || new Date().toISOString(),
    tipe_record: l.tipeRecord,
    periode_bulan: l.periodeBulan,
    tahun: l.tahun,
    kode_unit: l.kodeUnit,
    pembuat: l.pembuat,
    judul_atau_kategori: l.judulAtauKategori,
    detail_deskripsi: l.detailDeskripsi,
    tindak_lanjut_atau_format: l.tindakLanjutAtauFormat,
    status_tindak_lanjut: l.statusTindakLanjut,
  };
}

function mapRef(row: Record<string, unknown>): IpiRefItem {
  return {
    id: String(row.id || ''),
    kategori: String(row.kategori || 'DPJP') as IpiRefCategory,
    kode: String(row.kode || ''),
    nilai: String(row.nilai || ''),
    subInfo: String(row.sub_info || ''),
  };
}

function refToDb(r: IpiRefItem) {
  return {
    id: r.id,
    kategori: r.kategori,
    kode: r.kode,
    nilai: r.nilai,
    sub_info: r.subInfo || '',
  };
}

// ============================================================================
// LOCAL BROWSER FALLBACK STORAGE (BEFORE SQL MIGRATION IS EXECUTED)
// ============================================================================

function loadFallbackState(): IpiStateBundle {
  if (fallbackCache) return fallbackCache;
  try {
    const raw = window.localStorage.getItem(LOCAL_FALLBACK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as IpiStateBundle;
      if (Array.isArray(parsed.beds) && parsed.beds.length > 0) {
        fallbackCache = {
          beds: parsed.beds,
          episodes: (parsed.episodes || []).map((e) => normalizeIpiEpisode(e)),
          census: parsed.census || [],
          skpLogs: parsed.skpLogs || [],
          logs: parsed.logs || [],
          references: parsed.references || IPI_DEFAULT_REFERENCES.map((r) => ({ ...r })),
        };
        return fallbackCache;
      }
    }
  } catch {
    // ignore storage read error
  }
  fallbackCache = createInitialIpiSeed();
  saveFallbackState(fallbackCache);
  return fallbackCache;
}

function saveFallbackState(state: IpiStateBundle) {
  fallbackCache = state;
  try {
    window.localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(state));
  } catch {
    // ignore quota error
  }
}

// ============================================================================
// SHARED DOMAIN MUTATION BUILDERS (USED BY BOTH SUPABASE & FALLBACK MODES)
// ============================================================================

function buildNewEpisodeFromBody(
  body: Record<string, unknown>,
  bed: IpiBed,
  existingEpisodes: IpiEpisode[],
  user: UserProfile
): IpiEpisode {
  const tglMasuk = String(body.tglMasuk || getTodayWibIso()).slice(0, 10);
  const jamMasuk = String(body.jamMasuk || getCurrentWibTime()).slice(0, 5);
  const tglLahir = String(body.tanggalLahir || '');
  const usia = calcIpiUsia(tglLahir, bed.kodeUnit, tglMasuk);
  const noRm = String(body.noRm || '').trim();
  const readm = detectIpiReadmission(existingEpisodes, noRm, bed.kodeUnit, tglMasuk, jamMasuk);

  const isNeo = bed.kodeUnit === 'NICU' || bed.kodeUnit === 'PERINA';
  const beratGram =
    isNeo && body.beratLahirGram !== undefined && body.beratLahirGram !== null && body.beratLahirGram !== ''
      ? Number(body.beratLahirGram)
      : null;
  const katBbl = isNeo && beratGram ? calcIpiKategoriBbl(beratGram) : 'N/A';

  const apgarParsed = isNeo
    ? parseIpiApgarScores({
        apgarMenit1:
          body.apgarMenit1 !== undefined && body.apgarMenit1 !== null && body.apgarMenit1 !== ''
            ? Number(body.apgarMenit1)
            : null,
        apgarMenit5:
          body.apgarMenit5 !== undefined && body.apgarMenit5 !== null && body.apgarMenit5 !== ''
            ? Number(body.apgarMenit5)
            : null,
        apgar15: String(body.apgar15 || ''),
      })
    : { m1: null, m5: null };

  const apgarStr =
    isNeo && (apgarParsed.m1 !== null || apgarParsed.m5 !== null)
      ? `${apgarParsed.m1 ?? '-'}/${apgarParsed.m5 ?? '-'}`
      : isNeo
        ? String(body.apgar15 || 'N/A')
        : 'N/A';

  const alat = String(body.alatBantuNapas || 'Tanpa Alat');
  const pakaiVent = alat === 'Ventilator Mekanik';
  const tglMulaiVent = pakaiVent ? String(body.tglMulaiVentilator || tglMasuk).slice(0, 10) : '';
  const risikoJatuh = String(body.risikoJatuh || (bed.kodeUnit === 'ICU' || bed.kodeUnit === 'PICU' ? 'Tinggi' : 'Sedang'));
  const surveilansPpi = String(body.surveilansPpi || 'Tidak Ada');

  return normalizeIpiEpisode({
    idEpisode: `IPI-${tglMasuk.slice(0, 4)}-${Date.now().toString(36).toUpperCase().slice(-5)}`,
    timestampInput: new Date().toISOString(),
    periodeBulan: tglMasuk.slice(5, 7),
    periodeTriwulan: toIpiQuarter(tglMasuk.slice(5, 7)),
    tahun: Number(tglMasuk.slice(0, 4)),
    sifMasuk: (body.sifMasuk as ShiftCode) || detectSifFromJam(jamMasuk),
    petugasInput: user.namaLengkap,
    kodeUnit: bed.kodeUnit,
    namaUnit: bed.namaUnit,
    idBed: bed.idBed,
    noBed: bed.noBed,
    tipeBed: bed.tipeBed,
    statusRawat: 'DIRAWAT',
    noRm,
    namaPasien: String(body.namaPasien || '').trim(),
    nik: String(body.nik || '').trim(),
    jenisKelamin: body.jenisKelamin === 'P' ? 'P' : 'L',
    tanggalLahir: tglLahir,
    usiaTeks: usia.usiaTeks,
    kategoriUsia: usia.kategoriUsia,
    jenisJaminan: String(body.jenisJaminan || 'BPJS Kesehatan'),
    asalMasuk: String(body.asalMasuk || 'IGD'),
    tglMasuk,
    jamMasuk,
    dpjpUtama: String(body.dpjpUtama || ''),
    dpjpKonsulen: String(body.dpjpKonsulen || ''),
    kodeIcd10: String(body.kodeIcd10 || ''),
    diagnosisMasuk: String(body.diagnosisMasuk || ''),
    diagnosisKeluar: '',
    alatBantuNapas: alat,
    tglMulaiVentilator: tglMulaiVent,
    tglLepasVentilator: '',
    totalHariVentilator: pakaiVent ? calcIpiDaysBetween(tglMulaiVent, getTodayWibIso()) : 0,
    pakaiInkubator: Boolean(body.pakaiInkubator),
    pakaiMonitor: body.pakaiMonitor !== false,
    kriteriaPrioritasIcu: bed.kodeUnit === 'ICU' ? String(body.kriteriaPrioritasIcu || 'Prioritas 1') : 'N/A',
    skorApacheSofa: bed.kodeUnit === 'ICU' ? String(body.skorApacheSofa || '') : 'N/A',
    isReadmissionIcu72j:
      bed.kodeUnit === 'ICU' && readm.isReadmission && body.konfirmasiKasusSama !== false,
    jamSejakKeluarSebelumnya: readm.isReadmission ? readm.jamSelisih : null,
    kejadianJatuhCacat: Boolean(body.kejadianJatuhCacat),
    kondisiPindahRanap: 'N/A',
    isReadmissionPicu48j:
      bed.kodeUnit === 'PICU' && readm.isReadmission && body.konfirmasiKasusSama !== false,
    alasanMasukKembali: String(body.alasanMasukKembali || '').trim(),
    dpjpSebelumnya:
      String(body.dpjpSebelumnya || '').trim() ||
      (readm.isReadmission && body.konfirmasiKasusSama !== false ? readm.dpjpSebelumnya || '' : ''),
    beratLahirGram: beratGram,
    kategoriBbl: katBbl,
    keteranganBbl: isNeo ? String(body.keteranganBbl || katBbl) : 'N/A',
    statusPenangananBblr: isNeo ? String(body.statusPenangananBblr || 'N/A') : 'N/A',
    kriteriaInklusiBblr: isNeo ? String(body.kriteriaInklusiBblr || 'N/A') : 'N/A',
    usiaGestasiMinggu: isNeo ? String(body.usiaGestasiMinggu || '') : 'N/A',
    apgarMenit1: apgarParsed.m1,
    kriteriaAsfiksiaApgar: isNeo
      ? String(body.kriteriaAsfiksiaApgar || (apgarParsed.m1 !== null ? (apgarParsed.m1 < 7 ? 'Iya' : 'Tidak') : 'N/A'))
      : 'N/A',
    terpasangAlatNapasAsf: isNeo ? String(body.terpasangAlatNapasAsf || 'N/A') : 'N/A',
    apgarMenit5: apgarParsed.m5,
    kriteriaInklusiAsfiksia: isNeo ? String(body.kriteriaInklusiAsfiksia || 'N/A') : 'N/A',
    apgar15: apgarStr,
    tempatLahir: isNeo ? String(body.tempatLahir || 'Dalam RSUD') : 'N/A',
    eksklusiKongenitalFatal: isNeo ? Boolean(body.eksklusiKongenitalFatal) : false,
    kasusAsfiksia: isNeo ? String(body.kasusAsfiksia || 'Tidak') : 'N/A',
    outcomeAsfiksia: isNeo ? String(body.outcomeAsfiksia || 'N/A') : 'N/A',
    pelaksanaanImd1Jam: bed.kodeUnit === 'PERINA' ? String(body.pelaksanaanImd1Jam || 'Ya') : 'N/A',
    pelaksanaanPmk: bed.kodeUnit === 'PERINA' ? String(body.pelaksanaanPmk || 'Eksklusi') : 'N/A',
    edukasiAsiEksklusif: bed.kodeUnit === 'PERINA' ? String(body.edukasiAsiEksklusif || 'Ya') : 'N/A',
    risikoJatuh,
    upayaCegahJatuh: String(body.upayaCegahJatuh || (risikoJatuh === 'Tinggi' ? 'Patuh' : 'N/A')),
    identifikasiPasien: String(body.identifikasiPasien || 'Patuh'),
    jenisInsiden: String(body.jenisInsiden || 'Tidak Cedera'),
    sasaranKeselamatan: String(body.sasaranKeselamatan || 'Tidak Ada'),
    statusInfeksius: String(body.statusInfeksius || 'Non Infeksius'),
    surveilansPpi,
    tglKeluar: '',
    jamKeluar: '',
    caraKeluar: '',
    unitTujuanPindah: '',
    kategoriMeninggal: '',
    lamaDirawatLos: 0,
    kejadianVapHais: Boolean(body.kejadianVapHais || surveilansPpi === 'Ventilator Acquired Pneumonia'),
    catatanKlinis: String(body.catatanKlinis || ''),
  });
}

function applyEpisodeFullUpdate(prev: IpiEpisode, body: Record<string, unknown>): IpiEpisode {
  const isNeo = prev.kodeUnit === 'NICU' || prev.kodeUnit === 'PERINA';
  const tglMasuk = body.tglMasuk ? String(body.tglMasuk).slice(0, 10) : prev.tglMasuk;
  const jamMasuk = body.jamMasuk !== undefined ? String(body.jamMasuk).slice(0, 5) : prev.jamMasuk;
  const tanggalLahir = body.tanggalLahir !== undefined ? String(body.tanggalLahir).slice(0, 10) : prev.tanggalLahir;
  const usia = calcIpiUsia(tanggalLahir, prev.kodeUnit, tglMasuk);

  const beratGram =
    body.beratLahirGram !== undefined
      ? body.beratLahirGram === '' || body.beratLahirGram === null
        ? null
        : Number(body.beratLahirGram)
      : prev.beratLahirGram;
  const katBbl = isNeo && beratGram ? calcIpiKategoriBbl(beratGram) : prev.kategoriBbl;

  const apgarParsed = isNeo
    ? parseIpiApgarScores({
        apgarMenit1:
          body.apgarMenit1 !== undefined
            ? body.apgarMenit1 === '' || body.apgarMenit1 === null
              ? null
              : Number(body.apgarMenit1)
            : prev.apgarMenit1,
        apgarMenit5:
          body.apgarMenit5 !== undefined
            ? body.apgarMenit5 === '' || body.apgarMenit5 === null
              ? null
              : Number(body.apgarMenit5)
            : prev.apgarMenit5,
        apgar15: body.apgar15 !== undefined ? String(body.apgar15) : prev.apgar15,
      })
    : { m1: null, m5: null };

  const apgarStr =
    isNeo && (apgarParsed.m1 !== null || apgarParsed.m5 !== null)
      ? `${apgarParsed.m1 ?? '-'}/${apgarParsed.m5 ?? '-'}`
      : isNeo
        ? String(body.apgar15 ?? prev.apgar15 ?? 'N/A')
        : 'N/A';

  const alat = body.alatBantuNapas !== undefined ? String(body.alatBantuNapas) : prev.alatBantuNapas;
  const tglMulaiVent =
    body.tglMulaiVentilator !== undefined
      ? String(body.tglMulaiVentilator).slice(0, 10)
      : alat === 'Ventilator Mekanik' && !prev.tglMulaiVentilator
        ? tglMasuk
        : prev.tglMulaiVentilator;
  const tglLepasVent =
    body.tglLepasVentilator !== undefined ? String(body.tglLepasVentilator).slice(0, 10) : prev.tglLepasVentilator;

  const tglKeluar = body.tglKeluar !== undefined ? String(body.tglKeluar).slice(0, 10) : prev.tglKeluar;
  const jamKeluar = body.jamKeluar !== undefined ? String(body.jamKeluar).slice(0, 5) : prev.jamKeluar;
  const caraKeluar = body.caraKeluar !== undefined ? String(body.caraKeluar) : prev.caraKeluar;
  const isCompleted = prev.statusRawat !== 'DIRAWAT' || Boolean(tglKeluar && caraKeluar);

  let nextStatus: IpiCareStatus = prev.statusRawat;
  if (isCompleted && caraKeluar) {
    if (caraKeluar.includes('Meninggal')) nextStatus = 'MENINGGAL';
    else if (caraKeluar.includes('Rujuk') || caraKeluar.includes('Dirujuk')) nextStatus = 'DIRUJUK';
    else if (caraKeluar === 'Pindah Ruang Rawat Inap') nextStatus = 'PINDAH_RANAP';
    else if (caraKeluar.includes('Pindah')) nextStatus = 'PINDAH_UNIT';
    else nextStatus = 'PULANG';
  }

  let totalVent = prev.totalHariVentilator;
  if (tglMulaiVent) {
    totalVent = calcIpiDaysBetween(tglMulaiVent, tglLepasVent || tglKeluar || getTodayWibIso());
  } else if (alat !== 'Ventilator Mekanik') {
    totalVent = 0;
  }

  const lamaDirawatLos = isCompleted && tglKeluar ? calcIpiDaysBetween(tglMasuk, tglKeluar) : prev.lamaDirawatLos;
  const surveilansPpi = body.surveilansPpi !== undefined ? String(body.surveilansPpi) : prev.surveilansPpi;
  const risikoJatuh = body.risikoJatuh !== undefined ? String(body.risikoJatuh) : prev.risikoJatuh;

  return normalizeIpiEpisode({
    ...prev,
    periodeBulan: tglMasuk.slice(5, 7),
    periodeTriwulan: toIpiQuarter(tglMasuk.slice(5, 7)),
    tahun: Number(tglMasuk.slice(0, 4)),
    sifMasuk: (body.sifMasuk as ShiftCode) || prev.sifMasuk || detectSifFromJam(jamMasuk),
    statusRawat: nextStatus,
    noRm: body.noRm !== undefined ? String(body.noRm).trim() : prev.noRm,
    namaPasien: body.namaPasien !== undefined ? String(body.namaPasien).trim() : prev.namaPasien,
    nik: body.nik !== undefined ? String(body.nik).trim() : prev.nik,
    jenisKelamin: body.jenisKelamin !== undefined ? (body.jenisKelamin === 'P' ? 'P' : 'L') : prev.jenisKelamin,
    tanggalLahir,
    usiaTeks: usia.usiaTeks,
    kategoriUsia: usia.kategoriUsia,
    jenisJaminan: body.jenisJaminan !== undefined ? String(body.jenisJaminan) : prev.jenisJaminan,
    asalMasuk: body.asalMasuk !== undefined ? String(body.asalMasuk) : prev.asalMasuk,
    tglMasuk,
    jamMasuk,
    dpjpUtama: body.dpjpUtama !== undefined ? String(body.dpjpUtama) : prev.dpjpUtama,
    dpjpKonsulen: body.dpjpKonsulen !== undefined ? String(body.dpjpKonsulen) : prev.dpjpKonsulen,
    kodeIcd10: body.kodeIcd10 !== undefined ? String(body.kodeIcd10) : prev.kodeIcd10,
    diagnosisMasuk: body.diagnosisMasuk !== undefined ? String(body.diagnosisMasuk) : prev.diagnosisMasuk,
    diagnosisKeluar: body.diagnosisKeluar !== undefined ? String(body.diagnosisKeluar) : prev.diagnosisKeluar,
    alatBantuNapas: alat,
    tglMulaiVentilator: tglMulaiVent,
    tglLepasVentilator: tglLepasVent,
    totalHariVentilator: totalVent,
    pakaiInkubator: body.pakaiInkubator !== undefined ? Boolean(body.pakaiInkubator) : prev.pakaiInkubator,
    pakaiMonitor: body.pakaiMonitor !== undefined ? Boolean(body.pakaiMonitor) : prev.pakaiMonitor,
    kriteriaPrioritasIcu:
      body.kriteriaPrioritasIcu !== undefined ? String(body.kriteriaPrioritasIcu) : prev.kriteriaPrioritasIcu,
    skorApacheSofa: body.skorApacheSofa !== undefined ? String(body.skorApacheSofa) : prev.skorApacheSofa,
    isReadmissionIcu72j:
      body.isReadmissionIcu72j !== undefined
        ? Boolean(body.isReadmissionIcu72j)
        : prev.isReadmissionIcu72j,
    kejadianJatuhCacat:
      body.kejadianJatuhCacat !== undefined ? Boolean(body.kejadianJatuhCacat) : prev.kejadianJatuhCacat,
    kondisiPindahRanap: body.kondisiPindahRanap !== undefined ? String(body.kondisiPindahRanap) : prev.kondisiPindahRanap,
    isReadmissionPicu48j:
      body.isReadmissionPicu48j !== undefined
        ? Boolean(body.isReadmissionPicu48j)
        : prev.isReadmissionPicu48j,
    alasanMasukKembali:
      body.alasanMasukKembali !== undefined ? String(body.alasanMasukKembali).trim() : prev.alasanMasukKembali,
    dpjpSebelumnya:
      body.dpjpSebelumnya !== undefined ? String(body.dpjpSebelumnya).trim() : prev.dpjpSebelumnya,
    beratLahirGram: beratGram,
    kategoriBbl: katBbl,
    keteranganBbl: body.keteranganBbl !== undefined ? String(body.keteranganBbl) : katBbl,
    statusPenangananBblr:
      body.statusPenangananBblr !== undefined ? String(body.statusPenangananBblr) : prev.statusPenangananBblr,
    kriteriaInklusiBblr:
      body.kriteriaInklusiBblr !== undefined ? String(body.kriteriaInklusiBblr) : prev.kriteriaInklusiBblr,
    usiaGestasiMinggu: body.usiaGestasiMinggu !== undefined ? String(body.usiaGestasiMinggu) : prev.usiaGestasiMinggu,
    apgarMenit1: apgarParsed.m1,
    kriteriaAsfiksiaApgar:
      body.kriteriaAsfiksiaApgar !== undefined ? String(body.kriteriaAsfiksiaApgar) : prev.kriteriaAsfiksiaApgar,
    terpasangAlatNapasAsf:
      body.terpasangAlatNapasAsf !== undefined ? String(body.terpasangAlatNapasAsf) : prev.terpasangAlatNapasAsf,
    apgarMenit5: apgarParsed.m5,
    kriteriaInklusiAsfiksia:
      body.kriteriaInklusiAsfiksia !== undefined ? String(body.kriteriaInklusiAsfiksia) : prev.kriteriaInklusiAsfiksia,
    apgar15: apgarStr,
    tempatLahir: body.tempatLahir !== undefined ? String(body.tempatLahir) : prev.tempatLahir,
    eksklusiKongenitalFatal:
      body.eksklusiKongenitalFatal !== undefined ? Boolean(body.eksklusiKongenitalFatal) : prev.eksklusiKongenitalFatal,
    kasusAsfiksia: body.kasusAsfiksia !== undefined ? String(body.kasusAsfiksia) : prev.kasusAsfiksia,
    outcomeAsfiksia: body.outcomeAsfiksia !== undefined ? String(body.outcomeAsfiksia) : prev.outcomeAsfiksia,
    pelaksanaanImd1Jam: body.pelaksanaanImd1Jam !== undefined ? String(body.pelaksanaanImd1Jam) : prev.pelaksanaanImd1Jam,
    pelaksanaanPmk: body.pelaksanaanPmk !== undefined ? String(body.pelaksanaanPmk) : prev.pelaksanaanPmk,
    edukasiAsiEksklusif:
      body.edukasiAsiEksklusif !== undefined ? String(body.edukasiAsiEksklusif) : prev.edukasiAsiEksklusif,
    risikoJatuh,
    upayaCegahJatuh: body.upayaCegahJatuh !== undefined ? String(body.upayaCegahJatuh) : prev.upayaCegahJatuh,
    identifikasiPasien: body.identifikasiPasien !== undefined ? String(body.identifikasiPasien) : prev.identifikasiPasien,
    jenisInsiden: body.jenisInsiden !== undefined ? String(body.jenisInsiden) : prev.jenisInsiden,
    sasaranKeselamatan: body.sasaranKeselamatan !== undefined ? String(body.sasaranKeselamatan) : prev.sasaranKeselamatan,
    statusInfeksius: body.statusInfeksius !== undefined ? String(body.statusInfeksius) : prev.statusInfeksius,
    surveilansPpi,
    tglKeluar,
    jamKeluar,
    caraKeluar,
    unitTujuanPindah: body.unitTujuanPindah !== undefined ? String(body.unitTujuanPindah) : prev.unitTujuanPindah,
    kategoriMeninggal:
      body.kategoriMeninggal !== undefined
        ? String(body.kategoriMeninggal)
        : caraKeluar === 'Meninggal < 48 Jam'
          ? '<48 Jam'
          : caraKeluar === 'Meninggal >= 48 Jam'
            ? '>=48 Jam'
            : prev.kategoriMeninggal,
    lamaDirawatLos,
    kejadianVapHais:
      body.kejadianVapHais !== undefined
        ? Boolean(body.kejadianVapHais)
        : surveilansPpi === 'Ventilator Acquired Pneumonia',
    catatanKlinis: body.catatanKlinis !== undefined ? String(body.catatanKlinis) : prev.catatanKlinis,
  });
}

function buildDischargeEpisode(prev: IpiEpisode, body: Record<string, unknown>): IpiEpisode {
  const tglKeluar = String(body.tglKeluar || getTodayWibIso()).slice(0, 10);
  const jamKeluar = String(body.jamKeluar || getCurrentWibTime()).slice(0, 5);
  const caraKeluar = String(body.caraKeluar || 'Pulang Sembuh / Perbaikan');
  const los = calcIpiDaysBetween(prev.tglMasuk, tglKeluar);

  let statusRawat: IpiCareStatus = 'PULANG';
  if (caraKeluar.includes('Meninggal')) statusRawat = 'MENINGGAL';
  else if (caraKeluar.includes('Rujuk') || caraKeluar.includes('Dirujuk')) statusRawat = 'DIRUJUK';
  else if (caraKeluar === 'Pindah Ruang Rawat Inap') statusRawat = 'PINDAH_RANAP';
  else if (caraKeluar.includes('Pindah')) statusRawat = 'PINDAH_UNIT';

  let tglLepasVent = prev.tglLepasVentilator;
  let totalVent = prev.totalHariVentilator;
  if (prev.tglMulaiVentilator && !tglLepasVent) {
    tglLepasVent = tglKeluar;
    totalVent = calcIpiDaysBetween(prev.tglMulaiVentilator, tglLepasVent);
  }

  return normalizeIpiEpisode({
    ...prev,
    statusRawat,
    tglKeluar,
    jamKeluar,
    caraKeluar,
    diagnosisKeluar: String(body.diagnosisKeluar || prev.diagnosisMasuk),
    unitTujuanPindah: String(body.unitTujuanPindah || (caraKeluar === 'Pindah Ruang Rawat Inap' ? 'Ruang Rawat Inap' : '')),
    kategoriMeninggal:
      caraKeluar === 'Meninggal < 48 Jam'
        ? '<48 Jam'
        : caraKeluar === 'Meninggal >= 48 Jam'
          ? '>=48 Jam'
          : String(body.kategoriMeninggal || ''),
    lamaDirawatLos: los,
    tglLepasVentilator: tglLepasVent,
    totalHariVentilator: totalVent,
    kondisiPindahRanap: body.kondisiPindahRanap !== undefined ? String(body.kondisiPindahRanap) : prev.kondisiPindahRanap,
    outcomeAsfiksia: body.outcomeAsfiksia !== undefined ? String(body.outcomeAsfiksia) : prev.outcomeAsfiksia,
    statusPenangananBblr:
      body.statusPenangananBblr !== undefined ? String(body.statusPenangananBblr) : prev.statusPenangananBblr,
    kriteriaInklusiBblr:
      body.kriteriaInklusiBblr !== undefined ? String(body.kriteriaInklusiBblr) : prev.kriteriaInklusiBblr,
    kriteriaInklusiAsfiksia:
      body.kriteriaInklusiAsfiksia !== undefined ? String(body.kriteriaInklusiAsfiksia) : prev.kriteriaInklusiAsfiksia,
    pelaksanaanImd1Jam: body.pelaksanaanImd1Jam !== undefined ? String(body.pelaksanaanImd1Jam) : prev.pelaksanaanImd1Jam,
    pelaksanaanPmk: body.pelaksanaanPmk !== undefined ? String(body.pelaksanaanPmk) : prev.pelaksanaanPmk,
    edukasiAsiEksklusif:
      body.edukasiAsiEksklusif !== undefined ? String(body.edukasiAsiEksklusif) : prev.edukasiAsiEksklusif,
    kejadianJatuhCacat:
      body.kejadianJatuhCacat !== undefined ? Boolean(body.kejadianJatuhCacat) : prev.kejadianJatuhCacat,
    kejadianVapHais: body.kejadianVapHais !== undefined ? Boolean(body.kejadianVapHais) : prev.kejadianVapHais,
    catatanKlinis: body.catatanKlinis !== undefined ? String(body.catatanKlinis) : prev.catatanKlinis,
  });
}

function buildMutasiPair(
  oldEp: IpiEpisode,
  targetBed: IpiBed,
  body: Record<string, unknown>,
  user: UserProfile
): { closedOld: IpiEpisode; newEp: IpiEpisode } {
  const tglMutasi = String(body.tglMutasi || getTodayWibIso()).slice(0, 10);
  const jamMutasi = String(body.jamMutasi || getCurrentWibTime()).slice(0, 5);
  const losOld = calcIpiDaysBetween(oldEp.tglMasuk, tglMutasi);

  const tglLepasVentOld = oldEp.tglMulaiVentilator && !oldEp.tglLepasVentilator ? tglMutasi : oldEp.tglLepasVentilator;
  const totalVentOld = oldEp.tglMulaiVentilator
    ? calcIpiDaysBetween(oldEp.tglMulaiVentilator, tglLepasVentOld || tglMutasi)
    : oldEp.totalHariVentilator;

  const closedOld = normalizeIpiEpisode({
    ...oldEp,
    statusRawat: 'PINDAH_UNIT',
    tglKeluar: tglMutasi,
    jamKeluar: jamMutasi,
    caraKeluar: `Mutasi ke ${targetBed.kodeUnit} (${targetBed.noBed})`,
    unitTujuanPindah: targetBed.kodeUnit,
    diagnosisKeluar: String(body.diagnosisKeluar || oldEp.diagnosisMasuk),
    lamaDirawatLos: losOld,
    tglLepasVentilator: tglLepasVentOld,
    totalHariVentilator: totalVentOld,
    outcomeAsfiksia: body.outcomeAsfiksia !== undefined ? String(body.outcomeAsfiksia) : oldEp.outcomeAsfiksia,
    statusPenangananBblr:
      body.statusPenangananBblr !== undefined ? String(body.statusPenangananBblr) : oldEp.statusPenangananBblr,
    catatanKlinis: body.catatanMutasi
      ? `${oldEp.catatanKlinis ? `${oldEp.catatanKlinis} | ` : ''}Mutasi: ${String(body.catatanMutasi)}`
      : oldEp.catatanKlinis,
  });

  const alatBaru = String(body.alatBantuNapas || (targetBed.kodeUnit === 'PERINA' ? 'Tanpa Alat' : oldEp.alatBantuNapas));
  const pakaiVentBaru = alatBaru === 'Ventilator Mekanik';
  const isNeoTarget = targetBed.kodeUnit === 'NICU' || targetBed.kodeUnit === 'PERINA';
  const usia = calcIpiUsia(oldEp.tanggalLahir, targetBed.kodeUnit, tglMutasi);

  const newEp = normalizeIpiEpisode({
    ...oldEp,
    idEpisode: `IPI-${tglMutasi.slice(0, 4)}-${Date.now().toString(36).toUpperCase().slice(-5)}M`,
    timestampInput: new Date().toISOString(),
    periodeBulan: tglMutasi.slice(5, 7),
    periodeTriwulan: toIpiQuarter(tglMutasi.slice(5, 7)),
    tahun: Number(tglMutasi.slice(0, 4)),
    sifMasuk: detectSifFromJam(jamMutasi),
    petugasInput: user.namaLengkap,
    kodeUnit: targetBed.kodeUnit,
    namaUnit: targetBed.namaUnit,
    idBed: targetBed.idBed,
    noBed: targetBed.noBed,
    tipeBed: targetBed.tipeBed,
    statusRawat: 'DIRAWAT',
    usiaTeks: usia.usiaTeks,
    kategoriUsia: usia.kategoriUsia,
    asalMasuk: `${oldEp.kodeUnit} (Mutasi Internal)`,
    tglMasuk: tglMutasi,
    jamMasuk: jamMutasi,
    dpjpUtama: String(body.dpjpUtama || oldEp.dpjpUtama),
    diagnosisMasuk: String(body.diagnosisMasuk || oldEp.diagnosisKeluar || oldEp.diagnosisMasuk),
    diagnosisKeluar: '',
    alatBantuNapas: alatBaru,
    tglMulaiVentilator: pakaiVentBaru ? tglMutasi : '',
    tglLepasVentilator: '',
    totalHariVentilator: pakaiVentBaru ? 1 : 0,
    pakaiInkubator: body.pakaiInkubator !== undefined ? Boolean(body.pakaiInkubator) : targetBed.kodeUnit === 'NICU',
    pakaiMonitor: body.pakaiMonitor !== undefined ? Boolean(body.pakaiMonitor) : true,
    pelaksanaanImd1Jam: targetBed.kodeUnit === 'PERINA' ? (oldEp.pelaksanaanImd1Jam === 'N/A' ? 'Eksklusi' : oldEp.pelaksanaanImd1Jam) : isNeoTarget ? oldEp.pelaksanaanImd1Jam : 'N/A',
    pelaksanaanPmk: targetBed.kodeUnit === 'PERINA' ? (oldEp.pelaksanaanPmk === 'N/A' ? 'Ya' : oldEp.pelaksanaanPmk) : isNeoTarget ? oldEp.pelaksanaanPmk : 'N/A',
    edukasiAsiEksklusif: targetBed.kodeUnit === 'PERINA' ? (oldEp.edukasiAsiEksklusif === 'N/A' ? 'Ya' : oldEp.edukasiAsiEksklusif) : isNeoTarget ? oldEp.edukasiAsiEksklusif : 'N/A',
    tglKeluar: '',
    jamKeluar: '',
    caraKeluar: '',
    unitTujuanPindah: '',
    kategoriMeninggal: '',
    lamaDirawatLos: 0,
    isReadmissionIcu72j: false,
    isReadmissionPicu48j: false,
    jamSejakKeluarSebelumnya: null,
    alasanMasukKembali: '',
    dpjpSebelumnya: '',
    catatanKlinis: String(body.catatanMutasi || `Mutasi lanjutan dari ${oldEp.kodeUnit} (${oldEp.noBed}).`),
    parentEpisodeId: oldEp.idEpisode,
  });

  return { closedOld, newEp };
}

// ============================================================================
// SUPABASE LIVE SEED & FETCH HELPERS
// ============================================================================

async function seedSupabaseIpiTables(
  forceOverwrite = false,
  user: UserProfile | null = null
): Promise<IpiStateBundle> {
  const sb = requireClient();
  const seed = createInitialIpiSeed();

  if (forceOverwrite) {
    // Delete dependent tables first
    await sb.from('ipi_episodes').delete().neq('id_episode', '');
    await sb.from('ipi_shift_census').delete().neq('id_sensus', '');
    await sb.from('ipi_skp_logs').delete().neq('id_log', '');
    await sb.from('ipi_logs').delete().neq('id_record', '');
    if (!user || canManageIpiMaster(user)) {
      await sb.from('ipi_references').delete().neq('id', '');
    }
    await sb.from('ipi_beds').delete().neq('id_bed', '');
  }

  const { error: bedErr } = await sb.from('ipi_beds').upsert(seed.beds.map(bedToDb), { onConflict: 'id_bed' });
  if (bedErr) throw bedErr;

  // Master references write is restricted to Admin/Kepala Unit; merge defaults safely if skipped
  if (!user || canManageIpiMaster(user)) {
    const { error: refErr } = await sb.from('ipi_references').upsert(seed.references.map(refToDb), { onConflict: 'id' });
    if (refErr && String(refErr.code || '') !== '42501') {
      throw refErr;
    }
  }

  const { error: epErr } = await sb.from('ipi_episodes').upsert(seed.episodes.map(episodeToDb), { onConflict: 'id_episode' });
  if (epErr) throw epErr;

  const { error: cenErr } = await sb.from('ipi_shift_census').upsert(seed.census.map(censusToDb), { onConflict: 'id_sensus' });
  if (cenErr) throw cenErr;

  const { error: skpErr } = await sb.from('ipi_skp_logs').upsert(seed.skpLogs.map(skpToDb), { onConflict: 'id_log' });
  if (skpErr) throw skpErr;

  const { error: logErr } = await sb.from('ipi_logs').upsert(seed.logs.map(logToDb), { onConflict: 'id_record' });
  if (logErr) throw logErr;

  try {
    window.localStorage.setItem(SEEDED_SB_KEY, '1');
  } catch {
    // ignore storage errors
  }

  return seed;
}

function mergeDefaultReferences(existing: IpiRefItem[]): IpiRefItem[] {
  const byId = new Map<string, IpiRefItem>();
  IPI_DEFAULT_REFERENCES.forEach((r) => byId.set(r.id, { ...r }));
  existing.forEach((r) => byId.set(r.id, r));
  return Array.from(byId.values());
}

async function fetchSupabaseIpiState(user: UserProfile | null = null): Promise<IpiStateBundle> {
  const sb = requireClient();
  const [bedsRes, epRes, cenRes, skpRes, logRes, refRes] = await Promise.all([
    sb.from('ipi_beds').select('*').order('kode_unit', { ascending: true }).order('no_bed', { ascending: true }),
    sb.from('ipi_episodes').select('*').order('tgl_masuk', { ascending: false }).order('timestamp_input', { ascending: false }),
    sb.from('ipi_shift_census').select('*').order('tanggal', { ascending: false }),
    sb.from('ipi_skp_logs').select('*').order('tanggal', { ascending: false }),
    sb.from('ipi_logs').select('*').order('timestamp', { ascending: false }),
    sb.from('ipi_references').select('*').order('kategori', { ascending: true }).order('kode', { ascending: true }),
  ]);

  const firstErr = bedsRes.error || epRes.error || cenRes.error || skpRes.error || logRes.error || refRes.error;
  if (firstErr) throw firstErr;

  const beds = ((bedsRes.data || []) as Record<string, unknown>[]).map(mapBed);
  const episodes = ((epRes.data || []) as Record<string, unknown>[]).map(mapEpisode);
  const census = ((cenRes.data || []) as Record<string, unknown>[]).map(mapCensus);
  const skpLogs = ((skpRes.data || []) as Record<string, unknown>[]).map(mapSkp);
  const logs = ((logRes.data || []) as Record<string, unknown>[]).map(mapLog);
  const references = mergeDefaultReferences(((refRes.data || []) as Record<string, unknown>[]).map(mapRef));

  // Auto-seed once when Supabase tables are freshly migrated and completely empty
  let alreadySeeded = false;
  try {
    alreadySeeded = window.localStorage.getItem(SEEDED_SB_KEY) === '1';
  } catch {
    alreadySeeded = false;
  }

  const isBrandNewEmpty =
    beds.length === 0 ||
    (!alreadySeeded && episodes.length === 0 && census.length === 0 && skpLogs.length === 0 && logs.length === 0);

  if (isBrandNewEmpty) {
    return seedSupabaseIpiTables(false, user);
  }

  return { beds, episodes, census, skpLogs, logs, references };
}

// ============================================================================
// PUBLIC ZERO-PII TV ENDPOINT (SLIDE KE-3 LAYAR TV TERPADU)
// ============================================================================

export async function fetchPublicIpiTvSupabase(): Promise<IpiPublicTvPayload> {
  try {
    const sb = requireClient();
    const { data, error } = await sb.rpc('get_ipi_public_tv');
    if (error) {
      if (isMissingRelationOrRpc(error)) {
        const local = loadFallbackState();
        return buildIpiPublicTvPayload(local.beds, local.episodes, local.references);
      }
      throw new Error(error.message);
    }

    const payload = (data || {}) as {
      updatedAt?: string;
      hcuActive?: boolean;
      beds?: Array<Partial<IpiBed>>;
      equipmentUsed?: Record<string, number>;
      equipmentTotals?: Array<{ kode: string; nilai: string; subInfo: string }>;
    };

    const beds: IpiBed[] = (payload.beds || []).map((b) => ({
      idBed: String(b.idBed || ''),
      kodeUnit: (b.kodeUnit || 'ICU') as IpiUnitCode,
      namaUnit: String(b.namaUnit || IPI_UNIT_LABELS[(b.kodeUnit || 'ICU') as IpiUnitCode] || ''),
      lantai: String(b.lantai || 'Lantai 3'),
      tipeBed: String(b.tipeBed || 'Reguler'),
      noBed: String(b.noBed || ''),
      isActive: b.isActive !== false,
      statusBed: (b.statusBed || 'READY') as IpiBedStatus,
      activeEpisodeId: '',
      catatanBed: '',
    }));

    const refMap: IpiRefItem[] =
      payload.equipmentTotals && payload.equipmentTotals.length > 0
        ? payload.equipmentTotals.map((t, i) => ({
            id: `RPC-ALAT-${i}`,
            kategori: 'ALAT_KRITIS',
            kode: t.kode,
            nilai: t.nilai,
            subInfo: t.subInfo || t.kode,
          }))
        : IPI_DEFAULT_REFERENCES.filter((r) => r.kategori === 'ALAT_KRITIS');

    // Construct synthetic Zero-PII usage episodes solely for life-support counters (zero patient data)
    const used = payload.equipmentUsed || {};
    const ventUsed = Number(used.VENTILATOR || 0);
    const incUsed = Number(used.INCUBATOR || 0);
    const cpapUsed = Number(used.CPAP || 0);
    const monUsed = Number(used.MONITOR || 0);
    const maxCount = Math.max(ventUsed, incUsed, cpapUsed, monUsed, 0);
    const syntheticUsage: IpiEpisode[] = Array.from({ length: maxCount }, (_, idx) =>
      normalizeIpiEpisode({
        idEpisode: `TV-${idx}`,
        kodeUnit: 'ICU',
        statusRawat: 'DIRAWAT',
        alatBantuNapas: idx < ventUsed ? 'Ventilator Mekanik' : idx < ventUsed + cpapUsed ? 'CPAP' : 'Tanpa Alat',
        pakaiInkubator: idx < incUsed,
        pakaiMonitor: idx < monUsed,
      })
    );

    const built = buildIpiPublicTvPayload(beds, syntheticUsage, refMap);
    return {
      ...built,
      updatedAt: payload.updatedAt || built.updatedAt,
      hcuActive: payload.hcuActive ?? built.hcuActive,
    };
  } catch (err) {
    if (isMissingRelationOrRpc(err as { code?: string; message?: string })) {
      const local = loadFallbackState();
      return buildIpiPublicTvPayload(local.beds, local.episodes, local.references);
    }
    throw err;
  }
}

// ============================================================================
// LOCAL FALLBACK REQUEST HANDLER (FULL 18 ENDPOINTS)
// ============================================================================

function handleIpiLocalFallback<T>(
  rawPath: string,
  params: URLSearchParams,
  method: string,
  body: Record<string, unknown>,
  user: UserProfile
): T {
  const state = loadFallbackState();

  if (rawPath === '/api/ipi/bootstrap' && method === 'GET') {
    return toBundleResponse(state, true) as unknown as T;
  }

  if (rawPath === '/api/ipi/check-readmission' && method === 'GET') {
    const noRm = String(params.get('noRm') || '');
    const kodeUnit = String(params.get('kodeUnit') || 'ICU') as IpiUnitCode;
    const tglMasuk = String(params.get('tglMasuk') || getTodayWibIso());
    const jamMasuk = String(params.get('jamMasuk') || getCurrentWibTime());
    return detectIpiReadmission(state.episodes, noRm, kodeUnit, tglMasuk, jamMasuk) as unknown as T;
  }

  if (rawPath === '/api/ipi/episodes' && method === 'POST') {
    const idBed = String(body.idBed || '');
    const bed = state.beds.find((b) => b.idBed === idBed && b.isActive);
    if (!bed) throw new Error('Bed tujuan tidak ditemukan atau belum aktif.');
    if (bed.statusBed === 'OCCUPIED') throw new Error(`Bed ${bed.noBed} sedang terisi pasien lain.`);
    if (!String(body.noRm || '').trim() || !String(body.namaPasien || '').trim()) {
      throw new Error('No. RM dan Nama Pasien wajib diisi.');
    }

    const newEp = buildNewEpisodeFromBody(body, bed, state.episodes, user);
    state.episodes.unshift(newEp);
    bed.statusBed = 'OCCUPIED';
    bed.activeEpisodeId = newEp.idEpisode;
    saveFallbackState(state);
    return { ...toBundleResponse(state, true), message: `Pasien ${newEp.namaPasien} berhasil masuk ke ${bed.noBed}.` } as unknown as T;
  }

  const epPutMatch = rawPath.match(/^\/api\/ipi\/episodes\/([^/]+)$/);
  if (epPutMatch && method === 'PUT') {
    const id = decodeURIComponent(epPutMatch[1]);
    const idx = state.episodes.findIndex((e) => e.idEpisode === id);
    if (idx === -1) throw new Error('Episode pasien tidak ditemukan.');
    const updated = applyEpisodeFullUpdate(state.episodes[idx], body);
    state.episodes[idx] = updated;
    saveFallbackState(state);
    return { ...toBundleResponse(state, true), message: `Data episode ${updated.namaPasien} berhasil diperbarui.` } as unknown as T;
  }

  const epMutasiMatch = rawPath.match(/^\/api\/ipi\/episodes\/([^/]+)\/mutasi$/);
  if (epMutasiMatch && method === 'POST') {
    const id = decodeURIComponent(epMutasiMatch[1]);
    const oldIdx = state.episodes.findIndex((e) => e.idEpisode === id);
    if (oldIdx === -1) throw new Error('Episode pasien asal tidak ditemukan.');
    const oldEp = state.episodes[oldIdx];
    const targetBed = state.beds.find(
      (b) => b.idBed === String(body.targetIdBed || body.targetBedId || '') && b.isActive
    );
    if (!targetBed) throw new Error('Bed tujuan mutasi tidak ditemukan atau belum aktif.');
    if (targetBed.statusBed !== 'READY') throw new Error(`Bed tujuan ${targetBed.noBed} belum berstatus READY.`);

    const { closedOld, newEp } = buildMutasiPair(oldEp, targetBed, body, user);
    state.episodes[oldIdx] = closedOld;
    state.episodes.unshift(newEp);

    const oldBed = state.beds.find((b) => b.idBed === oldEp.idBed);
    if (oldBed) {
      oldBed.statusBed = 'CLEANING';
      oldBed.activeEpisodeId = '';
    }
    targetBed.statusBed = 'OCCUPIED';
    targetBed.activeEpisodeId = newEp.idEpisode;
    saveFallbackState(state);
    return {
      ...toBundleResponse(state, true),
      message: `Mutasi 1-Klik ${newEp.namaPasien} ke ${targetBed.kodeUnit} (${targetBed.noBed}) berhasil.`,
    } as unknown as T;
  }

  const epDisMatch = rawPath.match(/^\/api\/ipi\/episodes\/([^/]+)\/discharge$/);
  if (epDisMatch && method === 'POST') {
    const id = decodeURIComponent(epDisMatch[1]);
    const idx = state.episodes.findIndex((e) => e.idEpisode === id);
    if (idx === -1) throw new Error('Episode pasien tidak ditemukan.');
    const prev = state.episodes[idx];
    const discharged = buildDischargeEpisode(prev, body);
    state.episodes[idx] = discharged;
    const bed = state.beds.find((b) => b.idBed === prev.idBed);
    if (bed && bed.activeEpisodeId === prev.idEpisode) {
      bed.statusBed = 'CLEANING';
      bed.activeEpisodeId = '';
    }
    saveFallbackState(state);
    return {
      ...toBundleResponse(state, true),
      message: `Pasien ${discharged.namaPasien} berhasil keluar (${discharged.caraKeluar}); bed menjadi CLEANING.`,
    } as unknown as T;
  }

  const epDelMatch = rawPath.match(/^\/api\/ipi\/episodes\/([^/]+)$/);
  if (epDelMatch && method === 'DELETE') {
    const id = decodeURIComponent(epDelMatch[1]);
    const ep = state.episodes.find((e) => e.idEpisode === id);
    if (!ep) throw new Error('Episode tidak ditemukan.');
    state.episodes = state.episodes.filter((e) => e.idEpisode !== id);
    const bed = state.beds.find((b) => b.activeEpisodeId === id);
    if (bed) {
      bed.statusBed = 'READY';
      bed.activeEpisodeId = '';
    }
    saveFallbackState(state);
    return { ...toBundleResponse(state, true), message: 'Episode pasien berhasil dihapus.' } as unknown as T;
  }

  const bedStatusMatch = rawPath.match(/^\/api\/ipi\/beds\/([^/]+)\/status$/);
  if (bedStatusMatch && method === 'PATCH') {
    const idBed = decodeURIComponent(bedStatusMatch[1]);
    const bed = state.beds.find((b) => b.idBed === idBed);
    if (!bed) throw new Error('Bed tidak ditemukan.');
    if (bed.statusBed === 'OCCUPIED') throw new Error('Bed sedang terisi pasien; lakukan Discharge/Mutasi terlebih dahulu.');
    const nextStatus = String(body.statusBed || 'READY') as IpiBedStatus;
    if (!['READY', 'CLEANING', 'MAINTENANCE'].includes(nextStatus)) throw new Error('Status bed tidak valid.');
    bed.statusBed = nextStatus;
    if (body.catatanBed !== undefined) bed.catatanBed = String(body.catatanBed);
    saveFallbackState(state);
    return { ...toBundleResponse(state, true), message: `Status bed ${bed.noBed} diubah menjadi ${nextStatus}.` } as unknown as T;
  }

  if (rawPath === '/api/ipi/hcu-toggle' && method === 'POST') {
    if (!canManageIpiMaster(user)) throw new Error('Hanya Super Admin, Manajemen, atau Kepala Unit yang dapat mengubah status HCU.');
    const activate = Boolean(body.activate);
    const hcuBeds = state.beds.filter((b) => b.kodeUnit === 'HCU');
    if (!activate && hcuBeds.some((b) => b.statusBed === 'OCCUPIED')) {
      throw new Error('Tidak dapat menonaktifkan 5 Bed HCU karena masih ada pasien dirawat di ruang HCU.');
    }
    hcuBeds.forEach((b) => {
      b.isActive = activate;
      if (!activate) {
        b.statusBed = 'READY';
        b.activeEpisodeId = '';
      }
    });
    saveFallbackState(state);
    return {
      ...toBundleResponse(state, true),
      message: activate ? 'Ekspansi 5 Bed HCU Lantai 4 diaktifkan (Total 24 Bed).' : '5 Bed HCU dinonaktifkan (Kembali ke 19 Bed Standar).',
    } as unknown as T;
  }

  if (rawPath === '/api/ipi/beds' && method === 'POST') {
    if (!canManageIpiMaster(user)) throw new Error('Akses master bed terbatas untuk Admin/Kepala Unit.');
    const kodeUnit = String(body.kodeUnit || 'ICU') as IpiUnitCode;
    const noBed = String(body.noBed || '').trim().toUpperCase();
    if (!noBed) throw new Error('Nomor Bed wajib diisi.');
    if (state.beds.some((b) => b.noBed.toUpperCase() === noBed)) throw new Error(`Nomor Bed ${noBed} sudah terdaftar.`);
    const newBed: IpiBed = {
      idBed: `BED-${noBed.replace(/[^A-Z0-9]/g, '-')}-${Date.now().toString(36).slice(-3).toUpperCase()}`,
      kodeUnit,
      namaUnit: IPI_UNIT_LABELS[kodeUnit],
      lantai: String(body.lantai || 'Lantai 3'),
      tipeBed: String(body.tipeBed || 'Reguler'),
      noBed,
      isActive: body.isActive !== false,
      statusBed: 'READY',
      activeEpisodeId: '',
      catatanBed: String(body.catatanBed || ''),
    };
    state.beds.push(newBed);
    saveFallbackState(state);
    return { ...toBundleResponse(state, true), message: `Bed ${noBed} berhasil ditambahkan.` } as unknown as T;
  }

  const bedDelMatch = rawPath.match(/^\/api\/ipi\/beds\/([^/]+)$/);
  if (bedDelMatch && method === 'DELETE') {
    if (!canManageIpiMaster(user)) throw new Error('Akses master bed terbatas untuk Admin/Kepala Unit.');
    const idBed = decodeURIComponent(bedDelMatch[1]);
    const bed = state.beds.find((b) => b.idBed === idBed);
    if (!bed) throw new Error('Bed tidak ditemukan.');
    if (bed.statusBed === 'OCCUPIED') throw new Error('Bed yang sedang terisi pasien tidak dapat dihapus.');
    state.beds = state.beds.filter((b) => b.idBed !== idBed);
    saveFallbackState(state);
    return { ...toBundleResponse(state, true), message: `Bed ${bed.noBed} berhasil dihapus.` } as unknown as T;
  }

  if (rawPath === '/api/ipi/census' && method === 'POST') {
    const tanggal = String(body.tanggal || getTodayWibIso()).slice(0, 10);
    const kodeUnit = String(body.kodeUnit || 'ICU') as IpiUnitCode;
    const sif = (body.sif as ShiftCode) || 'SIF 1';
    const idSensus = `SNS-${tanggal.replace(/-/g, '')}-${kodeUnit}-${sif.replace(/\s+/g, '')}`;
    const pasienSisaAkhir = Number(body.pasienSisaAkhir || 0);
    const jmlVent = Number(body.jmlPasienVentilator || 0);
    const jmlPerawat = Math.max(1, Number(body.jmlPerawatJaga || 1));
    const ideal = calcIpiKebutuhanPerawat(kodeUnit, pasienSisaAkhir, jmlVent);

    const record: IpiShiftCensus = {
      idSensus,
      tanggal,
      periodeBulan: tanggal.slice(5, 7),
      periodeTriwulan: toIpiQuarter(tanggal.slice(5, 7)),
      tahun: Number(tanggal.slice(0, 4)),
      kodeUnit,
      namaUnit: IPI_UNIT_LABELS[kodeUnit],
      sif,
      petugasPj: String(body.petugasPj || user.namaLengkap),
      pasienAwal: Number(body.pasienAwal || 0),
      pasienMasuk: Number(body.pasienMasuk || 0),
      pindahMasuk: Number(body.pindahMasuk || 0),
      keluarHidupPindah: Number(body.keluarHidupPindah || 0),
      pulangAps: Number(body.pulangAps || 0),
      dirujuk: Number(body.dirujuk || 0),
      meninggalKurang48: Number(body.meninggalKurang48 || 0),
      meninggalLebih48: Number(body.meninggalLebih48 || 0),
      pasienSisaAkhir,
      jmlPasienVentilator: jmlVent,
      jmlPerawatJaga: jmlPerawat,
      statusRasioPerawat: jmlPerawat >= ideal ? 'Sesuai' : `Kurang (Min ${ideal})`,
      statusKonfirmasi: String(body.statusKonfirmasi || 'Ada Pasien/Mutasi'),
      catatanOperan: String(body.catatanOperan || ''),
      timestampKonfirmasi: new Date().toISOString(),
    };
    const idx = state.census.findIndex((c) => c.idSensus === idSensus);
    if (idx >= 0) state.census[idx] = record;
    else state.census.unshift(record);
    saveFallbackState(state);
    return { ...toBundleResponse(state, true), message: `Sensus ${kodeUnit} ${sif} berhasil dikonfirmasi.` } as unknown as T;
  }

  if (rawPath === '/api/ipi/skp' && method === 'POST') {
    const tanggal = String(body.tanggal || getTodayWibIso()).slice(0, 10);
    const kodeUnit = String(body.kodeUnit || 'ICU') as IpiUnitCode;
    const sif = (body.sif as ShiftCode) || 'SIF 1';
    const idLog = String(body.idLog || `SKP-${tanggal.replace(/-/g, '')}-${kodeUnit}-${sif.replace(/\s+/g, '')}`);
    const log: IpiSkpLog = {
      idLog,
      tanggal,
      periodeBulan: tanggal.slice(5, 7),
      periodeTriwulan: toIpiQuarter(tanggal.slice(5, 7)),
      tahun: Number(tanggal.slice(0, 4)),
      kodeUnit,
      sif,
      skp1Num: Number(body.skp1Num || 0),
      skp1Den: Number(body.skp1Den || 0),
      skp2Num: Number(body.skp2Num || 0),
      skp2Den: Number(body.skp2Den || 0),
      skp3Num: Number(body.skp3Num || 0),
      skp3Den: Number(body.skp3Den || 0),
      skp4Num: Number(body.skp4Num || 0),
      skp4Den: Number(body.skp4Den || 0),
      skp5Num: Number(body.skp5Num || 0),
      skp5Den: Number(body.skp5Den || 0),
      skp6Num: Number(body.skp6Num || 0),
      skp6Den: Number(body.skp6Den || 0),
      petugasInput: user.namaLengkap,
    };
    const idx = state.skpLogs.findIndex((s) => s.idLog === idLog);
    if (idx >= 0) state.skpLogs[idx] = log;
    else state.skpLogs.unshift(log);
    saveFallbackState(state);
    return { ...toBundleResponse(state, true), message: `Observasi 6 SKP ${kodeUnit} ${sif} berhasil disimpan.` } as unknown as T;
  }

  const skpDelMatch = rawPath.match(/^\/api\/ipi\/skp\/([^/]+)$/);
  if (skpDelMatch && method === 'DELETE') {
    const idLog = decodeURIComponent(skpDelMatch[1]);
    state.skpLogs = state.skpLogs.filter((s) => s.idLog !== idLog);
    saveFallbackState(state);
    return { ...toBundleResponse(state, true), message: 'Log SKP dihapus.' } as unknown as T;
  }

  if (rawPath === '/api/ipi/logs' && method === 'POST') {
    const nowIso = getTodayWibIso();
    const tipeRecord = String(body.tipeRecord || 'KENDALA_RTL') as IpiLogRecord['tipeRecord'];
    const idRecord = String(body.idRecord || `REC-${tipeRecord.slice(0, 3)}-${Date.now().toString(36).toUpperCase().slice(-5)}`);
    const rec: IpiLogRecord = {
      idRecord,
      timestamp: new Date().toISOString(),
      tipeRecord,
      periodeBulan: String(body.periodeBulan || nowIso.slice(5, 7)),
      tahun: Number(body.tahun || nowIso.slice(0, 4)),
      kodeUnit: (body.kodeUnit || 'ALL') as IpiLogRecord['kodeUnit'],
      pembuat: String(body.pembuat || user.namaLengkap),
      judulAtauKategori: String(body.judulAtauKategori || '').trim(),
      detailDeskripsi: String(body.detailDeskripsi || '').trim(),
      tindakLanjutAtauFormat: String(body.tindakLanjutAtauFormat || '').trim(),
      statusTindakLanjut: String(body.statusTindakLanjut || 'Dalam Proses'),
    };
    const idx = state.logs.findIndex((l) => l.idRecord === idRecord);
    if (idx >= 0) state.logs[idx] = rec;
    else state.logs.unshift(rec);
    saveFallbackState(state);
    return { ...toBundleResponse(state, true), message: 'Catatan berhasil disimpan.' } as unknown as T;
  }

  const logDelMatch = rawPath.match(/^\/api\/ipi\/logs\/([^/]+)$/);
  if (logDelMatch && method === 'DELETE') {
    const idRecord = decodeURIComponent(logDelMatch[1]);
    state.logs = state.logs.filter((l) => l.idRecord !== idRecord);
    saveFallbackState(state);
    return { ...toBundleResponse(state, true), message: 'Catatan berhasil dihapus.' } as unknown as T;
  }

  if (rawPath === '/api/ipi/references' && method === 'POST') {
    if (!canManageIpiMaster(user)) throw new Error('Akses master referensi terbatas untuk Admin/Kepala Unit.');
    const kategori = String(body.kategori || 'DPJP') as IpiRefCategory;
    const kode = String(body.kode || '').trim().toUpperCase();
    const nilai = String(body.nilai || '').trim();
    const id = String(body.id || `REF-${kategori.slice(0, 4)}-${Date.now().toString(36).toUpperCase().slice(-4)}`);
    const item: IpiRefItem = { id, kategori, kode, nilai, subInfo: String(body.subInfo || '').trim() };
    const idx = state.references.findIndex((r) => r.id === id);
    if (idx >= 0) state.references[idx] = item;
    else state.references.push(item);
    saveFallbackState(state);
    return { ...toBundleResponse(state, true), message: 'Referensi berhasil disimpan.' } as unknown as T;
  }

  const refDelMatch = rawPath.match(/^\/api\/ipi\/references\/([^/]+)$/);
  if (refDelMatch && method === 'DELETE') {
    if (!canManageIpiMaster(user)) throw new Error('Akses master referensi terbatas untuk Admin/Kepala Unit.');
    const id = decodeURIComponent(refDelMatch[1]);
    state.references = state.references.filter((r) => r.id !== id);
    saveFallbackState(state);
    return { ...toBundleResponse(state, true), message: 'Referensi berhasil dihapus.' } as unknown as T;
  }

  if (rawPath === '/api/ipi/reset' && method === 'POST') {
    if (!canManageIpiMaster(user)) throw new Error('Hanya Admin/Kepala Unit yang dapat mereset data simulasi.');
    const fresh = createInitialIpiSeed();
    saveFallbackState(fresh);
    return { ...toBundleResponse(fresh, true), message: 'Data simulasi Intensif & Perinatologi berhasil direset.' } as unknown as T;
  }

  throw new Error(`Endpoint ${method} ${rawPath} tidak ditemukan pada modul Intensif & Perinatologi.`);
}

// ============================================================================
// MAIN SUPABASE DISPATCHER (18 AUTHENTICATED ENDPOINTS + AUTO-FALLBACK)
// ============================================================================

export async function handleIpiSupabaseRequest<T>(
  rawPath: string,
  params: URLSearchParams,
  method: string,
  body: Record<string, unknown>,
  user: UserProfile | null
): Promise<T | null> {
  if (!rawPath.startsWith('/api/ipi/')) {
    return null;
  }

  if (!user || !canAccessIpiModule(user)) {
    throw new Error('Akses ditolak. Hanya petugas Intensif/Perinatologi, Manajemen, atau Super Admin.');
  }

  // On bootstrap, support explicit ?mode=local or probe live Supabase directly
  if (rawPath === '/api/ipi/bootstrap' && method === 'GET') {
    if (params.get('mode') === 'local') {
      fallbackActive = true;
      return handleIpiLocalFallback<T>(rawPath, params, method, body, user);
    }
    try {
      const liveState = await fetchSupabaseIpiState(user);
      fallbackActive = false;
      return toBundleResponse(liveState, false) as unknown as T;
    } catch (err) {
      if (isMissingRelationOrRpc(err as { code?: string; message?: string })) {
        fallbackActive = true;
        return handleIpiLocalFallback<T>(rawPath, params, method, body, user);
      }
      throw new Error(extractSupabaseErrorMessage(err, 'Gagal memuat data Intensif & Perinatologi dari Supabase.'));
    }
  }

  if (fallbackActive) {
    return handleIpiLocalFallback<T>(rawPath, params, method, body, user);
  }

  try {
    const sb = requireClient();

    if (rawPath === '/api/ipi/check-readmission' && method === 'GET') {
      const noRm = String(params.get('noRm') || '').trim();
      const kodeUnit = String(params.get('kodeUnit') || 'ICU') as IpiUnitCode;
      const tglMasuk = String(params.get('tglMasuk') || getTodayWibIso());
      const jamMasuk = String(params.get('jamMasuk') || getCurrentWibTime());
      const { data, error } = await sb.from('ipi_episodes').select('*').eq('no_rm', noRm);
      if (error) throw error;
      const eps = ((data || []) as Record<string, unknown>[]).map(mapEpisode);
      return detectIpiReadmission(eps, noRm, kodeUnit, tglMasuk, jamMasuk) as unknown as T;
    }

    if (rawPath === '/api/ipi/episodes' && method === 'POST') {
      const idBed = String(body.idBed || '');
      const { data: bedRow, error: bedErr } = await sb.from('ipi_beds').select('*').eq('id_bed', idBed).maybeSingle();
      if (bedErr) throw bedErr;
      if (!bedRow || bedRow.is_active === false) throw new Error('Bed tujuan tidak ditemukan atau belum aktif.');
      const bed = mapBed(bedRow as Record<string, unknown>);
      if (bed.statusBed === 'OCCUPIED') throw new Error(`Bed ${bed.noBed} sedang terisi pasien lain.`);
      const noRm = String(body.noRm || '').trim();
      if (!noRm || !String(body.namaPasien || '').trim()) {
        throw new Error('No. RM dan Nama Pasien wajib diisi.');
      }

      const { data: prevRows, error: prevErr } = await sb.from('ipi_episodes').select('*').eq('no_rm', noRm);
      if (prevErr) throw prevErr;
      const prevEps = ((prevRows || []) as Record<string, unknown>[]).map(mapEpisode);

      const newEp = buildNewEpisodeFromBody(body, bed, prevEps, user);
      const { error: insErr } = await sb.from('ipi_episodes').insert(episodeToDb(newEp));
      if (insErr) throw insErr;

      const { error: updBedErr } = await sb
        .from('ipi_beds')
        .update({ status_bed: 'OCCUPIED', active_episode_id: newEp.idEpisode, updated_at: new Date().toISOString() })
        .eq('id_bed', bed.idBed);
      if (updBedErr) throw updBedErr;

      const nextState = await fetchSupabaseIpiState();
      return { ...toBundleResponse(nextState, false), message: `Pasien ${newEp.namaPasien} berhasil masuk ke ${bed.noBed}.` } as unknown as T;
    }

    const epPutMatch = rawPath.match(/^\/api\/ipi\/episodes\/([^/]+)$/);
    if (epPutMatch && method === 'PUT') {
      const id = decodeURIComponent(epPutMatch[1]);
      const { data: prevRow, error: fetchErr } = await sb.from('ipi_episodes').select('*').eq('id_episode', id).maybeSingle();
      if (fetchErr) throw fetchErr;
      if (!prevRow) throw new Error('Episode pasien tidak ditemukan.');

      const updated = applyEpisodeFullUpdate(mapEpisode(prevRow as Record<string, unknown>), body);
      const { error: updErr } = await sb.from('ipi_episodes').update(episodeToDb(updated)).eq('id_episode', id);
      if (updErr) throw updErr;

      const nextState = await fetchSupabaseIpiState();
      return { ...toBundleResponse(nextState, false), message: `Data episode ${updated.namaPasien} berhasil diperbarui.` } as unknown as T;
    }

    const epMutasiMatch = rawPath.match(/^\/api\/ipi\/episodes\/([^/]+)\/mutasi$/);
    if (epMutasiMatch && method === 'POST') {
      const id = decodeURIComponent(epMutasiMatch[1]);
      const targetBedId = String(body.targetIdBed || body.targetBedId || '');
      const [oldRes, targetRes] = await Promise.all([
        sb.from('ipi_episodes').select('*').eq('id_episode', id).maybeSingle(),
        sb.from('ipi_beds').select('*').eq('id_bed', targetBedId).maybeSingle(),
      ]);
      if (oldRes.error) throw oldRes.error;
      if (targetRes.error) throw targetRes.error;
      if (!oldRes.data) throw new Error('Episode pasien asal tidak ditemukan.');
      if (!targetRes.data || targetRes.data.is_active === false) throw new Error('Bed tujuan mutasi tidak ditemukan atau belum aktif.');

      const oldEp = mapEpisode(oldRes.data as Record<string, unknown>);
      const targetBed = mapBed(targetRes.data as Record<string, unknown>);
      if (targetBed.statusBed !== 'READY') throw new Error(`Bed tujuan ${targetBed.noBed} belum berstatus READY.`);

      const { closedOld, newEp } = buildMutasiPair(oldEp, targetBed, body, user);
      const { error: closeErr } = await sb.from('ipi_episodes').update(episodeToDb(closedOld)).eq('id_episode', oldEp.idEpisode);
      if (closeErr) throw closeErr;
      const { error: newErr } = await sb.from('ipi_episodes').insert(episodeToDb(newEp));
      if (newErr) throw newErr;

      await Promise.all([
        sb
          .from('ipi_beds')
          .update({ status_bed: 'CLEANING', active_episode_id: '', updated_at: new Date().toISOString() })
          .eq('id_bed', oldEp.idBed),
        sb
          .from('ipi_beds')
          .update({ status_bed: 'OCCUPIED', active_episode_id: newEp.idEpisode, updated_at: new Date().toISOString() })
          .eq('id_bed', targetBed.idBed),
      ]);

      const nextState = await fetchSupabaseIpiState();
      return {
        ...toBundleResponse(nextState, false),
        message: `Mutasi 1-Klik ${newEp.namaPasien} ke ${targetBed.kodeUnit} (${targetBed.noBed}) berhasil.`,
      } as unknown as T;
    }

    const epDisMatch = rawPath.match(/^\/api\/ipi\/episodes\/([^/]+)\/discharge$/);
    if (epDisMatch && method === 'POST') {
      const id = decodeURIComponent(epDisMatch[1]);
      const { data: prevRow, error: fetchErr } = await sb.from('ipi_episodes').select('*').eq('id_episode', id).maybeSingle();
      if (fetchErr) throw fetchErr;
      if (!prevRow) throw new Error('Episode pasien tidak ditemukan.');

      const prev = mapEpisode(prevRow as Record<string, unknown>);
      const discharged = buildDischargeEpisode(prev, body);
      const { error: updErr } = await sb.from('ipi_episodes').update(episodeToDb(discharged)).eq('id_episode', id);
      if (updErr) throw updErr;

      await sb
        .from('ipi_beds')
        .update({ status_bed: 'CLEANING', active_episode_id: '', updated_at: new Date().toISOString() })
        .eq('id_bed', prev.idBed)
        .eq('active_episode_id', prev.idEpisode);

      const nextState = await fetchSupabaseIpiState();
      return {
        ...toBundleResponse(nextState, false),
        message: `Pasien ${discharged.namaPasien} berhasil keluar (${discharged.caraKeluar}); bed menjadi CLEANING.`,
      } as unknown as T;
    }

    const epDelMatch = rawPath.match(/^\/api\/ipi\/episodes\/([^/]+)$/);
    if (epDelMatch && method === 'DELETE') {
      const id = decodeURIComponent(epDelMatch[1]);
      await sb
        .from('ipi_beds')
        .update({ status_bed: 'READY', active_episode_id: '', updated_at: new Date().toISOString() })
        .eq('active_episode_id', id);
      const { error: delErr } = await sb.from('ipi_episodes').delete().eq('id_episode', id);
      if (delErr) throw delErr;
      const nextState = await fetchSupabaseIpiState();
      return { ...toBundleResponse(nextState, false), message: 'Episode pasien berhasil dihapus.' } as unknown as T;
    }

    const bedStatusMatch = rawPath.match(/^\/api\/ipi\/beds\/([^/]+)\/status$/);
    if (bedStatusMatch && method === 'PATCH') {
      const idBed = decodeURIComponent(bedStatusMatch[1]);
      const { data: bedRow, error: bedErr } = await sb.from('ipi_beds').select('*').eq('id_bed', idBed).maybeSingle();
      if (bedErr) throw bedErr;
      if (!bedRow) throw new Error('Bed tidak ditemukan.');
      if (bedRow.status_bed === 'OCCUPIED') throw new Error('Bed sedang terisi pasien; lakukan Discharge/Mutasi terlebih dahulu.');

      const nextStatus = String(body.statusBed || 'READY') as IpiBedStatus;
      if (!['READY', 'CLEANING', 'MAINTENANCE'].includes(nextStatus)) throw new Error('Status bed tidak valid.');
      const patch: Record<string, unknown> = { status_bed: nextStatus, updated_at: new Date().toISOString() };
      if (body.catatanBed !== undefined) patch.catatan_bed = String(body.catatanBed);

      const { error: updErr } = await sb.from('ipi_beds').update(patch).eq('id_bed', idBed);
      if (updErr) throw updErr;
      const nextState = await fetchSupabaseIpiState();
      return { ...toBundleResponse(nextState, false), message: `Status bed ${String(bedRow.no_bed)} diubah menjadi ${nextStatus}.` } as unknown as T;
    }

    if (rawPath === '/api/ipi/hcu-toggle' && method === 'POST') {
      if (!canManageIpiMaster(user)) throw new Error('Hanya Super Admin, Manajemen, atau Kepala Unit yang dapat mengubah status HCU.');
      const activate = Boolean(body.activate);
      const { data: hcuRows, error: hcuErr } = await sb.from('ipi_beds').select('*').eq('kode_unit', 'HCU');
      if (hcuErr) throw hcuErr;
      if (!activate && (hcuRows || []).some((b) => b.status_bed === 'OCCUPIED')) {
        throw new Error('Tidak dapat menonaktifkan 5 Bed HCU karena masih ada pasien dirawat di ruang HCU.');
      }
      const patch = activate
        ? { is_active: true, updated_at: new Date().toISOString() }
        : { is_active: false, status_bed: 'READY', active_episode_id: '', updated_at: new Date().toISOString() };
      const { error: updErr } = await sb.from('ipi_beds').update(patch).eq('kode_unit', 'HCU');
      if (updErr) throw updErr;
      const nextState = await fetchSupabaseIpiState();
      return {
        ...toBundleResponse(nextState, false),
        message: activate ? 'Ekspansi 5 Bed HCU Lantai 4 diaktifkan (Total 24 Bed).' : '5 Bed HCU dinonaktifkan (Kembali ke 19 Bed Standar).',
      } as unknown as T;
    }

    if (rawPath === '/api/ipi/beds' && method === 'POST') {
      if (!canManageIpiMaster(user)) throw new Error('Akses master bed terbatas untuk Admin/Kepala Unit.');
      const kodeUnit = String(body.kodeUnit || 'ICU') as IpiUnitCode;
      const noBed = String(body.noBed || '').trim().toUpperCase();
      if (!noBed) throw new Error('Nomor Bed wajib diisi.');
      const newBed: IpiBed = {
        idBed: `BED-${noBed.replace(/[^A-Z0-9]/g, '-')}-${Date.now().toString(36).slice(-3).toUpperCase()}`,
        kodeUnit,
        namaUnit: IPI_UNIT_LABELS[kodeUnit],
        lantai: String(body.lantai || 'Lantai 3'),
        tipeBed: String(body.tipeBed || 'Reguler'),
        noBed,
        isActive: body.isActive !== false,
        statusBed: 'READY',
        activeEpisodeId: '',
        catatanBed: String(body.catatanBed || ''),
      };
      const { error: insErr } = await sb.from('ipi_beds').insert(bedToDb(newBed));
      if (insErr) throw insErr;
      const nextState = await fetchSupabaseIpiState();
      return { ...toBundleResponse(nextState, false), message: `Bed ${noBed} berhasil ditambahkan.` } as unknown as T;
    }

    const bedDelMatch = rawPath.match(/^\/api\/ipi\/beds\/([^/]+)$/);
    if (bedDelMatch && method === 'DELETE') {
      if (!canManageIpiMaster(user)) throw new Error('Akses master bed terbatas untuk Admin/Kepala Unit.');
      const idBed = decodeURIComponent(bedDelMatch[1]);
      const { data: bedRow, error: bedErr } = await sb.from('ipi_beds').select('*').eq('id_bed', idBed).maybeSingle();
      if (bedErr) throw bedErr;
      if (!bedRow) throw new Error('Bed tidak ditemukan.');
      if (bedRow.status_bed === 'OCCUPIED') throw new Error('Bed yang sedang terisi pasien tidak dapat dihapus.');
      const { error: delErr } = await sb.from('ipi_beds').delete().eq('id_bed', idBed);
      if (delErr) throw delErr;
      const nextState = await fetchSupabaseIpiState();
      return { ...toBundleResponse(nextState, false), message: `Bed ${String(bedRow.no_bed)} berhasil dihapus.` } as unknown as T;
    }

    if (rawPath === '/api/ipi/census' && method === 'POST') {
      const tanggal = String(body.tanggal || getTodayWibIso()).slice(0, 10);
      const kodeUnit = String(body.kodeUnit || 'ICU') as IpiUnitCode;
      const sif = (body.sif as ShiftCode) || 'SIF 1';
      const idSensus = `SNS-${tanggal.replace(/-/g, '')}-${kodeUnit}-${sif.replace(/\s+/g, '')}`;
      const pasienSisaAkhir = Number(body.pasienSisaAkhir || 0);
      const jmlVent = Number(body.jmlPasienVentilator || 0);
      const jmlPerawat = Math.max(1, Number(body.jmlPerawatJaga || 1));
      const ideal = calcIpiKebutuhanPerawat(kodeUnit, pasienSisaAkhir, jmlVent);

      const record: IpiShiftCensus = {
        idSensus,
        tanggal,
        periodeBulan: tanggal.slice(5, 7),
        periodeTriwulan: toIpiQuarter(tanggal.slice(5, 7)),
        tahun: Number(tanggal.slice(0, 4)),
        kodeUnit,
        namaUnit: IPI_UNIT_LABELS[kodeUnit],
        sif,
        petugasPj: String(body.petugasPj || user.namaLengkap),
        pasienAwal: Number(body.pasienAwal || 0),
        pasienMasuk: Number(body.pasienMasuk || 0),
        pindahMasuk: Number(body.pindahMasuk || 0),
        keluarHidupPindah: Number(body.keluarHidupPindah || 0),
        pulangAps: Number(body.pulangAps || 0),
        dirujuk: Number(body.dirujuk || 0),
        meninggalKurang48: Number(body.meninggalKurang48 || 0),
        meninggalLebih48: Number(body.meninggalLebih48 || 0),
        pasienSisaAkhir,
        jmlPasienVentilator: jmlVent,
        jmlPerawatJaga: jmlPerawat,
        statusRasioPerawat: jmlPerawat >= ideal ? 'Sesuai' : `Kurang (Min ${ideal})`,
        statusKonfirmasi: String(body.statusKonfirmasi || 'Ada Pasien/Mutasi'),
        catatanOperan: String(body.catatanOperan || ''),
        timestampKonfirmasi: new Date().toISOString(),
      };

      const { error: upErr } = await sb.from('ipi_shift_census').upsert(censusToDb(record), { onConflict: 'id_sensus' });
      if (upErr) throw upErr;
      const nextState = await fetchSupabaseIpiState();
      return { ...toBundleResponse(nextState, false), message: `Sensus ${kodeUnit} ${sif} berhasil dikonfirmasi.` } as unknown as T;
    }

    if (rawPath === '/api/ipi/skp' && method === 'POST') {
      const tanggal = String(body.tanggal || getTodayWibIso()).slice(0, 10);
      const kodeUnit = String(body.kodeUnit || 'ICU') as IpiUnitCode;
      const sif = (body.sif as ShiftCode) || 'SIF 1';
      const idLog = String(body.idLog || `SKP-${tanggal.replace(/-/g, '')}-${kodeUnit}-${sif.replace(/\s+/g, '')}`);
      const log: IpiSkpLog = {
        idLog,
        tanggal,
        periodeBulan: tanggal.slice(5, 7),
        periodeTriwulan: toIpiQuarter(tanggal.slice(5, 7)),
        tahun: Number(tanggal.slice(0, 4)),
        kodeUnit,
        sif,
        skp1Num: Number(body.skp1Num || 0),
        skp1Den: Number(body.skp1Den || 0),
        skp2Num: Number(body.skp2Num || 0),
        skp2Den: Number(body.skp2Den || 0),
        skp3Num: Number(body.skp3Num || 0),
        skp3Den: Number(body.skp3Den || 0),
        skp4Num: Number(body.skp4Num || 0),
        skp4Den: Number(body.skp4Den || 0),
        skp5Num: Number(body.skp5Num || 0),
        skp5Den: Number(body.skp5Den || 0),
        skp6Num: Number(body.skp6Num || 0),
        skp6Den: Number(body.skp6Den || 0),
        petugasInput: user.namaLengkap,
      };
      const { error: upErr } = await sb.from('ipi_skp_logs').upsert(skpToDb(log), { onConflict: 'id_log' });
      if (upErr) throw upErr;
      const nextState = await fetchSupabaseIpiState();
      return { ...toBundleResponse(nextState, false), message: `Observasi 6 SKP ${kodeUnit} ${sif} berhasil disimpan.` } as unknown as T;
    }

    const skpDelMatch = rawPath.match(/^\/api\/ipi\/skp\/([^/]+)$/);
    if (skpDelMatch && method === 'DELETE') {
      const idLog = decodeURIComponent(skpDelMatch[1]);
      const { error: delErr } = await sb.from('ipi_skp_logs').delete().eq('id_log', idLog);
      if (delErr) throw delErr;
      const nextState = await fetchSupabaseIpiState();
      return { ...toBundleResponse(nextState, false), message: 'Log SKP dihapus.' } as unknown as T;
    }

    if (rawPath === '/api/ipi/logs' && method === 'POST') {
      const nowIso = getTodayWibIso();
      const tipeRecord = String(body.tipeRecord || 'KENDALA_RTL') as IpiLogRecord['tipeRecord'];
      const idRecord = String(body.idRecord || `REC-${tipeRecord.slice(0, 3)}-${Date.now().toString(36).toUpperCase().slice(-5)}`);
      const rec: IpiLogRecord = {
        idRecord,
        timestamp: new Date().toISOString(),
        tipeRecord,
        periodeBulan: String(body.periodeBulan || nowIso.slice(5, 7)),
        tahun: Number(body.tahun || nowIso.slice(0, 4)),
        kodeUnit: (body.kodeUnit || 'ALL') as IpiLogRecord['kodeUnit'],
        pembuat: String(body.pembuat || user.namaLengkap),
        judulAtauKategori: String(body.judulAtauKategori || '').trim(),
        detailDeskripsi: String(body.detailDeskripsi || '').trim(),
        tindakLanjutAtauFormat: String(body.tindakLanjutAtauFormat || '').trim(),
        statusTindakLanjut: String(body.statusTindakLanjut || 'Dalam Proses'),
      };
      const { error: upErr } = await sb.from('ipi_logs').upsert(logToDb(rec), { onConflict: 'id_record' });
      if (upErr) throw upErr;
      const nextState = await fetchSupabaseIpiState();
      return { ...toBundleResponse(nextState, false), message: 'Catatan berhasil disimpan.' } as unknown as T;
    }

    const logDelMatch = rawPath.match(/^\/api\/ipi\/logs\/([^/]+)$/);
    if (logDelMatch && method === 'DELETE') {
      const idRecord = decodeURIComponent(logDelMatch[1]);
      const { error: delErr } = await sb.from('ipi_logs').delete().eq('id_record', idRecord);
      if (delErr) throw delErr;
      const nextState = await fetchSupabaseIpiState();
      return { ...toBundleResponse(nextState, false), message: 'Catatan berhasil dihapus.' } as unknown as T;
    }

    if (rawPath === '/api/ipi/references' && method === 'POST') {
      if (!canManageIpiMaster(user)) throw new Error('Akses master referensi terbatas untuk Admin/Kepala Unit.');
      const kategori = String(body.kategori || 'DPJP') as IpiRefCategory;
      const kode = String(body.kode || '').trim().toUpperCase();
      const nilai = String(body.nilai || '').trim();
      const id = String(body.id || `REF-${kategori.slice(0, 4)}-${Date.now().toString(36).toUpperCase().slice(-4)}`);
      const item: IpiRefItem = { id, kategori, kode, nilai, subInfo: String(body.subInfo || '').trim() };
      const { error: upErr } = await sb.from('ipi_references').upsert(refToDb(item), { onConflict: 'id' });
      if (upErr) throw upErr;
      const nextState = await fetchSupabaseIpiState();
      return { ...toBundleResponse(nextState, false), message: 'Referensi berhasil disimpan.' } as unknown as T;
    }

    const refDelMatch = rawPath.match(/^\/api\/ipi\/references\/([^/]+)$/);
    if (refDelMatch && method === 'DELETE') {
      if (!canManageIpiMaster(user)) throw new Error('Akses master referensi terbatas untuk Admin/Kepala Unit.');
      const id = decodeURIComponent(refDelMatch[1]);
      const { error: delErr } = await sb.from('ipi_references').delete().eq('id', id);
      if (delErr) throw delErr;
      const nextState = await fetchSupabaseIpiState();
      return { ...toBundleResponse(nextState, false), message: 'Referensi berhasil dihapus.' } as unknown as T;
    }

    if (rawPath === '/api/ipi/reset' && method === 'POST') {
      if (!canManageIpiMaster(user)) throw new Error('Hanya Admin/Kepala Unit yang dapat mereset data simulasi.');
      const fresh = await seedSupabaseIpiTables(true, user);
      return { ...toBundleResponse(fresh, false), message: 'Data simulasi Intensif & Perinatologi berhasil direset di Supabase.' } as unknown as T;
    }

    throw new Error(`Endpoint ${method} ${rawPath} tidak ditemukan pada modul Intensif & Perinatologi.`);
  } catch (err) {
    if (isMissingRelationOrRpc(err as { code?: string; message?: string })) {
      fallbackActive = true;
      return handleIpiLocalFallback<T>(rawPath, params, method, body, user);
    }
    throw new Error(extractSupabaseErrorMessage(err, 'Gagal memproses permintaan Intensif & Perinatologi.'));
  }
}
