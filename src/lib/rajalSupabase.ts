import { supabase } from './supabase';
import type {
  RajalIdentifikasiSurvey,
  RajalJamBuka,
  RajalPoli,
  RajalPublicTvPayload,
  RajalRefItem,
  RajalSensus,
  RajalSkpKendalaLog,
  RajalStateBundle,
  RajalVisit,
  RajalYesNo,
  UserProfile,
} from '../shared/types';
import {
  calcAgeYears,
  canAccessRajalModule,
  canAccessRajalPoli,
  canDeleteRajal,
  canEditRajalOperational,
  canManageRajalMaster,
  computeIdentifikasiPatuh,
  computeJamBukaMeta,
  computeRajalPublicTvPayload,
  computeStatusWtrj,
  computeWtrjMinutes,
  ensureRajalStateUpgraded,
  getWibNowHhmm,
  getWibToday,
  normalizeRajalJenisInsiden,
} from '../shared/rajal';
import { createInitialRajalSeed } from '../shared/rajalSeed';

const LOCAL_FALLBACK_KEY = 'sim_yanmed_rajal_local_fallback_v1';
const STATE_ROW_ID = 'default';

let fallbackActive = false;
let cachedState: RajalStateBundle | null = null;

export function clearRajalMemoryCache(): void {
  cachedState = null;
}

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

function loadFallbackState(): RajalStateBundle {
  if (cachedState) return cachedState;
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(LOCAL_FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as RajalStateBundle;
        if (parsed && Array.isArray(parsed.polis) && Array.isArray(parsed.visits)) {
          ensureRajalStateUpgraded(parsed);
          cachedState = parsed;
          return cachedState;
        }
      }
    } catch {
      // ignore corrupted cache and reseed
    }
  }
  cachedState = createInitialRajalSeed();
  saveFallbackState(cachedState);
  return cachedState;
}

function saveFallbackState(next: RajalStateBundle): void {
  cachedState = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
}

export function getCachedRajalStateForPmkp(): RajalStateBundle | null {
  if (cachedState) return cachedState;
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(LOCAL_FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as RajalStateBundle;
        if (parsed && Array.isArray(parsed.visits)) {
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

async function readState(): Promise<{ state: RajalStateBundle; fallbackNotice?: string }> {
  if (fallbackActive || !supabase) {
    return {
      state: loadFallbackState(),
      fallbackNotice: !supabase
        ? 'Mode penyimpanan lokal aktif (konfigurasi Supabase belum tersedia).'
        : 'Tabel Rawat Jalan di Supabase belum dimigrasi — menggunakan penyimpanan lokal browser.',
    };
  }

  try {
    const { data, error } = await supabase
      .from('rajal_state_store')
      .select('payload')
      .eq('id', STATE_ROW_ID)
      .maybeSingle();
    if (error) {
      if (isMissingRelation(error)) {
        fallbackActive = true;
        return {
          state: loadFallbackState(),
          fallbackNotice: 'Tabel Rawat Jalan belum tersedia di Supabase — data tersimpan sementara di browser.',
        };
      }
      throw new Error(error.message);
    }
    if (data && data.payload && typeof data.payload === 'object') {
      const p = data.payload as RajalStateBundle;
      if (Array.isArray(p.polis) && Array.isArray(p.visits)) {
        if (ensureRajalStateUpgraded(p)) {
          await persistState(p);
        } else {
          cachedState = p;
        }
        return { state: p };
      }
    }
    const seeded = createInitialRajalSeed();
    await persistState(seeded);
    return { state: seeded };
  } catch {
    fallbackActive = true;
    return {
      state: loadFallbackState(),
      fallbackNotice: 'Koneksi tabel Rawat Jalan beralih ke penyimpanan lokal browser.',
    };
  }
}

async function persistState(next: RajalStateBundle): Promise<void> {
  saveFallbackState(next);
  if (fallbackActive || !supabase) return;
  const { error } = await supabase.from('rajal_state_store').upsert({
    id: STATE_ROW_ID,
    payload: next,
    updated_at: new Date().toISOString(),
  });
  if (isMissingRelation(error)) {
    fallbackActive = true;
    return;
  }
  if (error) throw new Error(error.message);
}

function asYesNo(v: unknown): RajalYesNo {
  return v === 'Ya' || v === true || v === 'true' ? 'Ya' : 'Tidak';
}

export async function fetchPublicRajalTvSupabase(): Promise<RajalPublicTvPayload> {
  const { state } = await readState();
  return computeRajalPublicTvPayload(state, getWibToday());
}

export async function handleRajalSupabaseRequest<T>(
  rawPath: string,
  _params: URLSearchParams,
  method: string,
  body: Record<string, unknown>,
  user: UserProfile | null
): Promise<T | null> {
  if (!rawPath.startsWith('/api/rajal')) return null;

  if (!user) throw new Error('Sesi tidak valid. Silakan login kembali.');
  if (!canAccessRajalModule(user)) {
    throw new Error('Anda tidak memiliki hak akses ke modul Rawat Jalan.');
  }

  const { state, fallbackNotice } = await readState();

  // Bootstrap
  if (rawPath === '/api/rajal/bootstrap' && method === 'GET') {
    return {
      ...state,
      serverTime: new Date().toISOString(),
      ...(fallbackNotice ? { supabaseFallbackNotice: fallbackNotice } : {}),
    } as unknown as T;
  }

  // Patient lookup by No. RM
  const lookupMatch = rawPath.match(/^\/api\/rajal\/patients\/lookup\/([^/]+)$/);
  if (lookupMatch && method === 'GET') {
    const noRm = decodeURIComponent(lookupMatch[1]).trim().toLowerCase();
    const matched = state.visits
      .filter((v) => v.noRm.toLowerCase() === noRm)
      .sort((a, b) => (b.tanggal + b.jamDaftar).localeCompare(a.tanggal + a.jamDaftar));
    if (matched.length === 0) return { found: false } as unknown as T;
    const latest = matched[0];
    return {
      found: true,
      patient: {
        noRm: latest.noRm,
        namaPasien: latest.namaPasien,
        nik: latest.nik || '',
        jk: latest.jk,
        tglLahir: latest.tglLahir,
        umur: latest.umur,
        jaminan: latest.jaminan,
        totalKunjungan: matched.length,
        lastTanggal: latest.tanggal,
        lastPoli: latest.kodePoli,
      },
    } as unknown as T;
  }

  // VISITS CRUD
  if (rawPath === '/api/rajal/visits' && method === 'POST') {
    if (!canEditRajalOperational(user)) throw new Error('Role Manajemen hanya memiliki akses baca.');
    const kodePoli = String(body.kodePoli || '').trim();
    if (!kodePoli || !canAccessRajalPoli(user, kodePoli)) {
      throw new Error('Anda tidak memiliki akses input untuk poliklinik tersebut.');
    }
    const noRm = String(body.noRm || '').trim();
    const namaPasien = String(body.namaPasien || '').trim();
    if (!noRm || !namaPasien) throw new Error('No. RM dan Nama Pasien wajib diisi.');
    const tanggal = String(body.tanggal || getWibToday()).slice(0, 10);
    const jamDaftar = String(body.jamDaftar || '08:00').slice(0, 5);
    const jamSkrining = String(body.jamSkrining || '').slice(0, 5);
    const jamDokter = String(body.jamDokter || '').slice(0, 5);
    const jamSelesai = String(body.jamSelesai || '').slice(0, 5);
    const eksklusiWtrj = Boolean(body.eksklusiWtrj);
    const wtrjMenit = jamDokter ? computeWtrjMinutes(jamDaftar, jamDokter) : null;
    const tglLahir = String(body.tglLahir || '').slice(0, 10);
    const item: RajalVisit = {
      id: `RJ-KJ-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      tanggal,
      sesiPelayanan: body.sesiPelayanan === 'Siang' ? 'Siang' : 'Pagi',
      kodePoli,
      noRm,
      namaPasien,
      nik: String(body.nik || '').replace(/\D+/g, '').slice(0, 16),
      jk: body.jk === 'P' ? 'P' : 'L',
      tglLahir,
      umur: Number(body.umur) || calcAgeYears(tglLahir),
      jenisPasien: body.jenisPasien === 'Baru' ? 'Baru' : 'Lama',
      caraDaftar: String(body.caraDaftar || 'Loket / APM Mandiri'),
      jaminan: String(body.jaminan || 'BPJS Kesehatan'),
      dpjp: String(body.dpjp || ''),
      jamDaftar,
      jamSkrining,
      jamDokter,
      jamSelesai,
      wtrjMenit,
      statusWtrj: computeStatusWtrj(wtrjMenit, eksklusiWtrj),
      penyebabTungguLama: String(body.penyebabTungguLama || ''),
      eksklusiWtrj,
      icd10: String(body.icd10 || ''),
      diagnosa: String(body.diagnosa || ''),
      penunjangLab: Boolean(body.penunjangLab),
      penunjangRad: Boolean(body.penunjangRad),
      penunjangFarmasi: Boolean(body.penunjangFarmasi),
      rmeLengkap24j: body.rmeLengkap24j !== false,
      asesmenRisikoJatuh: body.asesmenRisikoJatuh !== false,
      skriningRisikoJatuh:
        body.skriningRisikoJatuh === 'Tinggi' || body.skriningRisikoJatuh === 'Sedang'
          ? body.skriningRisikoJatuh
          : 'Rendah',
      jenisInsiden: normalizeRajalJenisInsiden(body.jenisInsiden),
      disposisi: String(body.disposisi || 'Pulang (Selesai Pelayanan)'),
      statusKunjungan: (body.statusKunjungan as RajalVisit['statusKunjungan']) || (jamSelesai ? 'Selesai' : 'Menunggu'),
      catatan: String(body.catatan || ''),
      createdBy: user.username,
      updatedAt: new Date().toISOString(),
    };
    state.visits.unshift(item);
    await persistState(state);
    return { visit: item } as unknown as T;
  }

  const visitMatch = rawPath.match(/^\/api\/rajal\/visits\/([^/]+)$/);
  if (visitMatch && method === 'PUT') {
    if (!canEditRajalOperational(user)) throw new Error('Role Manajemen hanya memiliki akses baca.');
    const id = decodeURIComponent(visitMatch[1]);
    const idx = state.visits.findIndex((v) => v.id === id);
    if (idx === -1) throw new Error('Data kunjungan tidak ditemukan.');
    const cur = state.visits[idx];
    const nextPoli = String(body.kodePoli || cur.kodePoli);
    if (!canAccessRajalPoli(user, cur.kodePoli) || !canAccessRajalPoli(user, nextPoli)) {
      throw new Error('Anda tidak memiliki akses mengubah kunjungan poliklinik ini.');
    }
    const jamDaftar = String(body.jamDaftar ?? cur.jamDaftar).slice(0, 5);
    const jamDokter = String(body.jamDokter ?? cur.jamDokter).slice(0, 5);
    const eksklusiWtrj = body.eksklusiWtrj !== undefined ? Boolean(body.eksklusiWtrj) : cur.eksklusiWtrj;
    const wtrjMenit = jamDokter ? computeWtrjMinutes(jamDaftar, jamDokter) : null;
    const tglLahir = String(body.tglLahir ?? cur.tglLahir).slice(0, 10);
    const updated: RajalVisit = {
      ...cur,
      ...body,
      id: cur.id,
      sesiPelayanan: body.sesiPelayanan === 'Siang' ? 'Siang' : body.sesiPelayanan === 'Pagi' ? 'Pagi' : cur.sesiPelayanan || 'Pagi',
      nik: body.nik !== undefined ? String(body.nik || '').replace(/\D+/g, '').slice(0, 16) : cur.nik || '',
      kodePoli: nextPoli,
      tglLahir,
      umur: body.umur !== undefined ? Number(body.umur) : calcAgeYears(tglLahir),
      jamDaftar,
      jamDokter,
      eksklusiWtrj,
      wtrjMenit,
      statusWtrj: computeStatusWtrj(wtrjMenit, eksklusiWtrj),
      jenisInsiden: normalizeRajalJenisInsiden(body.jenisInsiden ?? cur.jenisInsiden),
      updatedAt: new Date().toISOString(),
    };
    state.visits[idx] = updated;
    await persistState(state);
    return { visit: updated } as unknown as T;
  }

  if (visitMatch && method === 'DELETE') {
    if (!canDeleteRajal(user)) throw new Error('Role Anda tidak memiliki izin menghapus kunjungan.');
    const id = decodeURIComponent(visitMatch[1]);
    const idx = state.visits.findIndex((v) => v.id === id);
    if (idx === -1) throw new Error('Data kunjungan tidak ditemukan.');
    if (!canAccessRajalPoli(user, state.visits[idx].kodePoli)) {
      throw new Error('Anda tidak memiliki akses menghapus kunjungan poliklinik ini.');
    }
    state.visits.splice(idx, 1);
    await persistState(state);
    return { ok: true } as unknown as T;
  }

  // JAM BUKA POLI CRUD
  if (rawPath === '/api/rajal/jam-buka' && method === 'POST') {
    if (!canEditRajalOperational(user)) throw new Error('Role Manajemen hanya memiliki akses baca.');
    const kodePoli = String(body.kodePoli || '').trim();
    if (!kodePoli || !canAccessRajalPoli(user, kodePoli)) {
      throw new Error('Anda tidak memiliki akses input jam buka untuk poliklinik tersebut.');
    }
    const poli = state.polis.find((p) => p.kodePoli === kodePoli);
    const jamStandar = String(body.jamStandar || poli?.jamBukaStd || '07:30').slice(0, 5);
    const jamAktual = String(body.jamAktual || jamStandar).slice(0, 5);
    const override = body.status === 'Tidak Praktik' ? 'Tidak Praktik' : undefined;
    const meta = computeJamBukaMeta(jamStandar, jamAktual, override);
    const item: RajalJamBuka = {
      id: `RJ-JB-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      tanggal: String(body.tanggal || getWibToday()).slice(0, 10),
      kodePoli,
      dpjp: String(body.dpjp || poli?.dpjpUtama || ''),
      jamStandar,
      jamAktual,
      selisihMenit: meta.selisihMenit,
      status: meta.status,
      alasan: String(body.alasan || ''),
      tindakLanjut: String(body.tindakLanjut || ''),
      createdBy: user.username,
      updatedAt: new Date().toISOString(),
    };
    const existingIdx = state.jamBuka.findIndex((j) => j.tanggal === item.tanggal && j.kodePoli === item.kodePoli);
    if (existingIdx >= 0) {
      item.id = state.jamBuka[existingIdx].id;
      state.jamBuka[existingIdx] = item;
    } else {
      state.jamBuka.unshift(item);
    }
    await persistState(state);
    return { jamBuka: item } as unknown as T;
  }

  const jbMatch = rawPath.match(/^\/api\/rajal\/jam-buka\/([^/]+)$/);
  if (jbMatch && method === 'DELETE') {
    if (!canDeleteRajal(user)) throw new Error('Role Anda tidak memiliki izin menghapus log jam buka.');
    const id = decodeURIComponent(jbMatch[1]);
    const idx = state.jamBuka.findIndex((j) => j.id === id);
    if (idx === -1) throw new Error('Log jam buka tidak ditemukan.');
    state.jamBuka.splice(idx, 1);
    await persistState(state);
    return { ok: true } as unknown as T;
  }

  // SENSUS / TUTUP POLI
  if (rawPath === '/api/rajal/sensus/close' && method === 'POST') {
    if (!canEditRajalOperational(user)) throw new Error('Role Manajemen hanya memiliki akses baca.');
    const kodePoli = String(body.kodePoli || '').trim();
    if (!kodePoli || !canAccessRajalPoli(user, kodePoli)) {
      throw new Error('Anda tidak memiliki akses menutup sensus poliklinik ini.');
    }
    const tanggal = String(body.tanggal || getWibToday()).slice(0, 10);
    const visits = state.visits.filter((v) => v.tanggal === tanggal && v.kodePoli === kodePoli);
    const active = visits.filter((v) => v.statusKunjungan !== 'Batal');
    const wEligible = active.filter((v) => !v.eksklusiWtrj && v.wtrjMenit !== null);
    const waktuTutup = String(body.waktuTutup || getWibNowHhmm()).slice(0, 5);
    const [hh, mm] = waktuTutup.split(':').map(Number);
    const late = Number.isFinite(hh) && (hh > 14 || (hh === 14 && (mm || 0) > 15));
    const item: RajalSensus = {
      id: `RJ-SN-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      tanggal,
      kodePoli,
      totalKunjungan: visits.length,
      pasienBaru: visits.filter((v) => v.jenisPasien === 'Baru').length,
      pasienLama: visits.filter((v) => v.jenisPasien === 'Lama').length,
      totalSelesai: visits.filter((v) => v.statusKunjungan === 'Selesai').length,
      totalBatal: visits.filter((v) => v.statusKunjungan === 'Batal').length,
      avgWtrjMenit:
        wEligible.length > 0
          ? Number((wEligible.reduce((s, v) => s + (v.wtrjMenit ?? 0), 0) / wEligible.length).toFixed(1))
          : 0,
      patuhWtrjCount: wEligible.filter((v) => (v.wtrjMenit ?? 999) <= 60).length,
      statusTutup: late ? 'Tutup Terlambat' : 'Tutup Tepat Waktu',
      waktuTutup,
      catatan: String(body.catatan || ''),
      closedBy: user.namaLengkap,
      updatedAt: new Date().toISOString(),
    };
    const existingIdx = state.sensus.findIndex((s) => s.tanggal === tanggal && s.kodePoli === kodePoli);
    if (existingIdx >= 0) {
      item.id = state.sensus[existingIdx].id;
      state.sensus[existingIdx] = item;
    } else {
      state.sensus.unshift(item);
    }
    await persistState(state);
    return { sensus: item } as unknown as T;
  }

  // SURVEY IDENTIFIKASI PASIEN (INM)
  if (rawPath === '/api/rajal/identifikasi' && method === 'POST') {
    if (!canEditRajalOperational(user)) throw new Error('Role Manajemen hanya memiliki akses baca.');
    const kodePoli = String(body.kodePoli || '').trim();
    if (!kodePoli || !canAccessRajalPoli(user, kodePoli)) {
      throw new Error('Anda tidak memiliki akses input survey untuk poliklinik ini.');
    }
    const tn = asYesNo(body.tanyaNama);
    const tl = asYesNo(body.tanyaTglLahir);
    const vb = asYesNo(body.verbal);
    const vs = asYesNo(body.visual);
    const item: RajalIdentifikasiSurvey = {
      id: `RJ-ID-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      tanggal: String(body.tanggal || getWibToday()).slice(0, 10),
      kodePoli,
      profesi: String(body.profesi || 'Perawat'),
      namaPetugas: String(body.namaPetugas || ''),
      momen: String(body.momen || 'Sebelum Pemeriksaan Pasien'),
      noRm: String(body.noRm || ''),
      tanyaNama: tn,
      tanyaTglLahir: tl,
      verbal: vb,
      visual: vs,
      patuh: computeIdentifikasiPatuh(tn, tl, vb, vs),
      catatan: String(body.catatan || ''),
      observer: user.namaLengkap,
      updatedAt: new Date().toISOString(),
    };
    state.identifikasi.unshift(item);
    await persistState(state);
    return { survey: item } as unknown as T;
  }

  if (rawPath === '/api/rajal/identifikasi/batch' && method === 'POST') {
    if (!canEditRajalOperational(user)) throw new Error('Role Manajemen hanya memiliki akses baca.');
    const kodePoli = String(body.kodePoli || '').trim();
    if (!kodePoli || !canAccessRajalPoli(user, kodePoli)) {
      throw new Error('Anda tidak memiliki akses input survey untuk poliklinik tersebut.');
    }
    const items = Array.isArray(body.items) ? (body.items as Array<Record<string, unknown>>) : [];
    if (items.length === 0) throw new Error('Pilih minimal satu momen observasi.');
    if (items.length > 20) throw new Error('Maksimal 20 momen per penyimpanan batch.');
    const tanggal = String(body.tanggal || getWibToday()).slice(0, 10);
    const noRm = String(body.noRm || '').trim();
    const profesi = String(body.profesi || 'Perawat').trim();
    const namaPetugas = String(body.namaPetugas || '').trim();
    const nowIso = new Date().toISOString();
    const created: RajalIdentifikasiSurvey[] = [];
    items.forEach((raw, idx) => {
      const tn = asYesNo(raw.tanyaNama);
      const tl = asYesNo(raw.tanyaTglLahir);
      const vb = asYesNo(raw.verbal);
      const vs = asYesNo(raw.visual);
      const rowPoli = String(raw.kodePoli || kodePoli).trim();
      if (!canAccessRajalPoli(user, rowPoli)) return;
      const survey: RajalIdentifikasiSurvey = {
        id: `RJ-ID-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
        tanggal,
        kodePoli: rowPoli,
        profesi: String(raw.profesi || profesi),
        namaPetugas: String(raw.namaPetugas || namaPetugas),
        momen: String(raw.momen || 'Sebelum Pemeriksaan Pasien'),
        noRm: String(raw.noRm || noRm),
        tanyaNama: tn,
        tanyaTglLahir: tl,
        verbal: vb,
        visual: vs,
        patuh: computeIdentifikasiPatuh(tn, tl, vb, vs),
        catatan: String(raw.catatan || body.catatan || ''),
        observer: user.namaLengkap,
        updatedAt: nowIso,
      };
      state.identifikasi.unshift(survey);
      created.push(survey);
    });
    if (created.length === 0) throw new Error('Tidak ada observasi yang diizinkan untuk disimpan.');
    await persistState(state);
    return { surveys: created, count: created.length } as unknown as T;
  }

  const idMatch = rawPath.match(/^\/api\/rajal\/identifikasi\/([^/]+)$/);
  if (idMatch && method === 'DELETE') {
    if (!canDeleteRajal(user)) throw new Error('Role Anda tidak memiliki izin menghapus observasi.');
    const id = decodeURIComponent(idMatch[1]);
    const idx = state.identifikasi.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error('Observasi tidak ditemukan.');
    state.identifikasi.splice(idx, 1);
    await persistState(state);
    return { ok: true } as unknown as T;
  }

  // LOGS SKP / IKM / SDM / KENDALA / LAPORAN
  if (rawPath === '/api/rajal/logs' && method === 'POST') {
    if (body.kategori !== 'LAPORAN' && !canEditRajalOperational(user)) {
      throw new Error('Role Manajemen hanya memiliki akses baca log operasional.');
    }
    const item: RajalSkpKendalaLog = {
      id: `RJ-LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      tanggal: String(body.tanggal || getWibToday()).slice(0, 10),
      kategori: (body.kategori as RajalSkpKendalaLog['kategori']) || 'SKP',
      kodePoli: String(body.kodePoli || 'ALL'),
      judul: String(body.judul || '').trim(),
      subKategori: String(body.subKategori || 'SKP-1'),
      nilaiNumerik: body.nilaiNumerik === null || body.nilaiNumerik === '' || body.nilaiNumerik === undefined ? null : Number(body.nilaiNumerik),
      denominator: body.denominator === null || body.denominator === '' || body.denominator === undefined ? null : Number(body.denominator),
      status: (body.status as RajalSkpKendalaLog['status']) || 'Open',
      uraian: String(body.uraian || ''),
      rtlPdsa: String(body.rtlPdsa || ''),
      pic: String(body.pic || user.namaLengkap),
      targetSelesai: String(body.targetSelesai || '').slice(0, 10),
      createdBy: user.username,
      updatedAt: new Date().toISOString(),
    };
    if (!item.judul) throw new Error('Judul log wajib diisi.');
    state.logs.unshift(item);
    await persistState(state);
    return { log: item } as unknown as T;
  }

  const logMatch = rawPath.match(/^\/api\/rajal\/logs\/([^/]+)$/);
  if (logMatch && method === 'PUT') {
    if (!canEditRajalOperational(user)) throw new Error('Role Manajemen hanya memiliki akses baca.');
    const id = decodeURIComponent(logMatch[1]);
    const idx = state.logs.findIndex((l) => l.id === id);
    if (idx === -1) throw new Error('Log tidak ditemukan.');
    const updated: RajalSkpKendalaLog = {
      ...state.logs[idx],
      ...body,
      id,
      updatedAt: new Date().toISOString(),
    };
    state.logs[idx] = updated;
    await persistState(state);
    return { log: updated } as unknown as T;
  }

  if (logMatch && method === 'DELETE') {
    if (!canDeleteRajal(user)) throw new Error('Role Anda tidak memiliki izin menghapus log.');
    const id = decodeURIComponent(logMatch[1]);
    const idx = state.logs.findIndex((l) => l.id === id);
    if (idx === -1) throw new Error('Log tidak ditemukan.');
    state.logs.splice(idx, 1);
    await persistState(state);
    return { ok: true } as unknown as T;
  }

  // MASTER POLIKLINIK
  if (rawPath === '/api/rajal/master/polis' && method === 'PUT') {
    if (!canManageRajalMaster(user)) throw new Error('Hanya Super Admin, Manajemen, atau Ka. Instalasi yang dapat mengubah master poliklinik.');
    const kodePoli = String(body.kodePoli || '').trim().toUpperCase();
    if (!kodePoli) throw new Error('Kode poliklinik wajib diisi.');
    const next: RajalPoli = {
      kodePoli,
      namaPoli: String(body.namaPoli || kodePoli).trim(),
      lokasi: String(body.lokasi || 'Lantai 1').trim(),
      isKlinis: body.isKlinis !== false,
      jamBukaStd: String(body.jamBukaStd || '07:30').slice(0, 5),
      jamTutupStd: String(body.jamTutupStd || '14:30').slice(0, 5),
      hariPraktik: String(body.hariPraktik || 'Senin - Jumat'),
      dpjpUtama: String(body.dpjpUtama || ''),
      kuotaHarian: Math.max(0, Number(body.kuotaHarian) || 0),
      statusAktif: body.statusAktif !== false,
    };
    const idx = state.polis.findIndex((p) => p.kodePoli === kodePoli);
    if (idx >= 0) state.polis[idx] = next;
    else state.polis.push(next);
    await persistState(state);
    return { polis: state.polis } as unknown as T;
  }

  if (rawPath === '/api/rajal/master/polis' && method === 'POST') {
    if (!canManageRajalMaster(user)) throw new Error('Hanya Super Admin, Manajemen, atau Ka. Instalasi yang dapat menambah master poliklinik.');
    const kodePoli = String(body.kodePoli || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!kodePoli) throw new Error('Kode poliklinik wajib diisi (huruf/angka/tanda hubung).');
    if (state.polis.some((p) => p.kodePoli === kodePoli)) {
      throw new Error(`Kode poliklinik ${kodePoli} sudah terdaftar.`);
    }
    const next: RajalPoli = {
      kodePoli,
      namaPoli: String(body.namaPoli || kodePoli).trim(),
      lokasi: String(body.lokasi || 'Lantai 1').trim(),
      isKlinis: body.isKlinis !== false,
      jamBukaStd: String(body.jamBukaStd || '07:30').slice(0, 5),
      jamTutupStd: String(body.jamTutupStd || '14:30').slice(0, 5),
      hariPraktik: String(body.hariPraktik || 'Senin - Jumat'),
      dpjpUtama: String(body.dpjpUtama || ''),
      kuotaHarian: Math.max(0, Number(body.kuotaHarian) || 30),
      statusAktif: body.statusAktif !== false,
    };
    state.polis.push(next);
    await persistState(state);
    return { poli: next, polis: state.polis } as unknown as T;
  }

  const poliDelMatch = rawPath.match(/^\/api\/rajal\/master\/polis\/([^/]+)$/);
  if (poliDelMatch && method === 'DELETE') {
    if (!canManageRajalMaster(user)) throw new Error('Hanya Super Admin, Manajemen, atau Ka. Instalasi yang dapat menghapus master poliklinik.');
    const kodePoli = decodeURIComponent(poliDelMatch[1]).trim().toUpperCase();
    const idx = state.polis.findIndex((p) => p.kodePoli === kodePoli);
    if (idx === -1) throw new Error('Poliklinik tidak ditemukan.');
    if (state.visits.some((v) => v.kodePoli === kodePoli)) {
      throw new Error(`Poliklinik ${kodePoli} sudah memiliki riwayat kunjungan. Nonaktifkan statusnya sebagai ganti menghapus.`);
    }
    state.polis.splice(idx, 1);
    await persistState(state);
    return { polis: state.polis } as unknown as T;
  }

  // MASTER REFERENSI
  if (rawPath === '/api/rajal/master/references' && method === 'POST') {
    if (!canManageRajalMaster(user)) throw new Error('Hanya Super Admin, Manajemen, atau Ka. Instalasi yang dapat mengubah referensi.');
    const item: RajalRefItem = {
      id: String(body.id || `RJREF-${Date.now()}`),
      kategori: (body.kategori as RajalRefItem['kategori']) || 'ICD10',
      kode: String(body.kode || '').trim(),
      label: String(body.label || '').trim(),
      extra: String(body.extra || '').trim(),
      statusAktif: body.statusAktif !== false,
    };
    if (!item.kode || !item.label) throw new Error('Kode dan label referensi wajib diisi.');
    const idx = state.references.findIndex((r) => r.id === item.id);
    if (idx >= 0) state.references[idx] = item;
    else state.references.push(item);
    await persistState(state);
    return { references: state.references } as unknown as T;
  }

  const refMatch = rawPath.match(/^\/api\/rajal\/master\/references\/([^/]+)$/);
  if (refMatch && method === 'DELETE') {
    if (!canManageRajalMaster(user)) throw new Error('Hanya Super Admin, Manajemen, atau Ka. Instalasi yang dapat menghapus referensi.');
    const id = decodeURIComponent(refMatch[1]);
    state.references = state.references.filter((r) => r.id !== id);
    await persistState(state);
    return { references: state.references } as unknown as T;
  }

  throw new Error(`Endpoint Rawat Jalan ${method} ${rawPath} tidak dikenal.`);
}
