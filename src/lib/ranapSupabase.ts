import { supabase } from './supabase';
import {
  admitIntensiveEpisodeFromRanapSupabase,
  listReadyIntensiveBedsSupabase,
} from './ipiSupabase';
import type {
  FatmawatiAsuhanJenis,
  FatmawatiAsuhanKondisi,
  FatmawatiAsuhanRecord,
  FatmawatiAsuhanStatus,
  FatmawatiKinerjaKey,
  RanapBayiRawatGabung,
  RanapBayiStatus,
  RanapBed,
  RanapBedStatus,
  RanapBootstrapBundle,
  RanapEpisode,
  RanapPublicTvSummary,
  RanapQualityLog,
  RanapSensusShift,
  RanapSettings,
  RanapZoneCode,
  ShiftCode,
  UserProfile,
} from '../shared/types';
import {
  buildInitialRanapBeds,
  buildPublicTvSummary,
  calculateLosDays,
  canDeleteRanapEpisode,
  canEditRanapTargets,
  canManageRanapMasters,
  canWriteRanapZone,
  computeRanapAgeGroup,
  DEFAULT_RANAP_REFERENCES,
  DEFAULT_RANAP_SETTINGS,
  diffMinutesWrap,
  evaluateAsesmen24JStatus,
  getCurrentWibTime,
  getQuarterFromIso,
  getTodayWibIso,
  isVisiteTimeCompliant,
  RANAP_ZONE_MAP,
} from '../shared/ranap';
import {
  buildInitialFatmawatiSeed,
  FATMAWATI_KINERJA_DEFS,
  generateFatmawatiSeqId,
  getFatmawatiWibToday,
} from '../shared/fatmawati';

function requireClient() {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
  return supabase;
}

function mapBed(row: Record<string, unknown>): RanapBed {
  return {
    id: String(row.id),
    kodeBed: String(row.kode_bed || row.id),
    kodeZona: String(row.kode_zona) as RanapZoneCode,
    namaZona: String(row.nama_zona || ''),
    lantai: String(row.lantai || ''),
    peruntukan: String(row.peruntukan || ''),
    noKamar: String(row.no_kamar || ''),
    noBed: String(row.no_bed || ''),
    kelas: String(row.kelas || 'Kelas 3') as RanapBed['kelas'],
    statusBed: String(row.status_bed || 'READY') as RanapBedStatus,
    activeEpisodeId: row.active_episode_id ? String(row.active_episode_id) : undefined,
    catatanBed: String(row.catatan_bed || ''),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function mapEpisode(row: Record<string, unknown>): RanapEpisode {
  return {
    id: String(row.id),
    timestampInput: String(row.timestamp_input || ''),
    periodeBulan: String(row.periode_bulan || ''),
    periodeTriwulan: String(row.periode_triwulan || ''),
    tahun: Number(row.tahun || new Date().getFullYear()),
    sifMasuk: (row.sif_masuk as ShiftCode) || 'SIF 1',
    petugasInput: String(row.petugas_input || ''),
    kodeZona: String(row.kode_zona) as RanapZoneCode,
    namaZona: String(row.nama_zona || ''),
    noKamar: String(row.no_kamar || ''),
    noBed: String(row.no_bed || ''),
    kelasPerawatan: String(row.kelas_perawatan || 'Kelas 3') as RanapEpisode['kelasPerawatan'],
    bedId: String(row.bed_id || ''),
    statusRawat: String(row.status_rawat || 'DIRAWAT') as RanapEpisode['statusRawat'],
    noRm: String(row.no_rm || ''),
    namaPasien: String(row.nama_pasien || ''),
    nik: String(row.nik || ''),
    jenisKelamin: row.jenis_kelamin === 'Perempuan' ? 'Perempuan' : 'Laki-laki',
    tanggalLahir: String(row.tanggal_lahir || '1985-01-01'),
    usiaThn: Number(row.usia_thn || 0),
    kategoriUsia: String(row.kategori_usia || 'Dewasa') as RanapEpisode['kategoriUsia'],
    jenisJaminan: String(row.jenis_jaminan || 'BPJS Kesehatan'),
    asalMasuk: String(row.asal_masuk || 'IGD'),
    asalFaskes: String(row.asal_faskes || 'Datang Sendiri'),
    jenisKunjungan: row.jenis_kunjungan === 'Lama' ? 'Lama' : 'Baru',
    statusPasien: row.status_pasien === 'Infeksius' ? 'Infeksius' : 'Non Infeksius',
    tglMasuk: String(row.tgl_masuk || ''),
    jamBedReady: String(row.jam_bed_ready || ''),
    jamMasuk: String(row.jam_masuk || ''),
    durasiTransferMenit: row.durasi_transfer_menit == null ? null : Number(row.durasi_transfer_menit),
    dpjp: String(row.dpjp || ''),
    spesialisasi: String(row.spesialisasi || ''),
    kodeIcd10: String(row.kode_icd10 || ''),
    diagnosisMasuk: String(row.diagnosis_masuk || ''),
    diagnosisKeluar: String(row.diagnosis_keluar || ''),
    kasusTb: row.kasus_tb === 'Ya' ? 'Ya' : 'Tidak',
    identifikasiPasien: row.identifikasi_pasien === 'Tidak' ? 'Tidak' : 'Ya',
    skorRisikoJatuh: String(row.skor_risiko_jatuh || 'Rendah') as RanapEpisode['skorRisikoJatuh'],
    asesmenKepSelesai: String(row.asesmen_kep_selesai || ''),
    asesmenMedisSelesai: String(row.asesmen_medis_selesai || ''),
    statusAsesmen24J: String(row.status_asesmen_24j || 'Menunggu') as RanapEpisode['statusAsesmen24J'],
    upayaCegahJatuh: row.upaya_cegah_jatuh === 'Tidak' ? 'Tidak' : 'Ya',
    kejadianJatuhCacat: row.kejadian_jatuh_cacat === 'Ya' ? 'Ya' : 'Tidak',
    kejadianHais: row.kejadian_hais === 'Ya' ? 'Ya' : 'Tidak',
    kejadianIdo: row.kejadian_ido === 'Ya' ? 'Ya' : 'Tidak',
    jenisInsiden: String(row.jenis_insiden || 'Tidak Cedera'),
    sasaranKeselamatan: String(row.sasaran_keselamatan || 'SKP 1 · Ketepatan Identifikasi Pasien'),
    surveilancePpi: String(row.surveilance_ppi || 'Tidak Ada'),
    rencanaPulang: Boolean(row.rencana_pulang),
    tglKeluar: row.tgl_keluar ? String(row.tgl_keluar) : '',
    jamAccPulang: String(row.jam_acc_pulang || ''),
    jamKeluar: String(row.jam_keluar || ''),
    durasiDokumenPulangMenit: row.durasi_dokumen_pulang_menit == null ? null : Number(row.durasi_dokumen_pulang_menit),
    caraKeluar: String(row.cara_keluar || ''),
    kategoriMeninggal: (row.kategori_meninggal as RanapEpisode['kategoriMeninggal']) || '',
    lamaDirawatLos: row.lama_dirawat_los == null ? null : Number(row.lama_dirawat_los),
    alasanRujuk: String(row.alasan_rujuk || ''),
    alasanAps: String(row.alasan_aps || ''),
    catatanKlinis: String(row.catatan_klinis || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

function episodeToDb(ep: RanapEpisode) {
  return {
    id: ep.id,
    timestamp_input: ep.timestampInput,
    periode_bulan: ep.periodeBulan,
    periode_triwulan: ep.periodeTriwulan,
    tahun: ep.tahun,
    sif_masuk: ep.sifMasuk,
    petugas_input: ep.petugasInput,
    kode_zona: ep.kodeZona,
    nama_zona: ep.namaZona,
    no_kamar: ep.noKamar,
    no_bed: ep.noBed,
    kelas_perawatan: ep.kelasPerawatan,
    bed_id: ep.bedId,
    status_rawat: ep.statusRawat,
    no_rm: ep.noRm,
    nama_pasien: ep.namaPasien,
    nik: ep.nik,
    jenis_kelamin: ep.jenisKelamin,
    tanggal_lahir: ep.tanggalLahir,
    usia_thn: ep.usiaThn,
    kategori_usia: ep.kategoriUsia,
    jenis_jaminan: ep.jenisJaminan,
    asal_masuk: ep.asalMasuk,
    asal_faskes: ep.asalFaskes,
    jenis_kunjungan: ep.jenisKunjungan,
    status_pasien: ep.statusPasien,
    tgl_masuk: ep.tglMasuk,
    jam_bed_ready: ep.jamBedReady,
    jam_masuk: ep.jamMasuk,
    durasi_transfer_menit: ep.durasiTransferMenit,
    dpjp: ep.dpjp,
    spesialisasi: ep.spesialisasi,
    kode_icd10: ep.kodeIcd10,
    diagnosis_masuk: ep.diagnosisMasuk,
    diagnosis_keluar: ep.diagnosisKeluar,
    kasus_tb: ep.kasusTb,
    identifikasi_pasien: ep.identifikasiPasien,
    skor_risiko_jatuh: ep.skorRisikoJatuh,
    asesmen_kep_selesai: ep.asesmenKepSelesai,
    asesmen_medis_selesai: ep.asesmenMedisSelesai,
    status_asesmen_24j: ep.statusAsesmen24J,
    upaya_cegah_jatuh: ep.upayaCegahJatuh,
    kejadian_jatuh_cacat: ep.kejadianJatuhCacat,
    kejadian_hais: ep.kejadianHais,
    kejadian_ido: ep.kejadianIdo,
    jenis_insiden: ep.jenisInsiden,
    sasaran_keselamatan: ep.sasaranKeselamatan,
    surveilance_ppi: ep.surveilancePpi,
    rencana_pulang: ep.rencanaPulang,
    tgl_keluar: ep.tglKeluar || null,
    jam_acc_pulang: ep.jamAccPulang,
    jam_keluar: ep.jamKeluar,
    durasi_dokumen_pulang_menit: ep.durasiDokumenPulangMenit,
    cara_keluar: ep.caraKeluar,
    kategori_meninggal: ep.kategoriMeninggal,
    lama_dirawat_los: ep.lamaDirawatLos,
    alasan_rujuk: ep.alasanRujuk,
    alasan_aps: ep.alasanAps,
    catatan_klinis: ep.catatanKlinis,
    updated_at: ep.updatedAt,
  };
}

function mapQualityLog(row: Record<string, unknown>): RanapQualityLog {
  return {
    id: String(row.id),
    tanggal: String(row.tanggal || ''),
    periodeBulan: String(row.periode_bulan || ''),
    kodeZona: String(row.kode_zona) as RanapZoneCode,
    namaZona: String(row.nama_zona || ''),
    episodeId: String(row.episode_id || ''),
    noRm: String(row.no_rm || ''),
    namaPasien: String(row.nama_pasien || ''),
    dpjp: String(row.dpjp || ''),
    jamVisite: String(row.jam_visite || ''),
    visiteOleh: String(row.visite_oleh || ''),
    statusVisite: row.status_visite === 'Tidak Patuh' ? 'Tidak Patuh' : 'Patuh',
    observasiIdentifikasi: row.observasi_identifikasi === 'Tidak' ? 'Tidak' : 'Ya',
    observasiJatuh: row.observasi_jatuh === 'Tidak' ? 'Tidak' : 'Ya',
    petugasPencatat: String(row.petugas_pencatat || ''),
    createdAt: String(row.created_at || ''),
  };
}

function mapBayi(row: Record<string, unknown>): RanapBayiRawatGabung {
  const tglLahir = String(row.tgl_lahir || '');
  const jamLahir = String(row.jam_lahir || '');
  return {
    id: String(row.id),
    episodeIbuId: String(row.episode_ibu_id || ''),
    noRmIbu: String(row.no_rm_ibu || ''),
    namaIbu: String(row.nama_ibu || ''),
    kodeZona: String(row.kode_zona || 'Z01') as RanapZoneCode,
    namaZona: String(row.nama_zona || ''),
    noKamar: String(row.no_kamar || ''),
    noBed: String(row.no_bed || ''),
    noRmBayi: String(row.no_rm_bayi || ''),
    namaBayi: String(row.nama_bayi || ''),
    jenisKelamin: row.jenis_kelamin === 'Perempuan' ? 'Perempuan' : 'Laki-laki',
    tglLahir,
    jamLahir,
    tglGabung: String(row.tgl_gabung || tglLahir),
    jamGabung: String(row.jam_gabung || jamLahir),
    beratLahirGram: row.berat_lahir_gram == null ? 3000 : Number(row.berat_lahir_gram),
    caraLahir: String(row.cara_lahir || 'Normal / Spontan'),
    dpjpAnak: String(row.dpjp_anak || ''),
    statusBayi: String(row.status_bayi || 'RAWAT_GABUNG') as RanapBayiStatus,
    tglKeluar: row.tgl_keluar ? String(row.tgl_keluar) : '',
    jamKeluar: String(row.jam_keluar || ''),
    alasanStatus: String(row.alasan_status || ''),
    catatanKlinis: String(row.catatan_klinis || ''),
    petugasInput: String(row.petugas_input || ''),
    timestampInput: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

function mapReferences(row?: Record<string, unknown> | null): RanapBootstrapBundle['references'] {
  const base = structuredClone(DEFAULT_RANAP_REFERENCES);
  const custom = row?.custom_references as Record<string, unknown> | null | undefined;
  if (!custom || typeof custom !== 'object') return base;
  const pick = (v: unknown, fb: string[]) =>
    Array.isArray(v) && v.length > 0 ? v.map((x) => String(x)).filter(Boolean) : [...fb];
  return {
    ...base,
    jaminan: pick(custom.jaminan, base.jaminan),
    asalMasuk: pick(custom.asalMasuk, base.asalMasuk),
    caraKeluar: pick(custom.caraKeluar, base.caraKeluar),
  };
}

function mapSettings(row?: Record<string, unknown> | null): RanapSettings {
  if (!row) return { ...DEFAULT_RANAP_SETTINGS };
  return {
    borMin: Number(row.bor_min ?? DEFAULT_RANAP_SETTINGS.borMin),
    borMax: Number(row.bor_max ?? DEFAULT_RANAP_SETTINGS.borMax),
    alosMin: Number(row.alos_min ?? DEFAULT_RANAP_SETTINGS.alosMin),
    alosMax: Number(row.alos_max ?? DEFAULT_RANAP_SETTINGS.alosMax),
    toiMin: Number(row.toi_min ?? DEFAULT_RANAP_SETTINGS.toiMin),
    toiMax: Number(row.toi_max ?? DEFAULT_RANAP_SETTINGS.toiMax),
    btoMinThn: Number(row.bto_min_thn ?? DEFAULT_RANAP_SETTINGS.btoMinThn),
    btoMaxThn: Number(row.bto_max_thn ?? DEFAULT_RANAP_SETTINGS.btoMaxThn),
    ndrMaxPermil: Number(row.ndr_max_permil ?? DEFAULT_RANAP_SETTINGS.ndrMaxPermil),
    gdrMaxPermil: Number(row.gdr_max_permil ?? DEFAULT_RANAP_SETTINGS.gdrMaxPermil),
    targetAsesmen24J: Number(row.target_asesmen_24j ?? DEFAULT_RANAP_SETTINGS.targetAsesmen24J),
    targetVisite: Number(row.target_visite ?? DEFAULT_RANAP_SETTINGS.targetVisite),
    targetJatuh: Number(row.target_jatuh ?? DEFAULT_RANAP_SETTINGS.targetJatuh),
    targetIdentifikasi: Number(row.target_identifikasi ?? DEFAULT_RANAP_SETTINGS.targetIdentifikasi),
    targetApsMax: Number(row.target_aps_max ?? DEFAULT_RANAP_SETTINGS.targetApsMax),
    targetHaisMax: Number(row.target_hais_max ?? DEFAULT_RANAP_SETTINGS.targetHaisMax),
    targetTransferMenit: Number(row.target_transfer_menit ?? DEFAULT_RANAP_SETTINGS.targetTransferMenit),
    targetPulangMenit: Number(row.target_pulang_menit ?? DEFAULT_RANAP_SETTINGS.targetPulangMenit),
  };
}

function mapSensusShift(row: Record<string, unknown>): RanapSensusShift {
  const kodeZona = String(row.kode_zona || 'Z01') as RanapZoneCode;
  const tanggal = String(row.tanggal || '').slice(0, 10);
  return {
    id: String(row.id || ''),
    tanggal,
    periodeBulan: String(row.periode_bulan || tanggal.slice(0, 7)),
    periodeTriwulan: String(row.periode_triwulan || getQuarterFromIso(tanggal)),
    tahun: Number(row.tahun || Number(tanggal.slice(0, 4)) || new Date().getFullYear()),
    kodeZona,
    namaZona: String(row.nama_zona || RANAP_ZONE_MAP[kodeZona]?.nama || kodeZona),
    sif: (String(row.sif || 'SIF 1') as ShiftCode),
    petugasPj: String(row.petugas_pj || ''),
    pasienAwal: Number(row.pasien_awal || 0),
    pasienMasuk: Number(row.pasien_masuk || 0),
    pindahMasuk: Number(row.pindah_masuk || 0),
    pulangHidup: Number(row.pulang_hidup || 0),
    pulangAps: Number(row.pulang_aps || 0),
    dirujuk: Number(row.dirujuk || 0),
    meninggalKurang48: Number(row.meninggal_kurang_48 || 0),
    meninggalLebih48: Number(row.meninggal_lebih_48 || 0),
    pindahKeluar: Number(row.pindah_keluar || 0),
    pasienSisaAkhir: Number(row.pasien_sisa_akhir || 0),
    statusKonfirmasi: String(row.status_konfirmasi || '').toLowerCase().includes('nihil')
      ? 'Nihil - Tidak Ada Mutasi'
      : 'Terkonfirmasi - Ada Pasien/Mutasi',
    catatanOperan: String(row.catatan_operan || ''),
    timestampKonfirmasi: String(row.timestamp_konfirmasi || row.updated_at || new Date().toISOString()),
  };
}

export async function fetchPublicRanapTvSupabase(): Promise<RanapPublicTvSummary> {
  const sb = requireClient();
  const [bedsRpc, extrasRpc] = await Promise.all([
    sb.rpc('get_public_ranap_tv_summary'),
    sb.rpc('get_public_ranap_tv_extras'),
  ]);
  if (bedsRpc.error) {
    throw new Error(
      bedsRpc.error.message.includes('get_public_ranap_tv_summary')
        ? 'Layar TV publik belum aktif di Supabase. Jalankan file supabase_seed_ranap.sql di SQL Editor Supabase.'
        : bedsRpc.error.message
    );
  }
  const rows = (bedsRpc.data || []) as Record<string, unknown>[];
  const beds: RanapBed[] =
    rows.length > 0
      ? rows.map((r) => ({
          id: String(r.id),
          kodeBed: String(r.id),
          kodeZona: String(r.kode_zona) as RanapZoneCode,
          namaZona: String(r.nama_zona),
          lantai: String(r.lantai),
          peruntukan: String(r.peruntukan),
          noKamar: String(r.no_kamar),
          noBed: String(r.no_bed),
          kelas: String(r.kelas) as RanapBed['kelas'],
          statusBed: String(r.status_bed) as RanapBedStatus,
          catatanBed: '',
          updatedAt: String(r.updated_at || new Date().toISOString()),
        }))
      : buildInitialRanapBeds();

  const summary = buildPublicTvSummary(beds);
  if (!extrasRpc.error && Array.isArray(extrasRpc.data)) {
    const extRows = extrasRpc.data as Array<{
      kode_zona?: string;
      rencana_pulang?: number;
      bayi_rawat_gabung?: number;
    }>;
    let totRp = 0;
    let totBayi = 0;
    const mapExt = new Map<string, { rp: number; bayi: number }>();
    for (const r of extRows) {
      const k = String(r.kode_zona || '');
      const rp = Number(r.rencana_pulang || 0);
      const bayi = Number(r.bayi_rawat_gabung || 0);
      mapExt.set(k, { rp, bayi });
      totRp += rp;
      totBayi += bayi;
    }
    summary.totals.rencanaPulang = totRp;
    summary.totals.bayiRawatGabung = totBayi;
    summary.zones = summary.zones.map((z) => {
      const e = mapExt.get(z.kodeZona);
      return e ? { ...z, rencanaPulang: e.rp, bayiRawatGabung: e.bayi } : z;
    });
  }
  return summary;
}

async function loadRanapBundle(): Promise<RanapBootstrapBundle> {
  const sb = requireClient();
  const [bedsRes, epsRes, qRes, setRes, bayiRes, sensusRes] = await Promise.all([
    sb.from('ranap_beds').select('*').order('kode_bed', { ascending: true }),
    sb.from('ranap_episodes').select('*').order('tgl_masuk', { ascending: false }).limit(2000),
    sb.from('ranap_quality_logs').select('*').order('tanggal', { ascending: false }).limit(1000),
    sb.from('ranap_settings').select('*').eq('id', 'DEFAULT').maybeSingle(),
    sb.from('ranap_bayi_rawat_gabung').select('*').order('created_at', { ascending: false }).limit(1000),
    sb.from('ranap_sensus_shift').select('*').order('tanggal', { ascending: false }).limit(2000),
  ]);
  if (bedsRes.error) {
    throw new Error(
      bedsRes.error.message.includes('ranap_beds')
        ? 'Tabel Rawat Inap belum tersedia di Supabase. Jalankan file supabase_seed_ranap.sql di SQL Editor Supabase.'
        : bedsRes.error.message
    );
  }
  const settingsRow = (setRes.data as Record<string, unknown>) || null;
  const bayiRows = bayiRes.error ? [] : ((bayiRes.data || []) as Record<string, unknown>[]);
  const episodes = ((epsRes.data || []) as Record<string, unknown>[]).map(mapEpisode);
  const bayiRawatGabung = bayiRows.map(mapBayi);
  const customJson =
    settingsRow?.custom_references && typeof settingsRow.custom_references === 'object'
      ? (settingsRow.custom_references as Record<string, unknown>)
      : {};
  const sensusShifts: RanapSensusShift[] = sensusRes.error
    ? (Array.isArray(customJson.sensusShifts) ? (customJson.sensusShifts as RanapSensusShift[]) : [])
    : ((sensusRes.data || []) as Record<string, unknown>[]).map(mapSensusShift);
  const asuhanFatmawati = Array.isArray(customJson.asuhanFatmawati)
    ? (customJson.asuhanFatmawati as FatmawatiAsuhanRecord[])
    : [];
  const fatmawatiTargets =
    customJson.fatmawatiTargets && typeof customJson.fatmawatiTargets === 'object'
      ? (customJson.fatmawatiTargets as Partial<Record<FatmawatiKinerjaKey, number | null>>)
      : {};
  return {
    beds: ((bedsRes.data || []) as Record<string, unknown>[]).map(mapBed),
    episodes,
    qualityLogs: ((qRes.data || []) as Record<string, unknown>[]).map(mapQualityLog),
    sensusShifts,
    bayiRawatGabung,
    asuhanFatmawati,
    fatmawatiTargets,
    settings: mapSettings(settingsRow),
    references: mapReferences(settingsRow),
  };
}

export async function handleRanapSupabaseRequest<T>(
  rawPath: string,
  method: string,
  body: Record<string, unknown>,
  user: UserProfile | null
): Promise<T | null> {
  if (!rawPath.startsWith('/api/ranap')) return null;
  if (!user) throw new Error('Sesi pengguna tidak valid.');
  const sb = requireClient();

  if (rawPath === '/api/ranap/bootstrap' && method === 'GET') {
    const ranap = await loadRanapBundle();
    return { ranap } as unknown as T;
  }

  if (rawPath === '/api/ranap/intensive-beds' && method === 'GET') {
    const payload = await listReadyIntensiveBedsSupabase(user);
    return payload as unknown as T;
  }

  if (rawPath === '/api/ranap/episodes/admit-intensive' && method === 'POST') {
    if (!(user.unitCode === 'ALL' || ['RI', 'IGD', 'VK', 'ICU', 'IBS'].includes(user.unitCode))) {
      throw new Error('Tidak memiliki izin melakukan admisi ke ruang intensif.');
    }
    const targetIpiBedId = String(body.targetIpiBedId || '').trim();
    if (!targetIpiBedId) {
      throw new Error('Bed ruang intensif tujuan wajib dipilih.');
    }
    const { episode, ipiBed, isReadmission } = await admitIntensiveEpisodeFromRanapSupabase(user, targetIpiBedId, {
      noRm: body.noRm,
      namaPasien: body.namaPasien,
      nik: body.nik,
      jenisKelamin: body.jenisKelamin,
      tanggalLahir: body.tanggalLahir,
      jenisJaminan: body.jenisJaminan,
      asalMasuk: body.asalMasuk || 'IGD',
      tglMasuk: body.tglMasuk || getTodayWibIso(),
      jamMasuk: body.jamMasuk || getCurrentWibTime(),
      sifMasuk: body.sifMasuk || 'SIF 1',
      dpjpUtama: body.dpjp || body.dpjpUtama || '',
      kodeIcd10: body.kodeIcd10 || '',
      diagnosisMasuk: body.diagnosisMasuk || '',
      alatBantuNapas: body.alatBantuNapas || 'Tanpa Alat',
      statusInfeksius: body.statusPasien || 'Non Infeksius',
      risikoJatuh: body.skorRisikoJatuh || '',
      identifikasiPasien: body.identifikasiPasien || 'Ya',
      catatanKlinis: body.catatanKlinis || '',
    });
    const [ranap, readyPayload] = await Promise.all([
      loadRanapBundle(),
      listReadyIntensiveBedsSupabase(user),
    ]);
    return {
      ranap,
      ipiEpisode: episode,
      ...readyPayload,
      message: `Pasien ${episode.namaPasien} berhasil didaftarkan langsung ke ${ipiBed.namaUnit} · ${ipiBed.noBed}${isReadmission ? ' (Terdeteksi Readmission)' : ''}.`,
    } as unknown as T;
  }

  // Update bed status (CLEANING -> READY or MAINTENANCE)
  const bedMatch = rawPath.match(/^\/api\/ranap\/beds\/([^/]+)$/);
  if (bedMatch && method === 'PATCH') {
    const bedId = decodeURIComponent(bedMatch[1]);
    const statusBed = String(body.statusBed || 'READY') as RanapBedStatus;
    if (statusBed === 'OCCUPIED') {
      throw new Error('Status OCCUPIED hanya berubah melalui proses Admisi pasien.');
    }
    const { data: bedRow, error: findErr } = await sb.from('ranap_beds').select('kode_zona, nama_zona').eq('id', bedId).single();
    if (findErr || !bedRow) throw new Error('Tempat tidur tidak ditemukan.');
    if (!canWriteRanapZone(user, String(bedRow.kode_zona) as RanapZoneCode)) {
      throw new Error(`Akses ditolak: Anda hanya dapat mengubah status bed di zona Anda (${String(bedRow.nama_zona)} terkunci read-only).`);
    }
    const { error } = await sb
      .from('ranap_beds')
      .update({
        status_bed: statusBed,
        catatan_bed: String(body.catatanBed ?? ''),
        active_episode_id: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', bedId);
    if (error) throw new Error(error.message);
    return { ranap: await loadRanapBundle(), message: 'Status tempat tidur diperbarui.' } as unknown as T;
  }

  // Admission
  if (rawPath === '/api/ranap/episodes' && method === 'POST') {
    const bedId = String(body.bedId || '').trim();
    const { data: bedRow, error: bedErr } = await sb.from('ranap_beds').select('*').eq('id', bedId).single();
    if (bedErr || !bedRow) throw new Error('Tempat tidur tujuan tidak ditemukan.');
    if (!canWriteRanapZone(user, String(bedRow.kode_zona) as RanapZoneCode)) {
      throw new Error(`Akses ditolak: Anda hanya dapat menginput admisi pada zona Anda (${String(bedRow.nama_zona)} terkunci read-only).`);
    }
    if (bedRow.status_bed !== 'READY') throw new Error('Tempat tidur tidak berstatus READY.');

    const nowIso = new Date().toISOString();
    const tglMasuk = String(body.tglMasuk || getTodayWibIso()).slice(0, 10);
    const tanggalLahir = String(body.tanggalLahir || '1985-01-01').slice(0, 10);
    const age = computeRanapAgeGroup(tanggalLahir, tglMasuk);
    const jamBedReady = String(body.jamBedReady || '').slice(0, 5);
    const jamMasuk = String(body.jamMasuk || getCurrentWibTime()).slice(0, 5);
    const id = `RNP-${tglMasuk.slice(0, 4)}-${Date.now().toString(36).slice(-5).toUpperCase()}`;

    const ep: RanapEpisode = {
      id,
      timestampInput: nowIso,
      periodeBulan: tglMasuk.slice(0, 7),
      periodeTriwulan: getQuarterFromIso(tglMasuk),
      tahun: Number(tglMasuk.slice(0, 4)),
      sifMasuk: (body.sifMasuk as ShiftCode) || 'SIF 1',
      petugasInput: user.namaLengkap,
      kodeZona: String(bedRow.kode_zona) as RanapZoneCode,
      namaZona: String(bedRow.nama_zona),
      noKamar: String(bedRow.no_kamar),
      noBed: String(bedRow.no_bed),
      kelasPerawatan: String(bedRow.kelas) as RanapEpisode['kelasPerawatan'],
      bedId,
      statusRawat: 'DIRAWAT',
      noRm: String(body.noRm || '').trim(),
      namaPasien: String(body.namaPasien || '').trim(),
      nik: String(body.nik || '').trim(),
      jenisKelamin: body.jenisKelamin === 'Perempuan' ? 'Perempuan' : 'Laki-laki',
      tanggalLahir,
      usiaThn: age.usiaThn,
      kategoriUsia: age.kategoriUsia,
      jenisJaminan: String(body.jenisJaminan || 'BPJS Kesehatan'),
      asalMasuk: String(body.asalMasuk || 'IGD'),
      asalFaskes: String(body.asalFaskes || 'Datang Sendiri'),
      jenisKunjungan: body.jenisKunjungan === 'Lama' ? 'Lama' : 'Baru',
      statusPasien: body.statusPasien === 'Infeksius' ? 'Infeksius' : 'Non Infeksius',
      tglMasuk,
      jamBedReady,
      jamMasuk,
      durasiTransferMenit: jamBedReady ? diffMinutesWrap(jamBedReady, jamMasuk) : null,
      dpjp: String(body.dpjp || ''),
      spesialisasi: String(body.spesialisasi || ''),
      kodeIcd10: String(body.kodeIcd10 || '').trim().toUpperCase(),
      diagnosisMasuk: String(body.diagnosisMasuk || '').trim(),
      diagnosisKeluar: '',
      kasusTb: body.kasusTb === 'Ya' ? 'Ya' : 'Tidak',
      identifikasiPasien: body.identifikasiPasien === 'Tidak' ? 'Tidak' : 'Ya',
      skorRisikoJatuh: (body.skorRisikoJatuh as RanapEpisode['skorRisikoJatuh']) || 'Rendah',
      asesmenKepSelesai: String(body.asesmenKepSelesai || ''),
      asesmenMedisSelesai: String(body.asesmenMedisSelesai || ''),
      statusAsesmen24J: evaluateAsesmen24JStatus(String(body.asesmenKepSelesai || ''), String(body.asesmenMedisSelesai || '')),
      upayaCegahJatuh: body.upayaCegahJatuh === 'Tidak' ? 'Tidak' : 'Ya',
      kejadianJatuhCacat: 'Tidak',
      kejadianHais: 'Tidak',
      kejadianIdo: 'Tidak',
      jenisInsiden: 'Tidak Cedera',
      sasaranKeselamatan: String(body.sasaranKeselamatan || 'SKP 1 · Ketepatan Identifikasi Pasien'),
      surveilancePpi: 'Tidak Ada',
      rencanaPulang: Boolean(body.rencanaPulang),
      tglKeluar: '',
      jamAccPulang: '',
      jamKeluar: '',
      durasiDokumenPulangMenit: null,
      caraKeluar: '',
      kategoriMeninggal: '',
      lamaDirawatLos: null,
      alasanRujuk: '',
      alasanAps: '',
      catatanKlinis: String(body.catatanKlinis || ''),
      updatedAt: nowIso,
    };

    const { error: insErr } = await sb.from('ranap_episodes').insert(episodeToDb(ep));
    if (insErr) throw new Error(insErr.message);

    await sb
      .from('ranap_beds')
      .update({ status_bed: 'OCCUPIED', active_episode_id: ep.id, updated_at: nowIso })
      .eq('id', bedId);

    return { ranap: await loadRanapBundle(), episode: ep, message: `Admisi ${ep.namaPasien} berhasil.` } as unknown as T;
  }

  // Update episode (edit / quality)
  const epQualityMatch = rawPath.match(/^\/api\/ranap\/episodes\/([^/]+)\/quality$/);
  if (epQualityMatch && method === 'POST') {
    const id = decodeURIComponent(epQualityMatch[1]);
    const { data: epRow, error: epErr } = await sb.from('ranap_episodes').select('*').eq('id', id).single();
    if (epErr || !epRow) throw new Error('Episode pasien tidak ditemukan.');
    if (!canWriteRanapZone(user, String(epRow.kode_zona) as RanapZoneCode)) {
      throw new Error('Akses ditolak: Anda hanya dapat mencatat mutu & visite untuk pasien di zona Anda.');
    }
    const nowIso = new Date().toISOString();
    const asesmenKep = String(body.asesmenKepSelesai ?? epRow.asesmen_kep_selesai ?? '');
    const asesmenMed = String(body.asesmenMedisSelesai ?? epRow.asesmen_medis_selesai ?? '');
    const { error: updErr } = await sb
      .from('ranap_episodes')
      .update({
        asesmen_kep_selesai: asesmenKep,
        asesmen_medis_selesai: asesmenMed,
        status_asesmen_24j: evaluateAsesmen24JStatus(asesmenKep, asesmenMed),
        identifikasi_pasien: body.identifikasiPasien ?? epRow.identifikasi_pasien,
        upaya_cegah_jatuh: body.upayaCegahJatuh ?? epRow.upaya_cegah_jatuh,
        skor_risiko_jatuh: body.skorRisikoJatuh ?? epRow.skor_risiko_jatuh,
        kejadian_jatuh_cacat: body.kejadianJatuhCacat ?? epRow.kejadian_jatuh_cacat,
        kejadian_hais: body.kejadianHais ?? epRow.kejadian_hais,
        kejadian_ido: body.kejadianIdo ?? epRow.kejadian_ido,
        jenis_insiden: body.jenisInsiden ?? epRow.jenis_insiden,
        sasaran_keselamatan: body.sasaranKeselamatan ?? epRow.sasaran_keselamatan,
        surveilance_ppi: body.surveilancePpi ?? epRow.surveilance_ppi,
        rencana_pulang: body.rencanaPulang !== undefined ? Boolean(body.rencanaPulang) : Boolean(epRow.rencana_pulang),
        updated_at: nowIso,
      })
      .eq('id', id);
    if (updErr) throw new Error(updErr.message);

    if (body.jamVisite) {
      const tgl = String(body.tanggalVisite || getTodayWibIso()).slice(0, 10);
      const jamVisite = String(body.jamVisite).slice(0, 5);
      await sb.from('ranap_quality_logs').insert({
        id: `VSL-${Date.now().toString(36).toUpperCase()}`,
        tanggal: tgl,
        periode_bulan: tgl.slice(0, 7),
        kode_zona: epRow.kode_zona,
        nama_zona: epRow.nama_zona,
        episode_id: id,
        no_rm: epRow.no_rm,
        nama_pasien: epRow.nama_pasien,
        dpjp: epRow.dpjp,
        jam_visite: jamVisite,
        visite_oleh: String(body.visiteOleh || epRow.dpjp),
        status_visite: isVisiteTimeCompliant(jamVisite) ? 'Patuh' : 'Tidak Patuh',
        observasi_identifikasi: body.identifikasiPasien === 'Tidak' ? 'Tidak' : 'Ya',
        observasi_jatuh: body.upayaCegahJatuh === 'Tidak' ? 'Tidak' : 'Ya',
        petugas_pencatat: user.namaLengkap,
      });
    }
    return { ranap: await loadRanapBundle(), message: 'Data mutu & visite harian tersimpan.' } as unknown as T;
  }

  // Transfer / Mutasi (supports same-zone, cross-zone RPC, and integrated transfer to Intensive Care / IPI)
  const epTransferMatch = rawPath.match(/^\/api\/ranap\/episodes\/([^/]+)\/transfer$/);
  if (epTransferMatch && method === 'POST') {
    const id = decodeURIComponent(epTransferMatch[1]);
    const targetIpiBedId = String(body.targetIpiBedId || '').trim();
    const targetBedId = String(body.targetBedId || '').trim();
    const { data: epRow } = await sb.from('ranap_episodes').select('*').eq('id', id).single();
    if (!epRow) throw new Error('Episode pasien tidak ditemukan.');
    if (!canWriteRanapZone(user, String(epRow.kode_zona) as RanapZoneCode)) {
      throw new Error(`Akses ditolak: Anda hanya dapat memutasi pasien dari zona milik Anda (${String(epRow.nama_zona)}).`);
    }
    if (String(epRow.status_rawat) !== 'DIRAWAT') {
      throw new Error('Hanya pasien berstatus DIRAWAT yang dapat dimutasi.');
    }

    const tglMutasi = String(body.tglMutasi || getTodayWibIso()).slice(0, 10);
    const jamMutasi = String(body.jamMutasi || getCurrentWibTime()).slice(0, 5);

    if (targetIpiBedId) {
      const catatan = String(body.catatanKlinis || '').trim();
      const { episode: ipiEp, ipiBed, isReadmission } = await admitIntensiveEpisodeFromRanapSupabase(
        user,
        targetIpiBedId,
        {
          noRm: epRow.no_rm,
          namaPasien: epRow.nama_pasien,
          nik: epRow.nik || '',
          jenisKelamin: epRow.jenis_kelamin === 'Perempuan' ? 'P' : 'L',
          tanggalLahir: epRow.tanggal_lahir || '',
          jenisJaminan: epRow.jenis_jaminan || 'BPJS Kesehatan',
          asalMasuk: epRow.nama_zona || 'Rawat Inap',
          tglMasuk: tglMutasi,
          jamMasuk: jamMutasi,
          sifMasuk: String(body.sifMasuk || 'SIF 1'),
          dpjpUtama: epRow.dpjp || '',
          kodeIcd10: epRow.kode_icd10 || '',
          diagnosisMasuk: epRow.diagnosis_masuk || '',
          alatBantuNapas: String(body.alatBantuNapas || 'Tanpa Alat'),
          statusInfeksius: epRow.status_pasien || 'Non Infeksius',
          risikoJatuh: epRow.skor_risiko_jatuh || '',
          identifikasiPasien: epRow.identifikasi_pasien || 'Ya',
          catatanKlinis: catatan,
        }
      );

      const nowIso = new Date().toISOString();
      const prevCatatan = String(epRow.catatan_klinis || '').trim();
      const nextCatatan = catatan
        ? `${prevCatatan ? `${prevCatatan} | ` : ''}Mutasi ${ipiBed.kodeUnit}: ${catatan}`
        : prevCatatan;

      const { error: epErr } = await sb
        .from('ranap_episodes')
        .update({
          status_rawat: 'PINDAH_ZONA',
          tgl_keluar: tglMutasi,
          jam_keluar: jamMutasi,
          cara_keluar: `Pindah Ruang Intensif (${ipiBed.kodeUnit})`,
          lama_dirawat_los: calculateLosDays(String(epRow.tgl_masuk), tglMutasi),
          rencana_pulang: false,
          catatan_klinis: nextCatatan,
          updated_at: nowIso,
        })
        .eq('id', id);
      if (epErr) throw new Error(epErr.message);

      if (epRow.bed_id) {
        const { error: bedErr } = await sb
          .from('ranap_beds')
          .update({
            status_bed: 'CLEANING',
            active_episode_id: null,
            catatan_bed: `Pembersihan pasca mutasi ke ${ipiBed.kodeUnit} (${ipiBed.noBed})`,
            updated_at: nowIso,
          })
          .eq('id', String(epRow.bed_id));
        if (bedErr) throw new Error(bedErr.message);
      }

      const [ranap, readyPayload] = await Promise.all([
        loadRanapBundle(),
        listReadyIntensiveBedsSupabase(user),
      ]);
      return {
        ranap,
        ipiEpisode: ipiEp,
        ...readyPayload,
        message: `Mutasi ke ${ipiBed.namaUnit} · ${ipiBed.noBed} berhasil${isReadmission ? ' (Terdeteksi Readmission)' : ''}. Bed lama otomatis berstatus CLEANING.`,
      } as unknown as T;
    }

    const { data: rpcRes, error: rpcErr } = await sb.rpc('transfer_ranap_episode', {
      p_episode_id: id,
      p_target_bed_id: targetBedId,
      p_tgl_mutasi: tglMutasi,
      p_jam_mutasi: jamMutasi,
      p_sif_masuk: String(body.sifMasuk || 'SIF 1'),
      p_catatan_klinis: String(body.catatanKlinis || ''),
    });
    if (rpcErr) {
      throw new Error(
        rpcErr.message.includes('transfer_ranap_episode')
          ? 'Fungsi mutasi zona belum dipasang di Supabase. Jalankan skrip supabase_migrate_ranap_zones.sql di Supabase SQL Editor.'
          : rpcErr.message
      );
    }
    const sameZone = Boolean((rpcRes as Record<string, unknown> | null)?.sameZone);
    return { ranap: await loadRanapBundle(), message: sameZone ? 'Mutasi kamar berhasil.' : 'Pindah zona lintas ruangan berhasil.' } as unknown as T;
  }

  // Discharge / Pulang
  const epDischargeMatch = rawPath.match(/^\/api\/ranap\/episodes\/([^/]+)\/discharge$/);
  if (epDischargeMatch && method === 'POST') {
    const id = decodeURIComponent(epDischargeMatch[1]);
    const { data: epRow } = await sb.from('ranap_episodes').select('*').eq('id', id).single();
    if (!epRow) throw new Error('Episode pasien tidak ditemukan.');
    if (!canWriteRanapZone(user, String(epRow.kode_zona) as RanapZoneCode)) {
      throw new Error(`Akses ditolak: Anda hanya dapat memproses kepulangan pasien di zona Anda (${String(epRow.nama_zona)}).`);
    }
    const nowIso = new Date().toISOString();
    const tglKeluar = String(body.tglKeluar || getTodayWibIso()).slice(0, 10);
    const jamAccPulang = String(body.jamAccPulang || '').slice(0, 5);
    const jamKeluar = String(body.jamKeluar || getCurrentWibTime()).slice(0, 5);
    const caraKeluar = String(body.caraKeluar || 'Pulang Sembuh / Perbaikan');
    const isMeninggal = caraKeluar.toLowerCase().includes('meninggal');
    const isDirujuk = caraKeluar.toLowerCase().includes('dirujuk');
    const isPindah = caraKeluar.toLowerCase().includes('pindah');
    const statusRawat: RanapEpisode['statusRawat'] = isMeninggal
      ? 'MENINGGAL'
      : isDirujuk
        ? 'DIRUJUK'
        : isPindah
          ? 'PINDAH_ZONA'
          : 'PULANG';
    const kategoriMeninggal = caraKeluar.includes('< 48') ? '< 48 Jam' : caraKeluar.includes('>= 48') ? '>= 48 Jam' : '';

    await sb
      .from('ranap_episodes')
      .update({
        status_rawat: statusRawat,
        tgl_keluar: tglKeluar,
        jam_acc_pulang: jamAccPulang,
        jam_keluar: jamKeluar,
        durasi_dokumen_pulang_menit: jamAccPulang ? diffMinutesWrap(jamAccPulang, jamKeluar) : null,
        cara_keluar: caraKeluar,
        kategori_meninggal: kategoriMeninggal,
        lama_dirawat_los: calculateLosDays(String(epRow.tgl_masuk), tglKeluar),
        diagnosis_keluar: String(body.diagnosisKeluar || epRow.diagnosis_masuk || ''),
        alasan_rujuk: String(body.alasanRujuk || ''),
        alasan_aps: String(body.alasanAps || ''),
        rencana_pulang: false,
        updated_at: nowIso,
      })
      .eq('id', id);

    await sb
      .from('ranap_beds')
      .update({ status_bed: 'CLEANING', active_episode_id: null, catatan_bed: 'Pembersihan pasca pasien pulang', updated_at: nowIso })
      .eq('id', epRow.bed_id);

    if (body.pulangkanBayiRg !== false) {
      await sb
        .from('ranap_bayi_rawat_gabung')
        .update({
          status_bayi: 'PULANG_BERSAMA_IBU',
          tgl_keluar: tglKeluar,
          jam_keluar: jamKeluar,
          alasan_status: 'Pulang bersama Ibu',
          updated_at: nowIso,
        })
        .eq('episode_ibu_id', id)
        .eq('status_bayi', 'RAWAT_GABUNG');
    }

    return { ranap: await loadRanapBundle(), message: 'Proses pulang pasien selesai. Bed dialihkan ke CLEANING.' } as unknown as T;
  }

  // Edit / Delete episode
  const epIdMatch = rawPath.match(/^\/api\/ranap\/episodes\/([^/]+)$/);
  if (epIdMatch && method === 'PUT') {
    const id = decodeURIComponent(epIdMatch[1]);
    const nowIso = new Date().toISOString();
    const { data: epRow } = await sb.from('ranap_episodes').select('*').eq('id', id).single();
    if (!epRow) throw new Error('Episode pasien tidak ditemukan.');
    if (!canWriteRanapZone(user, String(epRow.kode_zona) as RanapZoneCode)) {
      throw new Error(`Akses ditolak: Anda hanya dapat mengubah episode pasien di zona Anda (${String(epRow.nama_zona)} terkunci read-only).`);
    }
    const tglLahir = String(body.tanggalLahir || epRow.tanggal_lahir).slice(0, 10);
    const age = computeRanapAgeGroup(tglLahir, String(epRow.tgl_masuk));
    const { error } = await sb
      .from('ranap_episodes')
      .update({
        no_rm: String(body.noRm ?? epRow.no_rm),
        nama_pasien: String(body.namaPasien ?? epRow.nama_pasien),
        nik: String(body.nik ?? epRow.nik),
        jenis_kelamin: body.jenisKelamin ?? epRow.jenis_kelamin,
        tanggal_lahir: tglLahir,
        usia_thn: age.usiaThn,
        kategori_usia: age.kategoriUsia,
        jenis_jaminan: String(body.jenisJaminan ?? epRow.jenis_jaminan),
        asal_masuk: String(body.asalMasuk ?? epRow.asal_masuk),
        asal_faskes: String(body.asalFaskes ?? epRow.asal_faskes),
        dpjp: String(body.dpjp ?? epRow.dpjp),
        kode_icd10: String(body.kodeIcd10 ?? epRow.kode_icd10).toUpperCase(),
        diagnosis_masuk: String(body.diagnosisMasuk ?? epRow.diagnosis_masuk),
        status_pasien: String(body.statusPasien ?? epRow.status_pasien),
        kasus_tb: String(body.kasusTb ?? epRow.kasus_tb),
        catatan_klinis: String(body.catatanKlinis ?? epRow.catatan_klinis),
        rencana_pulang: body.rencanaPulang !== undefined ? Boolean(body.rencanaPulang) : Boolean(epRow.rencana_pulang),
        updated_at: nowIso,
      })
      .eq('id', id);
    if (error) throw new Error(error.message);
    return { ranap: await loadRanapBundle(), message: 'Data episode diperbarui.' } as unknown as T;
  }

  if (epIdMatch && method === 'DELETE') {
    if (!canDeleteRanapEpisode(user)) {
      throw new Error('Hanya Kepala Unit Rawat Inap atau Super Admin yang dapat menghapus episode.');
    }
    const id = decodeURIComponent(epIdMatch[1]);
    const { data: epRow } = await sb.from('ranap_episodes').select('*').eq('id', id).maybeSingle();
    if (!epRow) throw new Error('Episode pasien tidak ditemukan.');
    if (epRow.status_rawat === 'DIRAWAT') {
      await sb
        .from('ranap_beds')
        .update({ status_bed: 'READY', active_episode_id: null, updated_at: new Date().toISOString() })
        .eq('id', epRow.bed_id);
    }
    const { error } = await sb.from('ranap_episodes').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return { ranap: await loadRanapBundle(), message: 'Episode dihapus.' } as unknown as T;
  }

  // Settings
  if (rawPath === '/api/ranap/settings' && method === 'PUT') {
    if (!canEditRanapTargets(user)) {
      throw new Error('Hanya Manajemen, Super Admin, atau Kepala Unit Rawat Inap yang dapat mengubah target.');
    }
    const { error } = await sb.from('ranap_settings').upsert({
      id: 'DEFAULT',
      bor_min: Number(body.borMin ?? 60),
      bor_max: Number(body.borMax ?? 85),
      alos_min: Number(body.alosMin ?? 3),
      alos_max: Number(body.alosMax ?? 9),
      toi_min: Number(body.toiMin ?? 1),
      toi_max: Number(body.toiMax ?? 3),
      bto_min_thn: Number(body.btoMinThn ?? 40),
      bto_max_thn: Number(body.btoMaxThn ?? 50),
      ndr_max_permil: Number(body.ndrMaxPermil ?? 25),
      gdr_max_permil: Number(body.gdrMaxPermil ?? 45),
      target_asesmen_24j: Number(body.targetAsesmen24J ?? 100),
      target_visite: Number(body.targetVisite ?? 80),
      target_jatuh: Number(body.targetJatuh ?? 100),
      target_identifikasi: Number(body.targetIdentifikasi ?? 100),
      target_aps_max: Number(body.targetApsMax ?? 5),
      target_hais_max: Number(body.targetHaisMax ?? 1.5),
      target_transfer_menit: Number(body.targetTransferMenit ?? 60),
      target_pulang_menit: Number(body.targetPulangMenit ?? 120),
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    return { ranap: await loadRanapBundle(), message: 'Pengaturan target mutu Rawat Inap disimpan.' } as unknown as T;
  }

  // --- BAYI RAWAT GABUNG (NON-BOR KEMENKES) ---
  if (rawPath === '/api/ranap/bayi' && method === 'POST') {
    const episodeIbuId = String(body.episodeIbuId || '').trim();
    const { data: motherRow, error: mErr } = await sb.from('ranap_episodes').select('*').eq('id', episodeIbuId).single();
    if (mErr || !motherRow) throw new Error('Episode Ibu tidak ditemukan.');
    if (!canWriteRanapZone(user, String(motherRow.kode_zona) as RanapZoneCode)) {
      throw new Error(`Akses ditolak: Anda hanya dapat mencatat Bayi Rawat Gabung di zona Anda (${String(motherRow.nama_zona)}).`);
    }
    const namaBayi = String(body.namaBayi || '').trim();
    if (!namaBayi) throw new Error('Nama Bayi wajib diisi.');
    const nowIso = new Date().toISOString();
    const tglLahir = String(body.tglLahir || motherRow.tgl_masuk || getTodayWibIso()).slice(0, 10);
    const statusBayi = String(body.statusBayi || 'RAWAT_GABUNG') as RanapBayiStatus;
    const tglKeluar = statusBayi === 'RAWAT_GABUNG' ? null : String(body.tglKeluar || getTodayWibIso()).slice(0, 10);
    const jamKeluar = statusBayi === 'RAWAT_GABUNG' ? '' : String(body.jamKeluar || getCurrentWibTime()).slice(0, 5);
    const existingId = String(body.id || '').trim();

    if (existingId) {
      const { error } = await sb
        .from('ranap_bayi_rawat_gabung')
        .update({
          no_rm_bayi: String(body.noRmBayi ?? '').trim(),
          nama_bayi: namaBayi,
          jenis_kelamin: body.jenisKelamin === 'Perempuan' ? 'Perempuan' : 'Laki-laki',
          tgl_lahir: tglLahir,
          jam_lahir: String(body.jamLahir ?? '').slice(0, 5),
          berat_lahir_gram: body.beratLahirGram !== '' && body.beratLahirGram != null ? Number(body.beratLahirGram) : null,
          cara_lahir: String(body.caraLahir || 'Normal / Spontan'),
          dpjp_anak: String(body.dpjpAnak ?? '').trim(),
          status_bayi: statusBayi,
          tgl_keluar: tglKeluar,
          jam_keluar: jamKeluar,
          alasan_status: String(body.alasanStatus ?? '').trim(),
          catatan_klinis: String(body.catatanKlinis ?? '').trim(),
          updated_at: nowIso,
        })
        .eq('id', existingId);
      if (error) throw new Error(error.message.includes('ranap_bayi_rawat_gabung') ? 'Tabel Bayi Rawat Gabung belum ada. Jalankan supabase_migrate_ranap_update.sql di SQL Editor Supabase.' : error.message);
      return { ranap: await loadRanapBundle(), message: `Data Bayi Rawat Gabung ${namaBayi} diperbarui.` } as unknown as T;
    }

    const newId = `BRG-${tglLahir.slice(0, 4)}-${Date.now().toString(36).slice(-5).toUpperCase()}`;
    const { error } = await sb.from('ranap_bayi_rawat_gabung').insert({
      id: newId,
      episode_ibu_id: episodeIbuId,
      no_rm_ibu: String(motherRow.no_rm || ''),
      nama_ibu: String(motherRow.nama_pasien || ''),
      kode_zona: String(motherRow.kode_zona),
      nama_zona: String(motherRow.nama_zona),
      no_kamar: String(motherRow.no_kamar),
      no_bed: String(motherRow.no_bed),
      no_rm_bayi: String(body.noRmBayi || '').trim(),
      nama_bayi: namaBayi,
      jenis_kelamin: body.jenisKelamin === 'Perempuan' ? 'Perempuan' : 'Laki-laki',
      tgl_lahir: tglLahir,
      jam_lahir: String(body.jamLahir || getCurrentWibTime()).slice(0, 5),
      berat_lahir_gram: body.beratLahirGram !== '' && body.beratLahirGram != null ? Number(body.beratLahirGram) : null,
      cara_lahir: String(body.caraLahir || 'Normal / Spontan'),
      dpjp_anak: String(body.dpjpAnak || '').trim(),
      status_bayi: statusBayi,
      tgl_keluar: tglKeluar,
      jam_keluar: jamKeluar,
      alasan_status: String(body.alasanStatus || '').trim(),
      catatan_klinis: String(body.catatanKlinis || '').trim(),
      petugas_input: user.namaLengkap,
      created_at: nowIso,
      updated_at: nowIso,
    });
    if (error) throw new Error(error.message.includes('ranap_bayi_rawat_gabung') ? 'Tabel Bayi Rawat Gabung belum ada. Jalankan supabase_migrate_ranap_update.sql di SQL Editor Supabase.' : error.message);
    return { ranap: await loadRanapBundle(), message: `Bayi Rawat Gabung ${namaBayi} berhasil dicatat (Non-BOR).` } as unknown as T;
  }

  const bayiStatusMatch = rawPath.match(/^\/api\/ranap\/bayi\/([^/]+)\/status$/);
  if (bayiStatusMatch && method === 'PATCH') {
    const id = decodeURIComponent(bayiStatusMatch[1]);
    const { data: bayiRow } = await sb.from('ranap_bayi_rawat_gabung').select('*').eq('id', id).single();
    if (!bayiRow) throw new Error('Data Bayi Rawat Gabung tidak ditemukan.');
    if (!canWriteRanapZone(user, String(bayiRow.kode_zona) as RanapZoneCode)) {
      throw new Error('Akses ditolak: Anda hanya dapat mengubah status Bayi RG di zona Anda.');
    }
    const statusBayi = String(body.statusBayi || bayiRow.status_bayi) as RanapBayiStatus;
    const { error } = await sb
      .from('ranap_bayi_rawat_gabung')
      .update({
        status_bayi: statusBayi,
        tgl_keluar: statusBayi === 'RAWAT_GABUNG' ? null : String(body.tglKeluar || getTodayWibIso()).slice(0, 10),
        jam_keluar: statusBayi === 'RAWAT_GABUNG' ? '' : String(body.jamKeluar || getCurrentWibTime()).slice(0, 5),
        alasan_status: String(body.alasanStatus ?? bayiRow.alasan_status ?? '').trim(),
        catatan_klinis: body.catatanKlinis !== undefined ? String(body.catatanKlinis).trim() : String(bayiRow.catatan_klinis || ''),
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);
    if (error) throw new Error(error.message);
    return { ranap: await loadRanapBundle(), message: 'Status Bayi Rawat Gabung diperbarui.' } as unknown as T;
  }

  const bayiIdMatch = rawPath.match(/^\/api\/ranap\/bayi\/([^/]+)$/);
  if (bayiIdMatch && method === 'DELETE') {
    if (!canDeleteRanapEpisode(user)) {
      throw new Error('Hanya Kepala Unit Rawat Inap atau Super Admin yang dapat menghapus data Bayi Rawat Gabung.');
    }
    const id = decodeURIComponent(bayiIdMatch[1]);
    const { error } = await sb.from('ranap_bayi_rawat_gabung').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return { ranap: await loadRanapBundle(), message: 'Data Bayi Rawat Gabung dihapus.' } as unknown as T;
  }

  // --- CRUD MASTER BED RAWAT INAP ---
  if (rawPath === '/api/ranap/beds' && method === 'POST') {
    if (!canManageRanapMasters(user)) {
      throw new Error('Hanya Kepala Unit Rawat Inap, Manajemen, atau Super Admin yang dapat menambah Master Bed.');
    }
    const kodeZona = (String(body.kodeZona || 'Z01') in RANAP_ZONE_MAP ? String(body.kodeZona) : 'Z01') as RanapZoneCode;
    const zoneMeta = RANAP_ZONE_MAP[kodeZona];
    const noKamar = String(body.noKamar || '').trim();
    const noBed = String(body.noBed || '').trim();
    if (!noKamar || !noBed) throw new Error('Nomor Kamar dan Nomor Bed wajib diisi.');
    const slug = `${kodeZona}-${noKamar.replace(/[^A-Za-z0-9]/g, '').toUpperCase()}-${noBed.replace(/[^A-Za-z0-9]/g, '').toUpperCase()}-${Date.now().toString(36).slice(-2).toUpperCase()}`;
    const nowIso = new Date().toISOString();
    const { error } = await sb.from('ranap_beds').insert({
      id: slug,
      kode_bed: slug,
      kode_zona: kodeZona,
      nama_zona: zoneMeta.nama,
      lantai: zoneMeta.lantai,
      peruntukan: zoneMeta.peruntukan,
      no_kamar: noKamar,
      no_bed: noBed,
      kelas: String(body.kelas || 'Kelas 3'),
      status_bed: 'READY',
      catatan_bed: String(body.catatanBed || '').trim(),
      updated_at: nowIso,
    });
    if (error) throw new Error(error.message);
    return { ranap: await loadRanapBundle(), message: `Bed ${noKamar} · ${noBed} ditambahkan ke ${zoneMeta.nama}.` } as unknown as T;
  }

  if (bedMatch && method === 'PUT') {
    if (!canManageRanapMasters(user)) {
      throw new Error('Hanya Kepala Unit Rawat Inap, Manajemen, atau Super Admin yang dapat mengubah Master Bed.');
    }
    const bedId = decodeURIComponent(bedMatch[1]);
    const { data: bedRow } = await sb.from('ranap_beds').select('*').eq('id', bedId).single();
    if (!bedRow) throw new Error('Tempat tidur tidak ditemukan.');
    const kodeZona = (String(body.kodeZona || bedRow.kode_zona) in RANAP_ZONE_MAP ? String(body.kodeZona || bedRow.kode_zona) : String(bedRow.kode_zona)) as RanapZoneCode;
    const zoneMeta = RANAP_ZONE_MAP[kodeZona];
    const noKamar = String(body.noKamar ?? bedRow.no_kamar).trim();
    const noBed = String(body.noBed ?? bedRow.no_bed).trim();
    const kelas = String(body.kelas ?? bedRow.kelas);
    const nowIso = new Date().toISOString();
    const { error } = await sb
      .from('ranap_beds')
      .update({
        kode_zona: kodeZona,
        nama_zona: zoneMeta.nama,
        lantai: zoneMeta.lantai,
        peruntukan: zoneMeta.peruntukan,
        no_kamar: noKamar,
        no_bed: noBed,
        kelas,
        catatan_bed: body.catatanBed !== undefined ? String(body.catatanBed).trim() : String(bedRow.catatan_bed || ''),
        updated_at: nowIso,
      })
      .eq('id', bedId);
    if (error) throw new Error(error.message);
    if (bedRow.active_episode_id) {
      await sb
        .from('ranap_episodes')
        .update({
          kode_zona: kodeZona,
          nama_zona: zoneMeta.nama,
          no_kamar: noKamar,
          no_bed: noBed,
          kelas_perawatan: kelas,
          updated_at: nowIso,
        })
        .eq('id', bedRow.active_episode_id);
      await sb
        .from('ranap_bayi_rawat_gabung')
        .update({
          kode_zona: kodeZona,
          nama_zona: zoneMeta.nama,
          no_kamar: noKamar,
          no_bed: noBed,
          updated_at: nowIso,
        })
        .eq('episode_ibu_id', bedRow.active_episode_id)
        .eq('status_bayi', 'RAWAT_GABUNG');
    }
    return { ranap: await loadRanapBundle(), message: `Master Bed ${noKamar} · ${noBed} diperbarui.` } as unknown as T;
  }

  if (bedMatch && method === 'DELETE') {
    if (!canManageRanapMasters(user)) {
      throw new Error('Hanya Kepala Unit Rawat Inap, Manajemen, atau Super Admin yang dapat menghapus Master Bed.');
    }
    const bedId = decodeURIComponent(bedMatch[1]);
    const { data: bedRow } = await sb.from('ranap_beds').select('*').eq('id', bedId).single();
    if (!bedRow) throw new Error('Tempat tidur tidak ditemukan.');
    if (bedRow.status_bed === 'OCCUPIED' || bedRow.active_episode_id) {
      throw new Error('Bed sedang terisi pasien (OCCUPIED). Mutasikan atau pulangkan pasien terlebih dahulu.');
    }
    const { error } = await sb.from('ranap_beds').delete().eq('id', bedId);
    if (error) throw new Error(error.message);
    return { ranap: await loadRanapBundle(), message: 'Master Bed berhasil dihapus.' } as unknown as T;
  }

  // --- CRUD MASTER REFERENSI RAWAT INAP ---
  if (rawPath === '/api/ranap/references' && method === 'PUT') {
    if (!canManageRanapMasters(user)) {
      throw new Error('Hanya Kepala Unit Rawat Inap, Manajemen, atau Super Admin yang dapat mengubah referensi Rawat Inap.');
    }
    const sanitize = (arr: unknown, fb: string[]) =>
      Array.isArray(arr) ? Array.from(new Set(arr.map((v) => String(v || '').trim()).filter(Boolean))) : fb;
    const { data: prevSet } = await sb.from('ranap_settings').select('custom_references').eq('id', 'DEFAULT').maybeSingle();
    const prevCustom =
      prevSet?.custom_references && typeof prevSet.custom_references === 'object'
        ? (prevSet.custom_references as Record<string, unknown>)
        : {};
    const refs = {
      ...prevCustom,
      jaminan: sanitize(body.jaminan, DEFAULT_RANAP_REFERENCES.jaminan),
      asalMasuk: sanitize(body.asalMasuk, DEFAULT_RANAP_REFERENCES.asalMasuk),
      caraKeluar: sanitize(body.caraKeluar, DEFAULT_RANAP_REFERENCES.caraKeluar),
    };
    const { error } = await sb
      .from('ranap_settings')
      .update({ custom_references: refs, updated_at: new Date().toISOString() })
      .eq('id', 'DEFAULT');
    if (error) throw new Error(error.message.includes('custom_references') ? 'Kolom custom_references belum ada. Jalankan supabase_migrate_ranap_update.sql di SQL Editor Supabase.' : error.message);
    return { ranap: await loadRanapBundle(), message: 'Referensi Rawat Inap berhasil disimpan.' } as unknown as T;
  }

  // --- ASUHAN KEBIDANAN & 5 KINERJA ZONA FATMAWATI (Z01) ---
  if (rawPath === '/api/ranap/fatmawati-asuhan' && method === 'POST') {
    if (!canWriteRanapZone(user, 'Z01')) {
      throw new Error('Hanya Super Admin, Kepala Unit Rawat Inap, atau Koordinator Zona Fatmawati (Z01) yang dapat menyimpan Asuhan Kebidanan.');
    }
    const bundle = await loadRanapBundle();
    const list = Array.isArray(bundle.asuhanFatmawati) ? [...bundle.asuhanFatmawati] : [];
    const { data: prevSet } = await sb.from('ranap_settings').select('custom_references').eq('id', 'DEFAULT').maybeSingle();
    const prevCustom =
      prevSet?.custom_references && typeof prevSet.custom_references === 'object'
        ? (prevSet.custom_references as Record<string, unknown>)
        : {};

    const today = getFatmawatiWibToday();
    const tanggal = String(body.tanggal || today).slice(0, 10);
    const tahun = Number(tanggal.slice(0, 4)) || Number(today.slice(0, 4));
    const periodeBulan = tanggal.slice(0, 7);
    const validJenis: FatmawatiAsuhanJenis[] = ['HAMIL', 'NIFAS', 'BAYI_SEHAT'];
    const jenisRaw = String(body.jenisAsuhan || 'NIFAS') as FatmawatiAsuhanJenis;
    const jenisAsuhan: FatmawatiAsuhanJenis = validJenis.includes(jenisRaw) ? jenisRaw : 'NIFAS';
    const validStatus: FatmawatiAsuhanStatus[] = ['PEMANTAUAN', 'SELESAI', 'DIRUJUK'];
    const statusRaw = String(body.statusAsuhan || 'PEMANTAUAN') as FatmawatiAsuhanStatus;
    const statusAsuhan: FatmawatiAsuhanStatus = validStatus.includes(statusRaw) ? statusRaw : 'PEMANTAUAN';
    const statusKondisi: FatmawatiAsuhanKondisi =
      jenisAsuhan === 'NIFAS' && String(body.statusKondisi || 'NORMAL') === 'DENGAN_PENYULIT'
        ? 'DENGAN_PENYULIT'
        : 'NORMAL';
    const validShifts: ShiftCode[] = ['SIF 1', 'SIF 2', 'SIF 3'];
    const shiftRaw = String(body.shift || 'SIF 1') as ShiftCode;
    const shift: ShiftCode = validShifts.includes(shiftRaw) ? shiftRaw : 'SIF 1';
    const kbPascaNifas: 'Ya' | 'Tidak' =
      jenisAsuhan === 'NIFAS' && String(body.kbPascaNifas || 'Tidak') === 'Ya' ? 'Ya' : 'Tidak';
    const metodeKb = kbPascaNifas === 'Ya' ? String(body.metodeKb || 'Konseling Saja').trim() : '';

    const rawId = String(body.idAsuhan || '').trim();
    const existingIdx = rawId ? list.findIndex((r) => r.idAsuhan === rawId) : -1;
    const existing = existingIdx >= 0 ? list[existingIdx] : null;
    const idAsuhan = rawId || generateFatmawatiSeqId(list.map((r) => r.idAsuhan), tahun);

    const checklistInput =
      body.checklist && typeof body.checklist === 'object' ? (body.checklist as Record<string, unknown>) : {};
    const checklist: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(checklistInput)) checklist[k] = Boolean(v);

    const paramInput =
      body.parameterKhusus && typeof body.parameterKhusus === 'object'
        ? (body.parameterKhusus as Record<string, unknown>)
        : {};
    const parameterKhusus: Record<string, string> = {};
    for (const [k, v] of Object.entries(paramInput)) parameterKhusus[k] = String(v ?? '').trim();

    const record: FatmawatiAsuhanRecord = {
      idAsuhan,
      timestampInput: existing?.timestampInput || new Date().toISOString(),
      tanggal,
      jam: String(body.jam || existing?.jam || getCurrentWibTime()).slice(0, 5),
      periodeBulan,
      tahun,
      shift,
      jenisAsuhan,
      statusAsuhan,
      statusKondisi,
      kbPascaNifas,
      metodeKb,
      linkedEpisodeId: String(body.linkedEpisodeId ?? existing?.linkedEpisodeId ?? '').trim(),
      linkedBayiId: String(body.linkedBayiId ?? existing?.linkedBayiId ?? '').trim(),
      noKamar: String(body.noKamar ?? existing?.noKamar ?? '').trim(),
      noBed: String(body.noBed ?? existing?.noBed ?? '').trim(),
      noRm: String(body.noRm ?? existing?.noRm ?? '').trim(),
      namaPasien: String(body.namaPasien ?? existing?.namaPasien ?? '').trim(),
      bidanPenanggungJawab:
        String(body.bidanPenanggungJawab ?? existing?.bidanPenanggungJawab ?? user.namaLengkap ?? '').trim() ||
        'Bidan Fatmawati',
      tdSistolik: String(body.tdSistolik ?? existing?.tdSistolik ?? '').trim(),
      tdDiastolik: String(body.tdDiastolik ?? existing?.tdDiastolik ?? '').trim(),
      nadi: String(body.nadi ?? existing?.nadi ?? '').trim(),
      suhu: String(body.suhu ?? existing?.suhu ?? '').trim(),
      rr: String(body.rr ?? existing?.rr ?? '').trim(),
      parameterKhusus,
      soapS: String(body.soapS ?? existing?.soapS ?? '').trim(),
      soapO: String(body.soapO ?? existing?.soapO ?? '').trim(),
      soapA: String(body.soapA ?? existing?.soapA ?? '').trim(),
      soapP: String(body.soapP ?? existing?.soapP ?? '').trim(),
      checklist,
      catatanTambahan: String(body.catatanTambahan ?? existing?.catatanTambahan ?? '').trim(),
    };

    if (!record.namaPasien) throw new Error('Nama pasien wajib diisi.');
    if (existingIdx >= 0) list[existingIdx] = record;
    else list.unshift(record);

    const { error } = await sb
      .from('ranap_settings')
      .update({
        custom_references: { ...prevCustom, asuhanFatmawati: list },
        updated_at: new Date().toISOString(),
      })
      .eq('id', 'DEFAULT');
    if (error) throw new Error(error.message);
    return {
      record,
      ranap: await loadRanapBundle(),
      message: existing ? 'Asuhan Kebidanan Fatmawati diperbarui.' : 'Asuhan Kebidanan Fatmawati tersimpan.',
    } as unknown as T;
  }

  const ftmDelMatch = rawPath.match(/^\/api\/ranap\/fatmawati-asuhan\/([^/]+)$/);
  if (ftmDelMatch && method === 'DELETE') {
    if (!canDeleteRanapEpisode(user)) {
      throw new Error('Hanya Super Admin atau Kepala Unit Rawat Inap yang dapat menghapus Asuhan Fatmawati.');
    }
    const targetId = decodeURIComponent(ftmDelMatch[1]);
    const bundle = await loadRanapBundle();
    const list = (bundle.asuhanFatmawati || []).filter((r) => r.idAsuhan !== targetId);
    const { data: prevSet } = await sb.from('ranap_settings').select('custom_references').eq('id', 'DEFAULT').maybeSingle();
    const prevCustom =
      prevSet?.custom_references && typeof prevSet.custom_references === 'object'
        ? (prevSet.custom_references as Record<string, unknown>)
        : {};
    const { error } = await sb
      .from('ranap_settings')
      .update({
        custom_references: { ...prevCustom, asuhanFatmawati: list },
        updated_at: new Date().toISOString(),
      })
      .eq('id', 'DEFAULT');
    if (error) throw new Error(error.message);
    return { ranap: await loadRanapBundle(), message: 'Catatan Asuhan Kebidanan Fatmawati dihapus.' } as unknown as T;
  }

  if (rawPath === '/api/ranap/fatmawati-targets' && method === 'PUT') {
    if (!canEditRanapTargets(user)) {
      throw new Error('Hanya Super Admin, Manajemen, atau Kepala Unit Rawat Inap yang dapat mengatur target Kinerja Fatmawati.');
    }
    const bundle = await loadRanapBundle();
    const prevTargets = { ...(bundle.fatmawatiTargets || {}) };
    const nextTargets: Partial<Record<FatmawatiKinerjaKey, number | null>> = { ...prevTargets };
    for (const def of FATMAWATI_KINERJA_DEFS) {
      if (body[def.key] !== undefined) {
        const val = body[def.key];
        if (val === null || val === '' || val === undefined) {
          nextTargets[def.key] = null;
        } else {
          const n = Number(val);
          nextTargets[def.key] = Number.isFinite(n) && n > 0 ? Math.round(n) : null;
        }
      }
    }
    const { data: prevSet } = await sb.from('ranap_settings').select('custom_references').eq('id', 'DEFAULT').maybeSingle();
    const prevCustom =
      prevSet?.custom_references && typeof prevSet.custom_references === 'object'
        ? (prevSet.custom_references as Record<string, unknown>)
        : {};
    const { error } = await sb
      .from('ranap_settings')
      .update({
        custom_references: { ...prevCustom, fatmawatiTargets: nextTargets },
        updated_at: new Date().toISOString(),
      })
      .eq('id', 'DEFAULT');
    if (error) throw new Error(error.message);
    return { ranap: await loadRanapBundle(), message: 'Target bulanan 5 Kinerja Fatmawati tersimpan.' } as unknown as T;
  }

  // --- SENSUS HARIAN RAWAT INAP (SHRI) & MATRIKS 3 SHIFT ---
  if (rawPath === '/api/ranap/sensus' && method === 'POST') {
    const tanggal = String(body.tanggal || getTodayWibIso()).slice(0, 10);
    const kodeZona = String(body.kodeZona || '').trim() as RanapZoneCode;
    if (!RANAP_ZONE_MAP[kodeZona]) {
      throw new Error('Kode zona tidak valid (Z01–Z05).');
    }
    if (!canWriteRanapZone(user, kodeZona)) {
      throw new Error(`Akses ditolak: Anda hanya dapat mengisi sensus pada zona Anda (${RANAP_ZONE_MAP[kodeZona].nama}).`);
    }
    const validShifts: ShiftCode[] = ['SIF 1', 'SIF 2', 'SIF 3'];
    const sif = validShifts.includes(body.sif as ShiftCode) ? (body.sif as ShiftCode) : 'SIF 1';
    const toCount = (v: unknown) => {
      const n = Number(v ?? 0);
      return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
    };
    const pasienAwal = toCount(body.pasienAwal);
    const pasienMasuk = toCount(body.pasienMasuk);
    const pindahMasuk = toCount(body.pindahMasuk);
    const pulangHidup = toCount(body.pulangHidup);
    const pulangAps = toCount(body.pulangAps);
    const dirujuk = toCount(body.dirujuk);
    const meninggalKurang48 = toCount(body.meninggalKurang48);
    const meninggalLebih48 = toCount(body.meninggalLebih48);
    const pindahKeluar = toCount(body.pindahKeluar);
    const pasienSisaAkhir = Math.max(
      0,
      pasienAwal +
        pasienMasuk +
        pindahMasuk -
        (pulangHidup + pulangAps + dirujuk + meninggalKurang48 + meninggalLebih48 + pindahKeluar)
    );
    const statusKonfirmasi: RanapSensusShift['statusKonfirmasi'] = String(body.statusKonfirmasi || '')
      .toLowerCase()
      .includes('nihil')
      ? 'Nihil - Tidak Ada Mutasi'
      : 'Terkonfirmasi - Ada Pasien/Mutasi';

    const id = `SNS-${tanggal.replace(/-/g, '')}-${kodeZona}-${sif.replace(/\s+/g, '')}`;
    const nowIso = new Date().toISOString();
    const record: RanapSensusShift = {
      id,
      tanggal,
      periodeBulan: tanggal.slice(0, 7),
      periodeTriwulan: getQuarterFromIso(tanggal),
      tahun: Number(tanggal.slice(0, 4)) || new Date().getFullYear(),
      kodeZona,
      namaZona: RANAP_ZONE_MAP[kodeZona].nama,
      sif,
      petugasPj: String(body.petugasPj || user.namaLengkap || 'Petugas').trim(),
      pasienAwal,
      pasienMasuk,
      pindahMasuk,
      pulangHidup,
      pulangAps,
      dirujuk,
      meninggalKurang48,
      meninggalLebih48,
      pindahKeluar,
      pasienSisaAkhir,
      statusKonfirmasi,
      catatanOperan: String(body.catatanOperan || '').trim(),
      timestampKonfirmasi: nowIso,
    };

    const { error } = await sb.from('ranap_sensus_shift').upsert(
      {
        id: record.id,
        tanggal: record.tanggal,
        periode_bulan: record.periodeBulan,
        periode_triwulan: record.periodeTriwulan,
        tahun: record.tahun,
        kode_zona: record.kodeZona,
        nama_zona: record.namaZona,
        sif: record.sif,
        petugas_pj: record.petugasPj,
        pasien_awal: record.pasienAwal,
        pasien_masuk: record.pasienMasuk,
        pindah_masuk: record.pindahMasuk,
        pulang_hidup: record.pulangHidup,
        pulang_aps: record.pulangAps,
        dirujuk: record.dirujuk,
        meninggal_kurang_48: record.meninggalKurang48,
        meninggal_lebih_48: record.meninggalLebih48,
        pindah_keluar: record.pindahKeluar,
        pasien_sisa_akhir: record.pasienSisaAkhir,
        status_konfirmasi: record.statusKonfirmasi,
        catatan_operan: record.catatanOperan,
        timestamp_konfirmasi: record.timestampKonfirmasi,
        updated_at: nowIso,
      },
      { onConflict: 'tanggal,kode_zona,sif' }
    );

    if (error) {
      // Fallback ke custom_references jika tabel ranap_sensus_shift belum dimigrasi
      if (error.message.includes('ranap_sensus_shift')) {
        const { data: prevSet } = await sb
          .from('ranap_settings')
          .select('custom_references')
          .eq('id', 'DEFAULT')
          .maybeSingle();
        const prevCustom =
          prevSet?.custom_references && typeof prevSet.custom_references === 'object'
            ? (prevSet.custom_references as Record<string, unknown>)
            : {};
        const prevList = Array.isArray(prevCustom.sensusShifts)
          ? [...(prevCustom.sensusShifts as RanapSensusShift[])]
          : [];
        const idx = prevList.findIndex(
          (x) => x.tanggal === record.tanggal && x.kodeZona === record.kodeZona && x.sif === record.sif
        );
        if (idx >= 0) prevList[idx] = record;
        else prevList.unshift(record);
        const { error: fbErr } = await sb
          .from('ranap_settings')
          .update({
            custom_references: { ...prevCustom, sensusShifts: prevList },
            updated_at: nowIso,
          })
          .eq('id', 'DEFAULT');
        if (fbErr) throw new Error(fbErr.message);
      } else {
        throw new Error(error.message);
      }
    }

    return {
      ranap: await loadRanapBundle(),
      sensus: record,
      message: `Sensus ${record.namaZona} · ${record.sif} (${record.tanggal}) berhasil dikonfirmasi (Sisa: ${record.pasienSisaAkhir}).`,
    } as unknown as T;
  }

  return null;
}
