import { supabase } from './supabase';
import type { UserProfile } from '../shared/types';
import {
  canAccessPonekModule,
  canDeletePonek,
  canEditPonekOperational,
  canManagePonekSdmKendala,
  classifyBbl,
  computePonekPublicTvPayload,
  generatePonekSeqId,
  getPonekPeriodeInfo,
  getPonekWibToday,
  getVkActiveStatuses,
  PONEK_KINERJA_DEFS,
  PonekAlatSkpLog,
  PonekAsuhanJenis,
  PonekAsuhanKondisi,
  PonekAsuhanRecord,
  PonekAsuhanStatus,
  PonekBedStatus,
  PonekKinerjaKey,
  PonekPublicTvPayload,
  PonekSdmKendalaRecord,
  PonekSensusShift,
  PonekStateBundle,
  PonekTrxRecord,
  recomputePonekDerived,
  VkTrxRecord,
} from '../shared/ponek';
import { createInitialPonekSeed } from '../shared/ponekSeed';
import { hasLegacyPonekVkBeds, syncDeleteFromPonekToIgd, syncPonekRecordToIgd } from '../shared/ponekIgdSync';
import { trySyncPonekIntoIgdSupabase, tryDeletePonekFromIgdSupabase } from './igdSupabase';

const LOCAL_FALLBACK_KEY = 'sim_yanmed_ponek_local_fallback_v1';
const STATE_ROW_ID = 'default';

let fallbackActive = false;
let cachedState: PonekStateBundle | null = null;

function isMissingRelation(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const code = String(err.code || '');
  const msg = String(err.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === '42703' ||
    code === 'PGRST205' ||
    code === 'PGRST204' ||
    code === '42501' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist') ||
    msg.includes('schema cache') ||
    msg.includes('permission denied')
  );
}

function loadFallbackState(): PonekStateBundle {
  if (cachedState) return cachedState;
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(LOCAL_FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PonekStateBundle;
        if (
          parsed &&
          Array.isArray(parsed.beds) &&
          Array.isArray(parsed.ponekTrx) &&
          Array.isArray(parsed.vkTrx) &&
          !hasLegacyPonekVkBeds(parsed)
        ) {
          cachedState = parsed;
          return cachedState;
        }
      }
    } catch {
      // ignore corrupted cache and reseed
    }
  }
  cachedState = createInitialPonekSeed();
  saveFallbackState(cachedState);
  return cachedState;
}

function saveFallbackState(next: PonekStateBundle): void {
  cachedState = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }
}

export function getCachedPonekStateForPmkp(): PonekStateBundle | null {
  if (cachedState) return cachedState;
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(LOCAL_FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PonekStateBundle;
        if (parsed && Array.isArray(parsed.ponekTrx) && Array.isArray(parsed.vkTrx)) {
          cachedState = parsed;
          return cachedState;
        }
      }
    } catch {
      // ignore
    }
  }
  return null;
}

async function readState(): Promise<{ state: PonekStateBundle; fallbackNotice?: string }> {
  if (fallbackActive || !supabase) {
    return {
      state: loadFallbackState(),
      fallbackNotice: !supabase
        ? 'Mode penyimpanan lokal aktif (konfigurasi Supabase belum tersedia).'
        : 'Tabel PONEK & VK di Supabase belum tersedia — menggunakan penyimpanan lokal browser.',
    };
  }
  try {
    const { data, error } = await supabase
      .from('ponek_state')
      .select('payload')
      .eq('id', STATE_ROW_ID)
      .maybeSingle();
    if (error) {
      if (isMissingRelation(error)) {
        fallbackActive = true;
        return {
          state: loadFallbackState(),
          fallbackNotice: 'Tabel ponek_state belum dimigrasi — menggunakan penyimpanan lokal browser.',
        };
      }
      throw new Error(error.message);
    }
    if (data?.payload) {
      const parsed = data.payload as PonekStateBundle;
      if (!hasLegacyPonekVkBeds(parsed)) {
        if (!Array.isArray(parsed.asuhanKebidanan)) {
          parsed.asuhanKebidanan = createInitialPonekSeed().asuhanKebidanan || [];
        }
        if (!parsed.kinerjaTargets || typeof parsed.kinerjaTargets !== 'object') {
          parsed.kinerjaTargets = {};
        }
        cachedState = parsed;
        return { state: parsed };
      }
    }
    const seeded = createInitialPonekSeed();
    await supabase.from('ponek_state').upsert({ id: STATE_ROW_ID, payload: seeded, updated_at: new Date().toISOString() });
    cachedState = seeded;
    return { state: seeded };
  } catch {
    fallbackActive = true;
    return {
      state: loadFallbackState(),
      fallbackNotice: 'Gagal menjangkau Supabase — menggunakan penyimpanan lokal browser.',
    };
  }
}

async function persistState(next: PonekStateBundle): Promise<void> {
  saveFallbackState(next);
  if (fallbackActive || !supabase) return;
  try {
    const { error } = await supabase
      .from('ponek_state')
      .upsert({ id: STATE_ROW_ID, payload: next, updated_at: new Date().toISOString() });
    if (error && isMissingRelation(error)) fallbackActive = true;
  } catch {
    fallbackActive = true;
  }
}

function setBedStatus(state: PonekStateBundle, idBed: string, status: PonekBedStatus, idTrx: string | null, catatan?: string) {
  const b = state.beds.find((x) => x.idBed === idBed);
  if (!b) return;
  b.statusBed = status;
  if (idTrx !== null) b.idTransaksiAktif = idTrx;
  if (typeof catatan === 'string' && catatan.trim() !== '') b.catatanBed = catatan.trim();
}

export async function readPonekStateExternal(): Promise<PonekStateBundle> {
  const { state } = await readState();
  return state;
}

export async function persistPonekStateExternal(next: PonekStateBundle): Promise<void> {
  await persistState(next);
}

export async function fetchPublicPonekTvSupabase(): Promise<PonekPublicTvPayload> {
  const { state } = await readState();
  return computePonekPublicTvPayload(state, getPonekWibToday());
}

export async function handlePonekSupabaseRequest<T>(
  rawPath: string,
  _params: URLSearchParams,
  method: string,
  body: Record<string, unknown>,
  profile: UserProfile | null
): Promise<T | null> {
  if (!rawPath.startsWith('/api/ponek/')) return null;
  if (!profile) throw new Error('Sesi tidak valid. Silakan login terlebih dahulu.');
  if (!canAccessPonekModule(profile)) throw new Error('Akses ditolak untuk modul PONEK & VK.');

  const { state, fallbackNotice } = await readState();
  const today = getPonekWibToday();

  if (rawPath === '/api/ponek/bootstrap' && method === 'GET') {
    return { ...state, todayWib: today, fallbackNotice } as unknown as T;
  }

  if (rawPath === '/api/ponek/beds/status' && method === 'POST') {
    if (!canEditPonekOperational(profile)) throw new Error('Anda tidak memiliki izin mengubah status bed.');
    const idBed = String(body.idBed || '').trim();
    const statusBed = String(body.statusBed || 'READY') as PonekBedStatus;
    const catatan = typeof body.catatanBed === 'string' ? body.catatanBed : undefined;
    const idTrx = statusBed === 'READY' || statusBed === 'CLEANING' || statusBed === 'MAINTENANCE' ? '' : null;
    setBedStatus(state, idBed, statusBed, idTrx, catatan);
    await persistState(state);
    return { success: true, message: `Status bed ${idBed} diubah menjadi ${statusBed}.` } as unknown as T;
  }

  if (rawPath === '/api/ponek/beds/cleanup' && method === 'POST') {
    if (!canEditPonekOperational(profile)) throw new Error('Anda tidak memiliki izin membersihkan bed.');
    const activePonekIds = new Set(state.ponekTrx.filter((p) => p.statusKunjungan === 'OBSERVASI').map((p) => p.idPonek));
    const activeVkSet = new Set<string>(getVkActiveStatuses());
    const activeVkIds = new Set(state.vkTrx.filter((v) => activeVkSet.has(v.statusVk)).map((v) => v.idVk));
    let freed = 0;
    for (const b of state.beds) {
      if (b.statusBed === 'OCCUPIED' && b.idTransaksiAktif) {
        const alive = b.subUnit === 'IGD_PONEK' ? activePonekIds.has(b.idTransaksiAktif) : activeVkIds.has(b.idTransaksiAktif);
        if (!alive) {
          b.statusBed = 'READY';
          b.idTransaksiAktif = '';
          freed += 1;
        }
      }
    }
    await persistState(state);
    return { success: true, freed, message: freed > 0 ? `${freed} bed kosong berhasil dibersihkan.` : 'Semua status bed sudah sinkron.' } as unknown as T;
  }

  if (rawPath === '/api/ponek/patients' && method === 'POST') {
    if (!canEditPonekOperational(profile)) throw new Error('Anda tidak memiliki izin mencatat pasien PONEK.');
    const tglDatang = String(body.tglDatang || today).slice(0, 10);
    const pInfo = getPonekPeriodeInfo(tglDatang);
    const idPonek = String(body.idPonek || '').trim() || generatePonekSeqId(state.ponekTrx.map((x) => x.idPonek), 'PNK', pInfo.tahun);
    const existingIdx = state.ponekTrx.findIndex((x) => x.idPonek === idPonek);
    const oldBed = existingIdx >= 0 ? state.ponekTrx[existingIdx].kodeBedPonek : '';
    const derived = recomputePonekDerived({
      tglDatang,
      tanggalLahir: String(body.tanggalLahir || ''),
      usiaThn: Number(body.usiaThn || 0),
      jamDatang: String(body.jamDatang || ''),
      jamDilayani: String(body.jamDilayani || ''),
      indikasiScCitoKat1: body.indikasiScCitoKat1 === 'Ya' ? 'Ya' : 'Tidak',
      jamKeputusanScT1: String(body.jamKeputusanScT1 || ''),
      jamInsisiIbsT2: String(body.jamInsisiIbsT2 || ''),
    });
    const kasusPeb: 'Ya' | 'Tidak' = body.kasusPebEklamsia === 'Ya' ? 'Ya' : 'Tidak';
    const rec: PonekTrxRecord = {
      idPonek,
      timestampInput: String(body.timestampInput || new Date().toISOString().replace('T', ' ').slice(0, 19)),
      tglDatang,
      periodeBulan: pInfo.periodeBulan,
      periodeTriwulan: pInfo.periodeTriwulan,
      tahun: pInfo.tahun,
      sif: (String(body.sif || 'SIF 1 Pagi') as PonekTrxRecord['sif']),
      petugasInput: profile.namaLengkap,
      kodeBedPonek: String(body.kodeBedPonek || ''),
      statusKunjungan: (String(body.statusKunjungan || 'OBSERVASI') as PonekTrxRecord['statusKunjungan']),
      noRm: String(body.noRm || '').trim(),
      namaPasien: String(body.namaPasien || '').trim(),
      nik: String(body.nik || '').trim(),
      tanggalLahir: String(body.tanggalLahir || ''),
      usiaThn: derived.usiaThn,
      kategoriUsia: derived.kategoriUsia,
      alamatKecamatan: String(body.alamatKecamatan || ''),
      jenisJaminan: String(body.jenisJaminan || 'BPJS Kesehatan'),
      asalRujukan: String(body.asalRujukan || 'Datang Sendiri'),
      namaFaskesPerujuk: String(body.namaFaskesPerujuk || 'Datang Sendiri (Non-Rujukan)'),
      kategoriKasus: String(body.kategoriKasus || 'Obstetri / Hamil-Bersalin'),
      statusGpa: String(body.statusGpa || ''),
      usiaKehamilanMgg: body.usiaKehamilanMgg === '' ? '' : Number(body.usiaKehamilanMgg || 0),
      triasePonek: String(body.triasePonek || 'KUNING - Emergensi'),
      jamDatang: String(body.jamDatang || ''),
      jamDilayani: String(body.jamDilayani || ''),
      responseTimeMenit: derived.responseTimeMenit,
      statusResponse5Mnt: derived.statusResponse5Mnt,
      dokterJagaIgd: String(body.dokterJagaIgd || ''),
      dpjpObgyn: String(body.dpjpObgyn || ''),
      kodeIcd10: String(body.kodeIcd10 || ''),
      diagnosisPonek: String(body.diagnosisPonek || ''),
      kasusPebEklamsia: kasusPeb,
      penangananPebSesuaiSpo: kasusPeb === 'Ya' ? String(body.penangananPebSesuaiSpo || 'Ya - MgSO4 & Protokol Lengkap') : 'N/A',
      kasusPerdarahanMaternal: String(body.kasusPerdarahanMaternal || 'Tidak'),
      kasusSepsisMaternal: body.kasusSepsisMaternal === 'Ya' ? 'Ya' : 'Tidak',
      indikasiScCitoKat1: body.indikasiScCitoKat1 === 'Ya' ? 'Ya' : 'Tidak',
      jamKeputusanScT1: String(body.jamKeputusanScT1 || ''),
      jamInsisiIbsT2: String(body.jamInsisiIbsT2 || ''),
      durasiTanggapScMenit: derived.durasiTanggapScMenit,
      statusSc30Mnt: derived.statusSc30Mnt,
      disposisiAkhir: String(body.disposisiAkhir || 'Observasi PONEK'),
      idVkTerkait: String(body.idVkTerkait || ''),
      catatanStabilisasi: String(body.catatanStabilisasi || ''),
    };
    if (existingIdx >= 0) {
      rec.linkedIgdId = state.ponekTrx[existingIdx].linkedIgdId || rec.linkedIgdId;
      state.ponekTrx[existingIdx] = rec;
      if (oldBed && oldBed !== rec.kodeBedPonek) setBedStatus(state, oldBed, 'CLEANING', '');
    } else {
      state.ponekTrx.unshift(rec);
    }
    if (rec.kodeBedPonek) {
      setBedStatus(state, rec.kodeBedPonek, rec.statusKunjungan === 'OBSERVASI' ? 'OCCUPIED' : 'CLEANING', rec.statusKunjungan === 'OBSERVASI' ? rec.idPonek : '');
    }
    const syncedIgd = await trySyncPonekIntoIgdSupabase(rec, syncPonekRecordToIgd);
    await persistState(state);
    return {
      success: true,
      record: rec,
      message: syncedIgd
        ? `Data IGD PONEK (${rec.idPonek}) tersimpan & otomatis tersinkron ke modul IGD.`
        : `Data IGD PONEK (${rec.idPonek}) tersimpan.`,
    } as unknown as T;
  }

  if (rawPath === '/api/ponek/transfer-vk' && method === 'POST') {
    if (!canEditPonekOperational(profile)) throw new Error('Anda tidak memiliki izin mentransfer pasien ke VK.');
    const idPonek = String(body.idPonek || '').trim();
    const targetIdBedVk = String(body.targetIdBedVk || '').trim();
    const catatanTransfer = String(body.catatanTransfer || '').trim();
    const src = state.ponekTrx.find((p) => p.idPonek === idPonek);
    if (!src) throw new Error(`Pasien PONEK ${idPonek} tidak ditemukan.`);
    const targetBed = state.beds.find((b) => b.idBed === targetIdBedVk && b.subUnit === 'VK_BERSALIN');
    if (!targetBed) throw new Error('Bed VK tujuan tidak ditemukan.');
    if (targetBed.statusBed !== 'READY') throw new Error(`Bed ${targetIdBedVk} sedang ${targetBed.statusBed}. Pilih bed Siap.`);

    const pInfo = getPonekPeriodeInfo(today);
    const idVk = generatePonekSeqId(state.vkTrx.map((v) => v.idVk), 'VK', pInfo.tahun);
    const vkRec: VkTrxRecord = {
      idVk,
      idPonekAsal: src.idPonek,
      timestampInput: new Date().toISOString().replace('T', ' ').slice(0, 19),
      tglMasukVk: pInfo.tanggal,
      periodeBulan: pInfo.periodeBulan,
      periodeTriwulan: pInfo.periodeTriwulan,
      tahun: pInfo.tahun,
      sifPersalinan: src.sif,
      petugasInput: profile.namaLengkap,
      kodeBedVk: targetIdBedVk,
      statusVk: 'KALA_I',
      noRmIbu: src.noRm,
      namaIbu: src.namaPasien,
      nikIbu: src.nik,
      tanggalLahirIbu: src.tanggalLahir,
      usiaIbuThn: src.usiaThn,
      jenisJaminan: src.jenisJaminan,
      asalRujukan: src.asalRujukan,
      namaFaskesPerujuk: src.namaFaskesPerujuk,
      statusGpa: src.statusGpa,
      usiaKehamilanMgg: src.usiaKehamilanMgg,
      dpjpObgyn: src.dpjpObgyn,
      bidanPenolongUtama: profile.namaLengkap,
      bidanAsisten: '',
      dokterAnakStandby: '',
      kodeIcd10: src.kodeIcd10,
      diagnosisPersalinan: src.diagnosisPonek,
      jenisTindakanPersalinan: 'Observasi Inpartu / Belum Bersalin',
      tglJamLahir: '',
      pemantauanPartograf: 'Lengkap',
      manajemenAktifKala3: 'N/A',
      pengawasanKala4_2Jam: 'N/A',
      penangananPebEklamsiaVk: src.kasusPebEklamsia === 'Ya' ? 'Sesuai SPO' : 'N/A',
      kejadianPerdarahanHpp: 'Tidak',
      kejadianSepsisIbu: src.kasusSepsisMaternal === 'Ya' ? 'Ya' : 'Tidak',
      kondisiAkhirIbu: 'Hidup - Stabil',
      pelayananKbPascaSalin: 'Tidak',
      jumlahBayiLahir: 0,
      jenisKelaminBayi: '',
      beratLahirGram: '',
      kategoriBbl: '',
      panjangBadanCm: '',
      apgar15: '',
      kondisiLahirBayi: '',
      pelaksanaanImd1Jam: 'N/A',
      tujuanRawatIbu: '',
      tujuanRawatBayi: '',
      catatanPersalinan: `[Transfer 1-Klik dari ${src.idPonek}] ${catatanTransfer || src.catatanStabilisasi}`,
    };
    state.vkTrx.unshift(vkRec);
    src.statusKunjungan = 'SELESAI_TRANSFER_VK';
    src.disposisiAkhir = 'Transfer ke Kamar Bersalin (VK)';
    src.idVkTerkait = idVk;
    if (src.kodeBedPonek) setBedStatus(state, src.kodeBedPonek, 'CLEANING', '');
    setBedStatus(state, targetIdBedVk, 'OCCUPIED', idVk, 'Transfer dari PONEK');
    await trySyncPonekIntoIgdSupabase(src, syncPonekRecordToIgd);
    await persistState(state);
    return { success: true, idVk, record: vkRec, message: `${src.namaPasien} berhasil ditransfer ke ${targetIdBedVk} (${idVk}) & bed ${src.kodeBedPonek || 'PONEK'} otomatis bebas di IGD.` } as unknown as T;
  }

  if (rawPath === '/api/ponek/vk' && method === 'POST') {
    if (!canEditPonekOperational(profile)) throw new Error('Anda tidak memiliki izin mencatat persalinan VK.');
    const tglMasukVk = String(body.tglMasukVk || today).slice(0, 10);
    const pInfo = getPonekPeriodeInfo(tglMasukVk);
    const idVk = String(body.idVk || '').trim() || generatePonekSeqId(state.vkTrx.map((v) => v.idVk), 'VK', pInfo.tahun);
    const existingIdx = state.vkTrx.findIndex((v) => v.idVk === idVk);
    const oldBed = existingIdx >= 0 ? state.vkTrx[existingIdx].kodeBedVk : '';
    const berat = body.beratLahirGram === '' || body.beratLahirGram === undefined ? '' : Number(body.beratLahirGram);
    const rec: VkTrxRecord = {
      idVk,
      idPonekAsal: String(body.idPonekAsal || ''),
      timestampInput: String(body.timestampInput || new Date().toISOString().replace('T', ' ').slice(0, 19)),
      tglMasukVk,
      periodeBulan: pInfo.periodeBulan,
      periodeTriwulan: pInfo.periodeTriwulan,
      tahun: pInfo.tahun,
      sifPersalinan: (String(body.sifPersalinan || 'SIF 1 Pagi') as VkTrxRecord['sifPersalinan']),
      petugasInput: profile.namaLengkap,
      kodeBedVk: String(body.kodeBedVk || ''),
      statusVk: (String(body.statusVk || 'KALA_I') as VkTrxRecord['statusVk']),
      noRmIbu: String(body.noRmIbu || '').trim(),
      namaIbu: String(body.namaIbu || '').trim(),
      nikIbu: String(body.nikIbu || '').trim(),
      tanggalLahirIbu: String(body.tanggalLahirIbu || ''),
      usiaIbuThn: Number(body.usiaIbuThn || 0),
      jenisJaminan: String(body.jenisJaminan || 'BPJS Kesehatan'),
      asalRujukan: String(body.asalRujukan || 'Datang Sendiri'),
      namaFaskesPerujuk: String(body.namaFaskesPerujuk || ''),
      statusGpa: String(body.statusGpa || ''),
      usiaKehamilanMgg: body.usiaKehamilanMgg === '' ? '' : Number(body.usiaKehamilanMgg || 0),
      dpjpObgyn: String(body.dpjpObgyn || ''),
      bidanPenolongUtama: String(body.bidanPenolongUtama || profile.namaLengkap),
      bidanAsisten: String(body.bidanAsisten || ''),
      dokterAnakStandby: String(body.dokterAnakStandby || ''),
      kodeIcd10: String(body.kodeIcd10 || ''),
      diagnosisPersalinan: String(body.diagnosisPersalinan || ''),
      jenisTindakanPersalinan: String(body.jenisTindakanPersalinan || 'Partus Spontan / Normal'),
      tglJamLahir: String(body.tglJamLahir || ''),
      pemantauanPartograf: (String(body.pemantauanPartograf || 'Lengkap') as VkTrxRecord['pemantauanPartograf']),
      manajemenAktifKala3: (String(body.manajemenAktifKala3 || 'Ya') as VkTrxRecord['manajemenAktifKala3']),
      pengawasanKala4_2Jam: (String(body.pengawasanKala4_2Jam || 'Ya') as VkTrxRecord['pengawasanKala4_2Jam']),
      penangananPebEklamsiaVk: (String(body.penangananPebEklamsiaVk || 'N/A') as VkTrxRecord['penangananPebEklamsiaVk']),
      kejadianPerdarahanHpp: body.kejadianPerdarahanHpp === 'Ya' ? 'Ya' : 'Tidak',
      kejadianSepsisIbu: body.kejadianSepsisIbu === 'Ya' ? 'Ya' : 'Tidak',
      kondisiAkhirIbu: String(body.kondisiAkhirIbu || 'Hidup - Stabil'),
      pelayananKbPascaSalin: String(body.pelayananKbPascaSalin || 'Tidak'),
      jumlahBayiLahir: Number(body.jumlahBayiLahir || 0),
      jenisKelaminBayi: String(body.jenisKelaminBayi || ''),
      beratLahirGram: berat,
      kategoriBbl: classifyBbl(berat),
      panjangBadanCm: body.panjangBadanCm === '' || body.panjangBadanCm === undefined ? '' : Number(body.panjangBadanCm),
      apgar15: String(body.apgar15 || ''),
      kondisiLahirBayi: String(body.kondisiLahirBayi || ''),
      pelaksanaanImd1Jam: (String(body.pelaksanaanImd1Jam || 'N/A') as VkTrxRecord['pelaksanaanImd1Jam']),
      tujuanRawatIbu: String(body.tujuanRawatIbu || ''),
      tujuanRawatBayi: String(body.tujuanRawatBayi || ''),
      catatanPersalinan: String(body.catatanPersalinan || ''),
    };
    if (existingIdx >= 0) {
      state.vkTrx[existingIdx] = rec;
      if (oldBed && oldBed !== rec.kodeBedVk) setBedStatus(state, oldBed, 'CLEANING', '');
    } else {
      state.vkTrx.unshift(rec);
    }
    const activeSet = new Set<string>(getVkActiveStatuses());
    if (rec.kodeBedVk) {
      setBedStatus(state, rec.kodeBedVk, activeSet.has(rec.statusVk) ? 'OCCUPIED' : 'CLEANING', activeSet.has(rec.statusVk) ? rec.idVk : '');
    }
    await persistState(state);
    return { success: true, record: rec, message: `Data Persalinan VK (${rec.idVk}) tersimpan.` } as unknown as T;
  }

  if (rawPath.startsWith('/api/ponek/transaksi/') && method === 'DELETE') {
    if (!canDeletePonek(profile)) throw new Error('Hanya Super Admin / Ka. Instalasi yang dapat menghapus transaksi.');
    const parts = rawPath.split('/');
    const target = parts[4]; // PONEK | VK
    const idRecord = decodeURIComponent(parts[5] || '');
    if (target === 'VK') {
      const idx = state.vkTrx.findIndex((v) => v.idVk === idRecord);
      if (idx < 0) throw new Error('Transaksi VK tidak ditemukan.');
      const bed = state.vkTrx[idx].kodeBedVk;
      state.vkTrx.splice(idx, 1);
      if (bed) setBedStatus(state, bed, 'READY', '');
    } else {
      const idx = state.ponekTrx.findIndex((p) => p.idPonek === idRecord);
      if (idx < 0) throw new Error('Transaksi PONEK tidak ditemukan.');
      const bed = state.ponekTrx[idx].kodeBedPonek;
      state.ponekTrx.splice(idx, 1);
      if (bed) setBedStatus(state, bed, 'READY', '');
      await tryDeletePonekFromIgdSupabase(idRecord, syncDeleteFromPonekToIgd);
    }
    await persistState(state);
    return { success: true, message: `Transaksi ${idRecord} dihapus.` } as unknown as T;
  }

  if (rawPath === '/api/ponek/sensus' && method === 'POST') {
    if (!canEditPonekOperational(profile)) throw new Error('Anda tidak memiliki izin mengonfirmasi tutup shift.');
    const tanggal = String(body.tanggal || today).slice(0, 10);
    const pInfo = getPonekPeriodeInfo(tanggal);
    const subUnit = (body.subUnit === 'VK_BERSALIN' ? 'VK_BERSALIN' : 'IGD_PONEK') as PonekSensusShift['subUnit'];
    const sif = String(body.sif || 'SIF 1 Pagi') as PonekSensusShift['sif'];
    const idSensus = `SNS-${pInfo.tanggal.replace(/-/g, '')}-${subUnit}-${sif.replace(/\s+/g, '')}`;
    const rec: PonekSensusShift = {
      idSensus,
      tanggal: pInfo.tanggal,
      periodeBulan: pInfo.periodeBulan,
      periodeTriwulan: pInfo.periodeTriwulan,
      tahun: pInfo.tahun,
      subUnit,
      sif,
      petugasPj: String(body.petugasPj || profile.namaLengkap),
      totalPasienShift: Number(body.totalPasienShift || 0),
      totalPersalinanVk: Number(body.totalPersalinanVk || 0),
      totalScCito: Number(body.totalScCito || 0),
      totalPebEklamsia: Number(body.totalPebEklamsia || 0),
      totalRujukanMasuk: Number(body.totalRujukanMasuk || 0),
      totalRujukanKeluar: Number(body.totalRujukanKeluar || 0),
      totalKelahiranHidup: Number(body.totalKelahiranHidup || 0),
      statusKonfirmasi: body.statusKonfirmasi === 'Nihil Pasien' ? 'Nihil Pasien' : 'Ada Pasien',
      catatanOperanShift: String(body.catatanOperanShift || ''),
      timestampKonfirmasi: new Date().toISOString().replace('T', ' ').slice(0, 19),
    };
    const idx = state.sensusShift.findIndex((x) => x.idSensus === idSensus);
    if (idx >= 0) state.sensusShift[idx] = rec;
    else state.sensusShift.unshift(rec);
    await persistState(state);
    return { success: true, record: rec, message: `Tutup shift ${subUnit === 'IGD_PONEK' ? 'IGD PONEK' : 'VK Bersalin'} (${sif}) terkonfirmasi.` } as unknown as T;
  }

  if (rawPath === '/api/ponek/alat-skp' && method === 'POST') {
    if (!canEditPonekOperational(profile)) throw new Error('Anda tidak memiliki izin mengisi checklist Kit/SKP.');
    const tanggal = String(body.tanggal || today).slice(0, 10);
    const pInfo = getPonekPeriodeInfo(tanggal);
    const subUnit = (body.subUnit === 'VK_BERSALIN' ? 'VK_BERSALIN' : 'IGD_PONEK') as PonekAlatSkpLog['subUnit'];
    const rec: PonekAlatSkpLog = {
      idLog: `SKP-${pInfo.tanggal.replace(/-/g, '')}-${subUnit}-${Date.now().toString().slice(-4)}`,
      tanggal: pInfo.tanggal,
      periodeBulan: pInfo.periodeBulan,
      periodeTriwulan: pInfo.periodeTriwulan,
      tahun: pInfo.tahun,
      subUnit,
      sif: String(body.sif || 'SIF 1 Pagi') as PonekAlatSkpLog['sif'],
      cekKitMgso4Peb: (String(body.cekKitMgso4Peb || 'Siap Pakai') as PonekAlatSkpLog['cekKitMgso4Peb']),
      cekKitHppPerdarahan: (String(body.cekKitHppPerdarahan || 'Siap Pakai') as PonekAlatSkpLog['cekKitHppPerdarahan']),
      cekInfantWarmerResus: (String(body.cekInfantWarmerResus || 'Siap Pakai') as PonekAlatSkpLog['cekInfantWarmerResus']),
      cekCtgDoppler: (String(body.cekCtgDoppler || 'Siap Pakai') as PonekAlatSkpLog['cekCtgDoppler']),
      cekPartusSetSteril: (String(body.cekPartusSetSteril || 'Siap Pakai') as PonekAlatSkpLog['cekPartusSetSteril']),
      cekCrashCartOksigen: (String(body.cekCrashCartOksigen || 'Siap Pakai') as PonekAlatSkpLog['cekCrashCartOksigen']),
      skp1IdentifikasiIbuBayiNum: Number(body.skp1IdentifikasiIbuBayiNum || 0),
      skp1IdentifikasiIbuBayiDenum: Number(body.skp1IdentifikasiIbuBayiDenum || 0),
      skp2KomunikasiNum: Number(body.skp2KomunikasiNum || 0),
      skp2KomunikasiDenum: Number(body.skp2KomunikasiDenum || 0),
      skp3HighAlertMgso4OksitosinNum: Number(body.skp3HighAlertMgso4OksitosinNum || 0),
      skp3HighAlertMgso4OksitosinDenum: Number(body.skp3HighAlertMgso4OksitosinDenum || 0),
      skp4TepatProsedurNum: Number(body.skp4TepatProsedurNum || 0),
      skp4TepatProsedurDenum: Number(body.skp4TepatProsedurDenum || 0),
      skp5HandHygieneNum: Number(body.skp5HandHygieneNum || 0),
      skp5HandHygieneDenum: Number(body.skp5HandHygieneDenum || 0),
      skp6CegahJatuhNum: Number(body.skp6CegahJatuhNum || 0),
      skp6CegahJatuhDenum: Number(body.skp6CegahJatuhDenum || 0),
      petugasInput: profile.namaLengkap,
    };
    state.alatSkp.unshift(rec);
    await persistState(state);
    return { success: true, record: rec, message: 'Checklist Kit Emergency & 6 SKP tersimpan.' } as unknown as T;
  }

  if (rawPath === '/api/ponek/sdm-kendala' && method === 'POST') {
    const tipe = String(body.tipeRecord || 'KENDALA_RTL') as PonekSdmKendalaRecord['tipeRecord'];
    const allowed =
      tipe === 'LAPORAN'
        ? canEditPonekOperational(profile) || canManagePonekSdmKendala(profile)
        : canManagePonekSdmKendala(profile);
    if (!allowed) throw new Error('Anda tidak memiliki izin mengelola SDM/IKM/RTL.');
    const periodeBulan = String(body.periodeBulan || today.slice(0, 7));
    const idRecord = String(body.idRecord || '').trim() || `REC-${Date.now()}`;
    const rec: PonekSdmKendalaRecord = {
      idRecord,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
      tipeRecord: tipe,
      periodeBulan,
      tahun: Number(body.tahun || periodeBulan.slice(0, 4)),
      subUnit: (String(body.subUnit || 'GABUNGAN') as PonekSdmKendalaRecord['subUnit']),
      pembuat: profile.namaLengkap,
      judulAtauNama: String(body.judulAtauNama || '').trim(),
      kategoriAtauJabatan: String(body.kategoriAtauJabatan || '').trim(),
      nilaiAngka1: body.nilaiAngka1 === '' || body.nilaiAngka1 === undefined ? '' : Number(body.nilaiAngka1),
      nilaiAngka2: body.nilaiAngka2 === '' || body.nilaiAngka2 === undefined ? '' : Number(body.nilaiAngka2),
      detailDeskripsi: String(body.detailDeskripsi || '').trim(),
      rencanaTindakLanjut: String(body.rencanaTindakLanjut || '').trim(),
      statusRtl: (String(body.statusRtl || 'Proses') as PonekSdmKendalaRecord['statusRtl']),
    };
    const idx = state.sdmKendala.findIndex((r) => r.idRecord === idRecord);
    if (idx >= 0) state.sdmKendala[idx] = rec;
    else state.sdmKendala.unshift(rec);
    await persistState(state);
    return { success: true, record: rec, message: `Data ${tipe} berhasil disimpan.` } as unknown as T;
  }

  if (rawPath === '/api/ponek/asuhan' && method === 'POST') {
    if (!canEditPonekOperational(profile)) {
      throw new Error('Anda tidak memiliki izin menambah atau mengubah Asuhan Kebidanan.');
    }
    const namaPasien = String(body.namaPasien || '').trim();
    if (!namaPasien) throw new Error('Nama pasien wajib diisi.');
    const list = state.asuhanKebidanan || (state.asuhanKebidanan = []);
    const tanggal = String(body.tanggal || today).slice(0, 10);
    const pInfo = getPonekPeriodeInfo(tanggal);
    const validJenis: PonekAsuhanJenis[] = ['HAMIL', 'POST_PARTUM', 'BAYI_SEHAT', 'ABORTUS'];
    const jenisRaw = String(body.jenisAsuhan || 'HAMIL') as PonekAsuhanJenis;
    const jenisAsuhan: PonekAsuhanJenis = validJenis.includes(jenisRaw) ? jenisRaw : 'HAMIL';
    const validStatus: PonekAsuhanStatus[] = ['PEMANTAUAN', 'SELESAI', 'DIRUJUK'];
    const statusRaw = String(body.statusAsuhan || 'PEMANTAUAN') as PonekAsuhanStatus;
    const statusAsuhan: PonekAsuhanStatus = validStatus.includes(statusRaw) ? statusRaw : 'PEMANTAUAN';
    const statusKondisi: PonekAsuhanKondisi =
      String(body.statusKondisi || 'NORMAL') === 'DENGAN_PENYULIT' ? 'DENGAN_PENYULIT' : 'NORMAL';
    const subUnit: PonekAsuhanRecord['subUnit'] =
      String(body.subUnit || 'VK_BERSALIN') === 'IGD_PONEK' ? 'IGD_PONEK' : 'VK_BERSALIN';
    const rawId = String(body.idAsuhan || '').trim();
    const existingIdx = rawId ? list.findIndex((r) => r.idAsuhan === rawId) : -1;
    const existing = existingIdx >= 0 ? list[existingIdx] : null;
    const idAsuhan =
      rawId ||
      generatePonekSeqId(
        list.map((r) => r.idAsuhan),
        'ASH',
        pInfo.tahun
      );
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
    const kbPascaNifas: 'Ya' | 'Tidak' =
      (jenisAsuhan === 'POST_PARTUM' || jenisAsuhan === 'ABORTUS') && String(body.kbPascaNifas || 'Tidak') === 'Ya'
        ? 'Ya'
        : 'Tidak';
    const isGawatMaternal: 'Ya' | 'Tidak' =
      jenisAsuhan === 'ABORTUS'
        ? 'Ya'
        : jenisAsuhan === 'BAYI_SEHAT'
          ? 'Tidak'
          : String(body.isGawatMaternal || 'Tidak') === 'Ya'
            ? 'Ya'
            : 'Tidak';

    const rec: PonekAsuhanRecord = {
      idAsuhan,
      timestampInput: existing?.timestampInput || new Date().toISOString().replace('T', ' ').slice(0, 19),
      tanggal,
      jam: String(body.jam || '08:00').slice(0, 5),
      periodeBulan: pInfo.periodeBulan,
      tahun: pInfo.tahun,
      shift: String(body.shift || 'SIF 1 Pagi') as PonekAsuhanRecord['shift'],
      subUnit,
      jenisAsuhan,
      statusAsuhan,
      statusKondisi,
      isGawatMaternal,
      kbPascaNifas,
      metodeKb: kbPascaNifas === 'Ya' ? String(body.metodeKb || 'Konseling Saja').trim() : '',
      linkedPonekId: String(body.linkedPonekId || '').trim(),
      linkedVkId: String(body.linkedVkId || '').trim(),
      kodeBed: String(body.kodeBed || '').trim(),
      noRm: String(body.noRm || '').trim(),
      namaPasien,
      bidanPenanggungJawab: String(body.bidanPenanggungJawab || profile.namaLengkap).trim() || profile.namaLengkap,
      tdSistolik: String(body.tdSistolik || '').trim(),
      tdDiastolik: String(body.tdDiastolik || '').trim(),
      nadi: String(body.nadi || '').trim(),
      suhu: String(body.suhu || '').trim(),
      rr: String(body.rr || '').trim(),
      parameterKhusus,
      soapS: String(body.soapS || '').trim(),
      soapO: String(body.soapO || '').trim(),
      soapA: String(body.soapA || '').trim(),
      soapP: String(body.soapP || '').trim(),
      checklist,
      catatanTambahan: String(body.catatanTambahan || '').trim(),
    };
    if (existingIdx >= 0) list[existingIdx] = rec;
    else list.unshift(rec);
    await persistState(state);
    return {
      success: true,
      record: rec,
      message: existingIdx >= 0 ? `Asuhan ${rec.idAsuhan} berhasil diperbarui.` : `Asuhan ${rec.idAsuhan} berhasil disimpan.`,
    } as unknown as T;
  }

  if (rawPath.startsWith('/api/ponek/asuhan/') && method === 'DELETE') {
    if (!canDeletePonek(profile)) {
      throw new Error('Anda tidak memiliki izin menghapus catatan Asuhan Kebidanan.');
    }
    const idAsuhan = decodeURIComponent(rawPath.slice('/api/ponek/asuhan/'.length));
    const list = state.asuhanKebidanan || (state.asuhanKebidanan = []);
    const idx = list.findIndex((r) => r.idAsuhan === idAsuhan);
    if (idx < 0) throw new Error('Catatan Asuhan Kebidanan tidak ditemukan.');
    list.splice(idx, 1);
    await persistState(state);
    return { success: true, message: `Asuhan ${idAsuhan} berhasil dihapus.` } as unknown as T;
  }

  if (rawPath === '/api/ponek/kinerja-targets' && method === 'PUT') {
    if (!canManagePonekSdmKendala(profile)) {
      throw new Error('Anda tidak memiliki izin mengatur target Kinerja VK & PONEK.');
    }
    const nextTargets: Partial<Record<PonekKinerjaKey, number>> = {};
    for (const def of PONEK_KINERJA_DEFS) {
      const raw = body[def.key];
      if (raw === '' || raw === null || raw === undefined) continue;
      const num = Number(raw);
      if (Number.isFinite(num) && num > 0) nextTargets[def.key] = Math.round(num);
    }
    state.kinerjaTargets = nextTargets;
    await persistState(state);
    return { success: true, kinerjaTargets: nextTargets, message: 'Target opsional 7 Kinerja VK & PONEK tersimpan.' } as unknown as T;
  }

  return null;
}
