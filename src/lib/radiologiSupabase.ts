import { supabase } from './supabase';
import type {
  ExamMasterItem,
  MasterDataBundle,
  RadiologiSurveyIdentifikasiRecord,
  UserProfile,
} from '../shared/types';
import {
  canAccessRadiologiSurvey,
  evaluateRadSurveyStatus,
} from '../shared/radiologi';
import { mergePerda2025ExamsIntoList } from '../shared/radiologyCatalog';
import { normalizeIsoDate } from '../shared/dateUtils';

const TABLE_NAME = 'rad_survey_identifikasi';
const LOCAL_FALLBACK_KEY = 'sim_yanmed_rad_survey_local_v1';

let cachedRadSurvey: RadiologiSurveyIdentifikasiRecord[] = [];
let cacheLoaded = false;

export function clearRadSurveyMemoryCache(): void {
  cachedRadSurvey = [];
  cacheLoaded = false;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(LOCAL_FALLBACK_KEY);
    } catch {
      // ignore storage restrictions
    }
  }
}

export function getCachedRadSurveyForPmkp(): RadiologiSurveyIdentifikasiRecord[] {
  return cachedRadSurvey;
}

function isMissingTableError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const code = String(err.code || '');
  const msg = String(err.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('schema cache') ||
    msg.includes('could not find the table')
  );
}

function readLocalFallback(): RadiologiSurveyIdentifikasiRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RadiologiSurveyIdentifikasiRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalFallback(items: RadiologiSurveyIdentifikasiRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

function mapDbRowToSurvey(row: Record<string, unknown>): RadiologiSurveyIdentifikasiRecord {
  const tgl = String(row.tanggal_observasi || '').slice(0, 10);
  const pb = String(row.periode_bulan || (tgl ? tgl.slice(0, 7) : ''));
  const yr = Number(row.tahun || 0) || (pb ? Number(pb.slice(0, 4)) : new Date().getFullYear());
  const tanyaNama = Boolean(row.tanya_nama);
  const tanyaTglLahir = Boolean(row.tanya_tgl_lahir);
  const metodeVerbal = Boolean(row.metode_verbal);
  const metodeVisual = Boolean(row.metode_visual);
  const ev = evaluateRadSurveyStatus(tanyaNama, tanyaTglLahir, metodeVerbal, metodeVisual);
  return {
    idObservasi: String(row.id_observasi || ''),
    tanggalObservasi: tgl,
    jamObservasi: String(row.jam_observasi || '08:00').slice(0, 5),
    periodeBulan: pb,
    tahun: yr,
    noRm: String(row.no_rm || ''),
    namaPasien: String(row.nama_pasien || ''),
    namaPetugas: String(row.nama_petugas || ''),
    profesiPetugas: String(row.profesi_petugas || 'Petugas Radiologi'),
    unitRuangan: String(row.unit_ruangan || 'Radiologi'),
    momenIdentifikasi: String(row.momen_identifikasi || 'Sebelum Pemeriksaan Pasien'),
    tanyaNama,
    tanyaTglLahir,
    metodeVerbal,
    metodeVisual,
    catatanVerbalVisual: String(row.catatan_verbal_visual || ev.catatanVerbalVisual),
    statusKepatuhan: (row.status_kepatuhan === 'Patuh' || row.status_kepatuhan === 'Tidak Patuh'
      ? row.status_kepatuhan
      : ev.statusKepatuhan) as 'Patuh' | 'Tidak Patuh',
    keteranganTambahan: String(row.keterangan_tambahan || ''),
    observerName: String(row.observer_name || ''),
    createdAt: String(row.created_at || ''),
  };
}

function surveyToDbRow(rec: RadiologiSurveyIdentifikasiRecord): Record<string, unknown> {
  return {
    id_observasi: rec.idObservasi,
    tanggal_observasi: rec.tanggalObservasi,
    jam_observasi: rec.jamObservasi,
    periode_bulan: rec.periodeBulan,
    tahun: rec.tahun,
    no_rm: rec.noRm,
    nama_pasien: rec.namaPasien,
    nama_petugas: rec.namaPetugas,
    profesi_petugas: rec.profesiPetugas,
    unit_ruangan: rec.unitRuangan,
    momen_identifikasi: rec.momenIdentifikasi,
    tanya_nama: rec.tanyaNama,
    tanya_tgl_lahir: rec.tanyaTglLahir,
    metode_verbal: rec.metodeVerbal,
    metode_visual: rec.metodeVisual,
    catatan_verbal_visual: rec.catatanVerbalVisual,
    status_kepatuhan: rec.statusKepatuhan,
    keterangan_tambahan: rec.keteranganTambahan,
    observer_name: rec.observerName,
    created_at: rec.createdAt || new Date().toISOString(),
  };
}

export async function loadRadSurveyCacheSupabase(): Promise<RadiologiSurveyIdentifikasiRecord[]> {
  if (!supabase) {
    cachedRadSurvey = readLocalFallback();
    cacheLoaded = true;
    return cachedRadSurvey;
  }
  const { data, error } = await supabase
    .from(TABLE_NAME)
    .select('*')
    .order('tanggal_observasi', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    if (isMissingTableError(error)) {
      cachedRadSurvey = readLocalFallback();
      cacheLoaded = true;
      return cachedRadSurvey;
    }
    if (!cacheLoaded) {
      cachedRadSurvey = readLocalFallback();
      cacheLoaded = true;
    }
    return cachedRadSurvey;
  }
  cachedRadSurvey = ((data || []) as Record<string, unknown>[]).map(mapDbRowToSurvey);
  cacheLoaded = true;
  return cachedRadSurvey;
}

function nextSeqForMonth(list: RadiologiSurveyIdentifikasiRecord[], periodeBulan: string): number {
  const ymClean = String(periodeBulan || '').replace(/[^0-9]/g, '').slice(0, 6);
  const prefix = `SID-${ymClean}-`;
  let maxSeq = 0;
  for (const r of list) {
    if (r.idObservasi.startsWith(prefix)) {
      const n = parseInt(r.idObservasi.slice(prefix.length), 10);
      if (!isNaN(n) && n > maxSeq) maxSeq = n;
    }
  }
  return maxSeq;
}

function filterSurveyByDates(
  list: RadiologiSurveyIdentifikasiRecord[],
  startDate: string,
  endDate: string
): RadiologiSurveyIdentifikasiRecord[] {
  if (!startDate && !endDate) return list;
  return list.filter((r) => {
    const d = String(r.tanggalObservasi || '').slice(0, 10);
    if (!d) return false;
    if (startDate && d < startDate) return false;
    if (endDate && d > endDate) return false;
    return true;
  });
}

export async function handleRadiologiSupabaseRequest<T>(
  rawPath: string,
  params: URLSearchParams,
  method: string,
  body: Record<string, unknown>,
  user: UserProfile,
  rowsToMasterBundle: (rows: Record<string, unknown>[]) => { master: MasterDataBundle }
): Promise<T | null> {
  if (!rawPath.startsWith('/api/radiologi')) return null;
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');

  // 1. Safe idempotent upsert OR clean 260 replace of Perda Kab. Karawang No. 6 Tahun 2025 actions
  if (rawPath === '/api/radiologi/sync-perda-2025' && method === 'POST') {
    const replaceLegacy = Boolean(body?.replaceLegacy);
    const { data: existingRows, error: fetchErr } = await supabase.from('master_data').select('*');
    if (fetchErr) throw new Error(fetchErr.message);

    const { master } = rowsToMasterBundle((existingRows || []) as Record<string, unknown>[]);
    const existingCodes = new Set(master.pemeriksaan.map((e) => e.kode));

    const makeCode = (idx: number) => {
      let n = idx;
      let candidate = `RAD-${String(n).padStart(3, '0')}`;
      while (existingCodes.has(candidate)) {
        n++;
        candidate = `RAD-${String(n).padStart(3, '0')}`;
      }
      existingCodes.add(candidate);
      return candidate;
    };

    const { nextList, mode, added, updated, aliasBackfilled, removed } =
      mergePerda2025ExamsIntoList<ExamMasterItem>(master.pemeriksaan, makeCode, replaceLegacy);

    if (replaceLegacy) {
      const { error: delErr } = await supabase
        .from('master_data')
        .delete()
        .eq('kategori', 'PEMERIKSAAN')
        .eq('unit_code', 'RAD');
      if (delErr) throw new Error(delErr.message);
    }

    const radItems = nextList.filter((e) => e.unitCode === 'RAD');
    const upsertRows = radItems.map((e) => ({
      id: `EXM-${e.kode}`,
      kategori: 'PEMERIKSAAN',
      unit_code: 'RAD',
      kode: e.kode,
      nama: e.nama,
      atribut: {
        modalitas: e.modalitas,
        isThorax: Boolean(e.isThorax),
        tarifRp: Number(e.tarifRp || 0),
        kelompokTarif: e.kelompokTarif || '',
      },
      status_aktif: e.statusAktif !== false,
    }));

    const chunkSize = 100;
    for (let i = 0; i < upsertRows.length; i += chunkSize) {
      const chunk = upsertRows.slice(i, i + chunkSize);
      const { error: upErr } = await supabase.from('master_data').upsert(chunk);
      if (upErr) throw new Error(upErr.message);
    }

    const { data: refreshedRows } = await supabase.from('master_data').select('*');
    const refreshed = rowsToMasterBundle((refreshedRows || []) as Record<string, unknown>[]);
    return {
      master: refreshed.master,
      mode,
      added,
      updated,
      aliasBackfilled,
      removed,
      totalRadExams: refreshed.master.pemeriksaan.filter((e) => e.unitCode === 'RAD').length,
    } as unknown as T;
  }

  // 2. Survey Identifikasi Pasien (INM) — strictly restricted
  if (!canAccessRadiologiSurvey(user)) {
    throw new Error(
      'Akses ditolak. Menu Survey Identifikasi Pasien (INM) khusus Super Admin, Manajemen, Kepala Instalasi, dan Koordinator Radiologi.'
    );
  }

  if (rawPath === '/api/radiologi/survey' && method === 'GET') {
    const startDate = normalizeIsoDate(params.get('startDate') || '');
    const endDate = normalizeIsoDate(params.get('endDate') || '');
    const all = await loadRadSurveyCacheSupabase();
    return {
      records: filterSurveyByDates(all, startDate, endDate),
      startDate,
      endDate,
    } as unknown as T;
  }

  if (rawPath === '/api/radiologi/survey/batch' && method === 'POST') {
    const todayIso = new Date().toISOString().slice(0, 10);
    const tanggalObservasi = normalizeIsoDate(String(body.tanggalObservasi || todayIso)) || todayIso;
    const periodeBulan = tanggalObservasi.slice(0, 7);
    const tahun = Number(periodeBulan.slice(0, 4)) || new Date().getFullYear();
    const jamObservasi = String(body.jamObservasi || new Date().toTimeString().slice(0, 5)).slice(0, 5);
    const namaPetugas = String(body.namaPetugas || '').trim();
    if (!namaPetugas) throw new Error('Nama Petugas yang diobservasi wajib diisi.');

    const rawMomen = Array.isArray(body.momenList)
      ? body.momenList.map((m) => String(m || '').trim()).filter(Boolean)
      : [String(body.momenIdentifikasi || 'Sebelum Pemeriksaan Pasien').trim()];
    const momenList = rawMomen.length > 0 ? rawMomen : ['Sebelum Pemeriksaan Pasien'];

    const tanyaNama = Boolean(body.tanyaNama);
    const tanyaTglLahir = Boolean(body.tanyaTglLahir);
    const metodeVerbal = Boolean(body.metodeVerbal);
    const metodeVisual = Boolean(body.metodeVisual);
    const ev = evaluateRadSurveyStatus(tanyaNama, tanyaTglLahir, metodeVerbal, metodeVisual);

    const existing = await loadRadSurveyCacheSupabase();
    const ymClean = periodeBulan.replace(/[^0-9]/g, '').slice(0, 6);
    let seq = nextSeqForMonth(existing, periodeBulan);
    const nowIso = new Date().toISOString();

    const created: RadiologiSurveyIdentifikasiRecord[] = momenList.map((momen) => {
      seq++;
      return {
        idObservasi: `SID-${ymClean}-${String(seq).padStart(4, '0')}`,
        tanggalObservasi,
        jamObservasi,
        periodeBulan,
        tahun,
        noRm: String(body.noRm || '').trim(),
        namaPasien: String(body.namaPasien || '').trim(),
        namaPetugas,
        profesiPetugas: String(body.profesiPetugas || 'Petugas Radiologi').trim(),
        unitRuangan: String(body.unitRuangan || 'Radiologi').trim(),
        momenIdentifikasi: momen,
        tanyaNama,
        tanyaTglLahir,
        metodeVerbal,
        metodeVisual,
        catatanVerbalVisual: ev.catatanVerbalVisual,
        statusKepatuhan: ev.statusKepatuhan,
        keteranganTambahan: String(body.keteranganTambahan || '').trim(),
        observerName: user.namaLengkap,
        createdAt: nowIso,
      };
    });

    const { error } = await supabase.from(TABLE_NAME).insert(created.map(surveyToDbRow));
    if (error) {
      if (isMissingTableError(error)) {
        cachedRadSurvey = [...created, ...existing];
        writeLocalFallback(cachedRadSurvey);
        return { records: created, count: created.length, localFallback: true } as unknown as T;
      }
      throw new Error(error.message);
    }

    cachedRadSurvey = [...created, ...existing];
    return { records: created, count: created.length } as unknown as T;
  }

  const idMatch = rawPath.match(/^\/api\/radiologi\/survey\/([^/]+)$/);
  if (idMatch && method === 'PUT') {
    const id = decodeURIComponent(idMatch[1]);
    const existing = await loadRadSurveyCacheSupabase();
    const cur = existing.find((r) => r.idObservasi === id);
    if (!cur) throw new Error('Data observasi tidak ditemukan.');

    const tanggalObservasi =
      normalizeIsoDate(String(body.tanggalObservasi || cur.tanggalObservasi)) || cur.tanggalObservasi;
    const periodeBulan = tanggalObservasi.slice(0, 7);
    const tahun = Number(periodeBulan.slice(0, 4)) || cur.tahun;
    const tanyaNama = body.tanyaNama !== undefined ? Boolean(body.tanyaNama) : cur.tanyaNama;
    const tanyaTglLahir =
      body.tanyaTglLahir !== undefined ? Boolean(body.tanyaTglLahir) : cur.tanyaTglLahir;
    const metodeVerbal =
      body.metodeVerbal !== undefined ? Boolean(body.metodeVerbal) : cur.metodeVerbal;
    const metodeVisual =
      body.metodeVisual !== undefined ? Boolean(body.metodeVisual) : cur.metodeVisual;
    const ev = evaluateRadSurveyStatus(tanyaNama, tanyaTglLahir, metodeVerbal, metodeVisual);

    const updated: RadiologiSurveyIdentifikasiRecord = {
      ...cur,
      tanggalObservasi,
      jamObservasi: String(body.jamObservasi ?? cur.jamObservasi).slice(0, 5),
      periodeBulan,
      tahun,
      noRm: String(body.noRm ?? cur.noRm).trim(),
      namaPasien: String(body.namaPasien ?? cur.namaPasien).trim(),
      namaPetugas: String(body.namaPetugas ?? cur.namaPetugas).trim(),
      profesiPetugas: String(body.profesiPetugas ?? cur.profesiPetugas).trim(),
      unitRuangan: String(body.unitRuangan ?? cur.unitRuangan).trim(),
      momenIdentifikasi: String(body.momenIdentifikasi ?? cur.momenIdentifikasi).trim(),
      tanyaNama,
      tanyaTglLahir,
      metodeVerbal,
      metodeVisual,
      catatanVerbalVisual: ev.catatanVerbalVisual,
      statusKepatuhan: ev.statusKepatuhan,
      keteranganTambahan: String(body.keteranganTambahan ?? cur.keteranganTambahan).trim(),
    };

    const { error } = await supabase
      .from(TABLE_NAME)
      .update(surveyToDbRow(updated))
      .eq('id_observasi', id);

    if (error && !isMissingTableError(error)) throw new Error(error.message);
    cachedRadSurvey = existing.map((r) => (r.idObservasi === id ? updated : r));
    if (error && isMissingTableError(error)) writeLocalFallback(cachedRadSurvey);
    return { record: updated } as unknown as T;
  }

  if (idMatch && method === 'DELETE') {
    const id = decodeURIComponent(idMatch[1]);
    const existing = await loadRadSurveyCacheSupabase();
    const { error } = await supabase.from(TABLE_NAME).delete().eq('id_observasi', id);
    if (error && !isMissingTableError(error)) throw new Error(error.message);
    cachedRadSurvey = existing.filter((r) => r.idObservasi !== id);
    if (error && isMissingTableError(error)) writeLocalFallback(cachedRadSurvey);
    return { ok: true, id } as unknown as T;
  }

  return null;
}
