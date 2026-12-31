import { supabase } from './supabase';
import type { UserProfile } from '../shared/types';
import {
  canAccessLabModule,
  canDeleteLabOperation,
  canManageLabMaster,
  canWriteLabOperations,
  computeLabPublicTvPayload,
  enrichLabTransaction,
  extractLabTargets,
  formatDurasiText,
  getLabQuarter,
  getLabWibToday,
  hitungDurasiMenitLintasMalam,
  hitungUsiaDanKategori,
  normalizeTime24,
  type LabAuditSkpJenis,
  type LabAuditSkpPetugas,
  type LabCriticalTbakLog,
  type LabNuhaArchiveBundle,
  type LabPmiQcLog,
  type LabPublicTvPayload,
  type LabRefItem,
  type LabReportLog,
  type LabRujukanKeluar,
  type LabSdmKendalaLog,
  type LabSensusShiftLog,
  type LabShift,
  type LabSignatories,
  type LabStateBundle,
  type LabTestMaster,
  type LabTransaction,
  type NuhaImportBatch,
  type NuhaMasterRow,
  type NuhaRikjangRow,
} from '../shared/lab';
import {
  createInitialLabNuhaSeed,
  createInitialLabSeed,
  ensureLabStateUpgraded,
  LAB_MASTER_PERDA_253,
  LAB_MASTER_PERDA_VERSION,
} from '../shared/labSeed';

const LOCAL_LAB_KEY = 'sim_yanmed_lab_local_fallback_v1';
const LOCAL_NUHA_KEY = 'sim_yanmed_lab_nuha_fallback_v1';
const STATE_ROW_ID = 'default';

let fallbackLabActive = false;
let fallbackNuhaActive = false;
let cachedLab: LabStateBundle | null = null;
let cachedNuha: LabNuhaArchiveBundle | null = null;

export function clearLabMemoryCache(): void {
  cachedLab = null;
  cachedNuha = null;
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

function loadFallbackLab(): LabStateBundle {
  if (cachedLab) return cachedLab;
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(LOCAL_LAB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as LabStateBundle;
        if (parsed && Array.isArray(parsed.transactions) && Array.isArray(parsed.masterTests)) {
          const upgraded = ensureLabStateUpgraded(parsed);
          cachedLab = upgraded.state;
          if (upgraded.changed) saveFallbackLab(cachedLab);
          return cachedLab;
        }
      }
    } catch {
      // ignore corrupted cache
    }
  }
  cachedLab = createInitialLabSeed();
  saveFallbackLab(cachedLab);
  return cachedLab;
}

function saveFallbackLab(next: LabStateBundle): void {
  cachedLab = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LOCAL_LAB_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
}

function loadFallbackNuha(): LabNuhaArchiveBundle {
  if (cachedNuha) return cachedNuha;
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(LOCAL_NUHA_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as LabNuhaArchiveBundle;
        if (parsed && Array.isArray(parsed.batches)) {
          cachedNuha = parsed;
          return cachedNuha;
        }
      }
    } catch {
      // ignore
    }
  }
  cachedNuha = createInitialLabNuhaSeed();
  saveFallbackNuha(cachedNuha);
  return cachedNuha;
}

function saveFallbackNuha(next: LabNuhaArchiveBundle): void {
  cachedNuha = next;
  if (typeof window !== 'undefined') {
    try {
      // Trim rawCols if storage approaches browser limit
      window.localStorage.setItem(LOCAL_NUHA_KEY, JSON.stringify(next));
    } catch {
      try {
        const compact: LabNuhaArchiveBundle = {
          ...next,
          masterRows: next.masterRows.slice(0, 800).map((r) => ({ ...r, rawCols: {} })),
          rikjangRows: next.rikjangRows.slice(0, 800).map((r) => ({ ...r, rawCols: {} })),
        };
        window.localStorage.setItem(LOCAL_NUHA_KEY, JSON.stringify(compact));
      } catch {
        // ignore quota errors
      }
    }
  }
}

async function readLabState(): Promise<LabStateBundle> {
  if (!supabase || fallbackLabActive) return loadFallbackLab();
  const { data, error } = await supabase
    .from('lab_state_store')
    .select('payload')
    .eq('id', STATE_ROW_ID)
    .maybeSingle();

  if (error) {
    if (isMissingRelation(error)) {
      fallbackLabActive = true;
      return loadFallbackLab();
    }
    throw new Error(error.message || 'Gagal memuat data Laboratorium dari Supabase.');
  }
  if (data?.payload && typeof data.payload === 'object') {
    const payload = data.payload as LabStateBundle;
    if (Array.isArray(payload.transactions) && Array.isArray(payload.masterTests)) {
      const upgraded = ensureLabStateUpgraded(payload);
      cachedLab = upgraded.state;
      saveFallbackLab(upgraded.state);
      if (upgraded.changed) {
        await supabase
          .from('lab_state_store')
          .upsert({ id: STATE_ROW_ID, payload: upgraded.state, updated_at: upgraded.state.updatedAt }, { onConflict: 'id' });
      }
      return upgraded.state;
    }
  }
  const seed = loadFallbackLab();
  const { error: upErr } = await supabase
    .from('lab_state_store')
    .upsert({ id: STATE_ROW_ID, payload: seed, updated_at: new Date().toISOString() }, { onConflict: 'id' });
  if (upErr && isMissingRelation(upErr)) fallbackLabActive = true;
  return seed;
}

async function writeLabState(next: LabStateBundle): Promise<LabStateBundle> {
  const stamped: LabStateBundle = { ...next, updatedAt: new Date().toISOString() };
  saveFallbackLab(stamped);
  if (!supabase || fallbackLabActive) return stamped;
  const { error } = await supabase
    .from('lab_state_store')
    .upsert({ id: STATE_ROW_ID, payload: stamped, updated_at: stamped.updatedAt }, { onConflict: 'id' });
  if (error) {
    if (isMissingRelation(error)) {
      fallbackLabActive = true;
      return stamped;
    }
    throw new Error(error.message || 'Gagal menyimpan data Laboratorium ke Supabase.');
  }
  return stamped;
}

async function readNuhaState(): Promise<LabNuhaArchiveBundle> {
  if (!supabase || fallbackNuhaActive) return loadFallbackNuha();
  const { data, error } = await supabase
    .from('lab_nuha_store')
    .select('payload')
    .eq('id', STATE_ROW_ID)
    .maybeSingle();

  if (error) {
    if (isMissingRelation(error)) {
      fallbackNuhaActive = true;
      return loadFallbackNuha();
    }
    throw new Error(error.message || 'Gagal memuat arsip NUHA dari Supabase.');
  }
  if (data?.payload && typeof data.payload === 'object') {
    const payload = data.payload as LabNuhaArchiveBundle;
    if (Array.isArray(payload.batches)) {
      cachedNuha = payload;
      saveFallbackNuha(payload);
      return payload;
    }
  }
  const seed = loadFallbackNuha();
  const { error: upErr } = await supabase
    .from('lab_nuha_store')
    .upsert({ id: STATE_ROW_ID, payload: seed, updated_at: new Date().toISOString() }, { onConflict: 'id' });
  if (upErr && isMissingRelation(upErr)) fallbackNuhaActive = true;
  return seed;
}

async function writeNuhaState(next: LabNuhaArchiveBundle): Promise<LabNuhaArchiveBundle> {
  const stamped: LabNuhaArchiveBundle = { ...next, updatedAt: new Date().toISOString() };
  saveFallbackNuha(stamped);
  if (!supabase || fallbackNuhaActive) return stamped;
  const { error } = await supabase
    .from('lab_nuha_store')
    .upsert({ id: STATE_ROW_ID, payload: stamped, updated_at: stamped.updatedAt }, { onConflict: 'id' });
  if (error) {
    if (isMissingRelation(error)) {
      fallbackNuhaActive = true;
      return stamped;
    }
    throw new Error(error.message || 'Gagal menyimpan arsip NUHA ke Supabase.');
  }
  return stamped;
}

export async function fetchPublicLabTvSupabase(): Promise<LabPublicTvPayload> {
  const state = loadFallbackLab();
  return computeLabPublicTvPayload(state, getLabWibToday());
}

export async function handleLabSupabaseRequest<T>(
  rawPath: string,
  _params: URLSearchParams,
  method: string,
  body: Record<string, unknown>,
  profile: UserProfile | null
): Promise<T | null> {
  if (!rawPath.startsWith('/api/lab')) return null;

  if (!canAccessLabModule(profile)) {
    throw new Error('Akses modul Laboratorium ditolak. Hanya Admin, Manajemen, Ka. Instalasi, dan unit LAB (MOD dikecualikan).');
  }

  // Bootstrap
  if (rawPath === '/api/lab/bootstrap' && method === 'GET') {
    const [lab, nuha] = await Promise.all([readLabState(), readNuhaState()]);
    return {
      ...lab,
      nuha,
      storageMode: fallbackLabActive || fallbackNuhaActive ? 'local-fallback' : 'supabase',
    } as T;
  }

  // Create transaction
  if (rawPath === '/api/lab/transactions' && method === 'POST') {
    if (!canWriteLabOperations(profile)) throw new Error('Anda hanya memiliki akses lihat pada modul Laboratorium.');
    const state = await readLabState();
    const targets = extractLabTargets(state.referensi);
    const incoming = body as unknown as LabTransaction;
    const now = new Date();
    const id = incoming.idTransaksi?.trim() || `LAB-${now.getFullYear()}-${String(Date.now()).slice(-6)}`;
    const enriched = enrichLabTransaction(
      {
        ...incoming,
        idTransaksi: id,
        timestampInput: now.toISOString(),
        analisInput: incoming.analisInput || profile?.namaLengkap || 'Petugas LAB',
      },
      state.masterTests,
      targets
    );
    const nextTx = [enriched, ...state.transactions];
    await writeLabState({ ...state, transactions: nextTx });
    return { transaction: enriched } as T;
  }

  // Update transaction
  const txMatch = rawPath.match(/^\/api\/lab\/transactions\/([^/]+)$/);
  if (txMatch && method === 'PUT') {
    if (!canWriteLabOperations(profile)) throw new Error('Anda hanya memiliki akses lihat pada modul Laboratorium.');
    const id = decodeURIComponent(txMatch[1]);
    const state = await readLabState();
    const idx = state.transactions.findIndex((t) => t.idTransaksi === id);
    if (idx === -1) throw new Error('Data transaksi Lab tidak ditemukan.');
    const targets = extractLabTargets(state.referensi);
    const updated = enrichLabTransaction(
      { ...state.transactions[idx], ...(body as Partial<LabTransaction>), idTransaksi: id },
      state.masterTests,
      targets
    );
    const nextTx = [...state.transactions];
    nextTx[idx] = updated;
    await writeLabState({ ...state, transactions: nextTx });
    return { transaction: updated } as T;
  }

  // Delete transaction
  if (txMatch && method === 'DELETE') {
    if (!canDeleteLabOperation(profile)) throw new Error('Hanya Admin, Ka. Instalasi, atau Ka. Unit LAB yang dapat menghapus transaksi.');
    const id = decodeURIComponent(txMatch[1]);
    const state = await readLabState();
    await writeLabState({
      ...state,
      transactions: state.transactions.filter((t) => t.idTransaksi !== id),
    });
    return { ok: true } as T;
  }

  // Critical TBAK log
  if (rawPath === '/api/lab/kritis' && method === 'POST') {
    if (!canWriteLabOperations(profile)) throw new Error('Akses tambah log nilai kritis ditolak.');
    const state = await readLabState();
    const targets = extractLabTargets(state.referensi);
    const incoming = body as unknown as LabCriticalTbakLog;
    const tgl = incoming.tanggal || getLabWibToday();
    const [yStr, mStr] = tgl.split('-');
    const tahun = Number(yStr) || new Date().getFullYear();
    const bulan = Math.min(12, Math.max(1, Number(mStr) || 1));
    const durasi =
      hitungDurasiMenitLintasMalam(incoming.jamHasilValidasi, incoming.jamLaporUnitDpjp) ??
      Number(incoming.durasiLaporMenit || 0);
    const entry: LabCriticalTbakLog = {
      ...incoming,
      idKritis: incoming.idKritis || `TBAK-${Date.now()}`,
      tanggal: tgl,
      tahun,
      periodeBulan: bulan,
      periodeTriwulan: getLabQuarter(bulan),
      durasiLaporMenit: durasi,
      statusKepatuhan30Mnt:
        durasi <= targets.nilaiKritisMenit && Boolean(incoming.metodeTbakLengkap) ? 'Patuh' : 'Tidak Patuh',
      petugasPelapor: incoming.petugasPelapor || profile?.namaLengkap || 'Petugas LAB',
    };
    const nextKritis = [entry, ...state.kritisLogs];
    // Mark source transaction as having critical value if linked
    const nextTx = state.transactions.map((t) =>
      t.idTransaksi === entry.idTransaksi ? { ...t, adaNilaiKritis: true } : t
    );
    await writeLabState({ ...state, kritisLogs: nextKritis, transactions: nextTx });
    return { log: entry, kritisLogs: nextKritis } as T;
  }

  const kritisDelMatch = rawPath.match(/^\/api\/lab\/kritis\/([^/]+)$/);
  if (kritisDelMatch && method === 'DELETE') {
    if (!canDeleteLabOperation(profile)) throw new Error('Akses hapus log kritis ditolak.');
    const id = decodeURIComponent(kritisDelMatch[1]);
    const state = await readLabState();
    const nextKritis = state.kritisLogs.filter((k) => k.idKritis !== id);
    await writeLabState({ ...state, kritisLogs: nextKritis });
    return { kritisLogs: nextKritis } as T;
  }

  // PMI/QC & Suhu 2-8°C
  if (rawPath === '/api/lab/pmi-qc' && method === 'POST') {
    if (!canWriteLabOperations(profile)) throw new Error('Akses input PMI/QC ditolak.');
    const state = await readLabState();
    const targets = extractLabTargets(state.referensi);
    const incoming = body as unknown as LabPmiQcLog;
    const tgl = incoming.tanggal || getLabWibToday();
    const [yStr, mStr] = tgl.split('-');
    const tahun = Number(yStr) || new Date().getFullYear();
    const bulan = Math.min(12, Math.max(1, Number(mStr) || 1));
    const suhuKulkas = Number(incoming.suhuKulkasReagenC) || 0;
    const suhuOk = suhuKulkas >= targets.suhuKulkasMin && suhuKulkas <= targets.suhuKulkasMax;
    const allQcOk =
      incoming.qcHematologi === 'In-Control (OK)' &&
      incoming.qcKimiaKlinik === 'In-Control (OK)' &&
      incoming.qcUrinalisa === 'In-Control (OK)' &&
      incoming.qcImunoserologi === 'In-Control (OK)';
    const entry: LabPmiQcLog = {
      ...incoming,
      idLog: incoming.idLog || `PMI-${Date.now()}`,
      tanggal: tgl,
      tahun,
      periodeBulan: bulan,
      periodeTriwulan: getLabQuarter(bulan),
      suhuKulkasReagenC: suhuKulkas,
      statusSuhuReagen: suhuOk ? 'Sesuai Standar (2-8°C)' : 'Di Luar Standar',
      statusPmiHarian: allQcOk && suhuOk ? 'Patuh' : 'Perlu Evaluasi',
      petugasInput: incoming.petugasInput || profile?.namaLengkap || 'Petugas LAB',
    };
    const next = [entry, ...state.pmiQcLogs];
    await writeLabState({ ...state, pmiQcLogs: next });
    return { log: entry, pmiQcLogs: next } as T;
  }

  // Konfirmasi Tutup Shift Lab (upsert by tanggal + sif)
  if (rawPath === '/api/lab/sensus-shift' && method === 'POST') {
    if (!canWriteLabOperations(profile)) throw new Error('Akses konfirmasi tutup shift ditolak.');
    const state = await readLabState();
    const incoming = body as unknown as Partial<LabSensusShiftLog>;
    const tgl = String(incoming.tanggal || getLabWibToday()).slice(0, 10);
    const [yStr, mStr] = tgl.split('-');
    const tahun = Number(yStr) || new Date().getFullYear();
    const bulan = Math.min(12, Math.max(1, Number(mStr) || 1));
    const sif = (incoming.sif || 'SIF 1 Pagi') as LabShift;
    const totalPasien = Number(incoming.totalPasienShift) || 0;
    const entry: LabSensusShiftLog = {
      idSensus: `SNS-${tgl.replace(/-/g, '')}-${sif.replace(/\s+/g, '')}`,
      tanggal: tgl,
      periodeBulan: bulan,
      periodeTriwulan: getLabQuarter(bulan),
      tahun,
      sif,
      petugasPj: String(incoming.petugasPj || profile?.namaLengkap || 'Petugas LAB').trim(),
      totalPasienShift: totalPasien,
      totalCito: Number(incoming.totalCito) || 0,
      totalTestItem: Number(incoming.totalTestItem) || 0,
      jmlNilaiKritis: Number(incoming.jmlNilaiKritis) || 0,
      jmlSampelReject: Number(incoming.jmlSampelReject) || 0,
      jmlRujukanLuar: Number(incoming.jmlRujukanLuar) || 0,
      statusKonfirmasi:
        incoming.statusKonfirmasi === 'Nihil Pemeriksaan' || incoming.statusKonfirmasi === 'Ada Pemeriksaan'
          ? incoming.statusKonfirmasi
          : totalPasien > 0
            ? 'Ada Pemeriksaan'
            : 'Nihil Pemeriksaan',
      catatanOperanAlatReagen: String(incoming.catatanOperanAlatReagen || '').trim(),
      timestampKonfirmasi: new Date().toISOString(),
    };
    const curr = Array.isArray(state.sensusShift) ? [...state.sensusShift] : [];
    const idx = curr.findIndex((s) => s.tanggal === tgl && s.sif === sif);
    let updated = false;
    if (idx >= 0) {
      curr[idx] = entry;
      updated = true;
    } else {
      curr.unshift(entry);
    }
    await writeLabState({ ...state, sensusShift: curr });
    return { log: entry, updated, sensusShift: curr } as T;
  }

  // SDM & Kendala / RTL
  if (rawPath === '/api/lab/sdm-kendala' && method === 'POST') {
    if (!canWriteLabOperations(profile)) throw new Error('Akses tambah log SDM/Kendala ditolak.');
    const state = await readLabState();
    const incoming = body as unknown as LabSdmKendalaLog;
    const entry: LabSdmKendalaLog = {
      ...incoming,
      idRecord: incoming.idRecord || `SDM-KDL-${Date.now()}`,
      pembuat: incoming.pembuat || profile?.namaLengkap || 'Petugas LAB',
      timestamp: new Date().toISOString(),
    };
    const idx = state.sdmKendala.findIndex((r) => r.idRecord === entry.idRecord);
    const next = [...state.sdmKendala];
    if (idx >= 0) next[idx] = entry;
    else next.unshift(entry);
    await writeLabState({ ...state, sdmKendala: next });
    return { sdmKendala: next } as T;
  }

  const sdmDelMatch = rawPath.match(/^\/api\/lab\/sdm-kendala\/([^/]+)$/);
  if (sdmDelMatch && method === 'DELETE') {
    if (!canWriteLabOperations(profile)) throw new Error('Akses hapus log ditolak.');
    const id = decodeURIComponent(sdmDelMatch[1]);
    const state = await readLabState();
    const next = state.sdmKendala.filter((r) => r.idRecord !== id);
    await writeLabState({ ...state, sdmKendala: next });
    return { sdmKendala: next } as T;
  }

  // Master Tests CRUD
  if (rawPath === '/api/lab/master/tests' && method === 'POST') {
    if (!canManageLabMaster(profile)) throw new Error('Hanya Admin, Ka. Instalasi, atau Ka. Unit LAB yang dapat mengubah katalog pemeriksaan.');
    const state = await readLabState();
    const item = body as unknown as LabTestMaster;
    if (!item.kodeTest?.trim() || !item.namaPemeriksaan?.trim()) {
      throw new Error('Kode dan nama pemeriksaan wajib diisi.');
    }
    const idx = state.masterTests.findIndex((t) => t.kodeTest === item.kodeTest);
    const next = [...state.masterTests];
    if (idx >= 0) next[idx] = item;
    else next.unshift(item);
    await writeLabState({ ...state, masterTests: next });
    return { masterTests: next } as T;
  }

  const testDelMatch = rawPath.match(/^\/api\/lab\/master\/tests\/([^/]+)$/);
  if (testDelMatch && method === 'DELETE') {
    if (!canManageLabMaster(profile)) throw new Error('Akses hapus pemeriksaan ditolak.');
    const kode = decodeURIComponent(testDelMatch[1]);
    const state = await readLabState();
    const next = state.masterTests.filter((t) => t.kodeTest !== kode);
    await writeLabState({ ...state, masterTests: next });
    return { masterTests: next } as T;
  }

  // Master Referensi CRUD
  if (rawPath === '/api/lab/master/referensi' && method === 'POST') {
    if (!canManageLabMaster(profile)) throw new Error('Hanya Admin, Ka. Instalasi, atau Ka. Unit LAB yang dapat mengubah referensi Lab.');
    const state = await readLabState();
    const incoming = body as unknown as LabRefItem;
    if (!incoming.nilai?.trim()) throw new Error('Nilai referensi wajib diisi.');
    const entry: LabRefItem = {
      ...incoming,
      id: incoming.id || `ref-lab-${Date.now()}`,
      kode: incoming.kode || `REF-${String(Date.now()).slice(-4)}`,
    };
    const idx = state.referensi.findIndex((r) => r.id === entry.id);
    const next = [...state.referensi];
    if (idx >= 0) next[idx] = entry;
    else next.push(entry);
    await writeLabState({ ...state, referensi: next });
    return { referensi: next } as T;
  }

  const refDelMatch = rawPath.match(/^\/api\/lab\/master\/referensi\/([^/]+)$/);
  if (refDelMatch && method === 'DELETE') {
    if (!canManageLabMaster(profile)) throw new Error('Akses hapus referensi ditolak.');
    const id = decodeURIComponent(refDelMatch[1]);
    const state = await readLabState();
    const next = state.referensi.filter((r) => r.id !== id);
    await writeLabState({ ...state, referensi: next });
    return { referensi: next } as T;
  }

  // Sync Master Perda Kab. Karawang No. 6/2025 (253 items)
  if (rawPath === '/api/lab/master/sync-perda' && method === 'POST') {
    if (!canManageLabMaster(profile)) throw new Error('Hanya Admin, Ka. Instalasi, atau Ka. Unit LAB yang dapat menyinkronkan Master Perda 6/2025.');
    const state = await readLabState();
    const nextTests = structuredClone(LAB_MASTER_PERDA_253);
    await writeLabState({ ...state, masterTests: nextTests, masterVersion: LAB_MASTER_PERDA_VERSION });
    return { masterTests: nextTests, masterVersion: LAB_MASTER_PERDA_VERSION, count: nextTests.length } as T;
  }

  // Rujukan Lab Keluar (Format 16 Kolom RSUD)
  if (rawPath === '/api/lab/rujukan-keluar' && method === 'POST') {
    if (!canWriteLabOperations(profile)) throw new Error('Anda hanya memiliki akses lihat pada modul Laboratorium.');
    const state = await readLabState();
    const list = Array.isArray(state.rujukanKeluar) ? [...state.rujukanKeluar] : [];
    const p = body as Partial<LabRujukanKeluar>;
    const namaPasien = String(p.namaPasien || '').trim();
    const noRm = String(p.noRm || '').trim();
    const namaPemeriksaan = String(p.namaPemeriksaan || '').trim();
    const tempatRujukan = String(p.tempatRujukan || '').trim();
    if (!namaPasien || !noRm || !namaPemeriksaan || !tempatRujukan) {
      throw new Error('Nama Pasien, No. RM, Nama Pemeriksaan, dan Tempat Rujukan wajib diisi.');
    }
    const tgl = String(p.tanggal || '').match(/^\d{4}-\d{2}-\d{2}$/) ? String(p.tanggal) : getLabWibToday();
    const [yStr, mStr] = tgl.split('-');
    const tahun = Number(yStr) || new Date().getFullYear();
    const periodeBulan = Math.min(12, Math.max(1, Number(mStr) || 1));
    const tglLahir = String(p.tglLahir || '').match(/^\d{4}-\d{2}-\d{2}$/) ? String(p.tglLahir) : '';
    const ageInfo = tglLahir ? hitungUsiaDanKategori(tglLahir, tgl) : null;
    const jamPengambilan = normalizeTime24(String(p.jamPengambilan || '')) || '08:00:00';
    const jamSelesai = normalizeTime24(String(p.jamSelesai || ''));
    const durasiMenit = jamSelesai ? hitungDurasiMenitLintasMalam(jamPengambilan, jamSelesai) : null;
    const durasiText = durasiMenit !== null ? formatDurasiText(durasiMenit) : 'Menunggu Hasil';
    let hasil = String(p.hasil || '').trim();
    const statusHasil: 'Menunggu Hasil' | 'Selesai' =
      p.statusHasil === 'Selesai' || p.statusHasil === 'Menunggu Hasil'
        ? p.statusHasil
        : jamSelesai || (hasil && !hasil.toLowerCase().includes('menunggu'))
          ? 'Selesai'
          : 'Menunggu Hasil';
    if (!hasil && statusHasil === 'Menunggu Hasil') hasil = 'Menunggu hasil dari lab rujukan';

    const idx = p.idRujukan ? list.findIndex((r) => r.idRujukan === p.idRujukan) : -1;
    const entry: LabRujukanKeluar = {
      idRujukan:
        idx >= 0
          ? list[idx].idRujukan
          : String(p.idRujukan || '').trim() || `RUJ-${Date.now()}-${Math.floor(Math.random() * 90 + 10)}`,
      timestampInput: idx >= 0 ? list[idx].timestampInput : new Date().toISOString(),
      tanggal: tgl,
      periodeBulan,
      tahun,
      namaPasien,
      noRm,
      tglLahir,
      usia: ageInfo ? ageInfo.usiaThn : '',
      kategoriUsia: ageInfo ? ageInfo.kategoriUsia : '',
      namaPemeriksaan,
      jamPengambilan,
      jamSelesai,
      durasiMenit,
      durasiText,
      dokterPengirim: String(p.dokterPengirim || '').trim(),
      asalRuangan: String(p.asalRuangan || '').trim(),
      validator: String(p.validator || '').trim(),
      tempatRujukan,
      hasil,
      statusHasil,
      petugasInput: idx >= 0 ? list[idx].petugasInput : profile?.namaLengkap || 'Petugas LAB',
    };
    if (idx >= 0) list[idx] = entry;
    else list.unshift(entry);
    await writeLabState({ ...state, rujukanKeluar: list });
    return { item: entry, rujukanKeluar: list } as T;
  }

  const rujDelMatch = rawPath.match(/^\/api\/lab\/rujukan-keluar\/([^/]+)$/);
  if (rujDelMatch && method === 'DELETE') {
    if (!canDeleteLabOperation(profile)) throw new Error('Akses hapus rujukan keluar ditolak.');
    const id = decodeURIComponent(rujDelMatch[1]);
    const state = await readLabState();
    const next = (state.rujukanKeluar || []).filter((r) => r.idRujukan !== id);
    await writeLabState({ ...state, rujukanKeluar: next });
    return { rujukanKeluar: next } as T;
  }

  // Audit SKP Per Petugas Lab (Form PMKP RSUD)
  if (rawPath === '/api/lab/audit-skp' && method === 'POST') {
    if (!canWriteLabOperations(profile)) throw new Error('Anda hanya memiliki akses lihat pada modul Laboratorium.');
    const state = await readLabState();
    const list = Array.isArray(state.auditSkp) ? [...state.auditSkp] : [];
    const p = body as Partial<LabAuditSkpPetugas>;
    const validJenis: LabAuditSkpJenis[] = ['SKP 1', 'SKP 3', 'SKP 5', 'SKP 6'];
    const jenisRaw = String(p.jenisSkp || 'SKP 1').trim().toUpperCase() as LabAuditSkpJenis;
    if (!validJenis.includes(jenisRaw)) {
      throw new Error('Jenis SKP tidak valid (SKP 1, SKP 3, SKP 5, atau SKP 6).');
    }
    const namaPetugas = String(p.namaPetugas || '').trim();
    const momenObservasi = String(p.momenObservasi || '').trim();
    if (!namaPetugas || !momenObservasi) {
      throw new Error('Nama Petugas yang diaudit dan Momen Observasi wajib diisi.');
    }
    const tanggalObservasi = String(p.tanggalObservasi || '').match(/^\d{4}-\d{2}-\d{2}$/) ? String(p.tanggalObservasi) : getLabWibToday();
    const [yStr, mStr] = tanggalObservasi.split('-');
    const tahun = Number(yStr) || new Date().getFullYear();
    const periodeBulan = Math.min(12, Math.max(1, Number(mStr) || 1));
    const jamObservasi = normalizeTime24(String(p.jamObservasi || '')) || '08:00:00';

    let tanyaNama: 'Ya' | 'Tidak' | '' = '';
    let tanyaTglLahir: 'Ya' | 'Tidak' | '' = '';
    let caraVerbal: 'Ya' | 'Tidak' | '' = '';
    let caraVisual: 'Ya' | 'Tidak' | '' = '';
    let metodeTindakan = String(p.metodeTindakan || '').trim();
    let statusKepatuhan: 'Patuh' | 'Tidak Patuh' = p.statusKepatuhan === 'Tidak Patuh' ? 'Tidak Patuh' : 'Patuh';

    if (jenisRaw === 'SKP 1') {
      tanyaNama = p.tanyaNama === 'Tidak' ? 'Tidak' : 'Ya';
      tanyaTglLahir = p.tanyaTglLahir === 'Tidak' ? 'Tidak' : 'Ya';
      caraVerbal = p.caraVerbal === 'Tidak' ? 'Tidak' : 'Ya';
      caraVisual = p.caraVisual === 'Tidak' ? 'Tidak' : 'Ya';
      if (caraVerbal === 'Ya' && caraVisual === 'Ya') metodeTindakan = 'Verbal & Visual';
      else if (caraVerbal === 'Ya') metodeTindakan = 'Verbal';
      else if (caraVisual === 'Ya') metodeTindakan = 'Visual';
      else metodeTindakan = 'Tidak Dilakukan';
      statusKepatuhan =
        tanyaNama === 'Ya' && tanyaTglLahir === 'Ya' && caraVerbal === 'Ya' && caraVisual === 'Ya'
          ? 'Patuh'
          : 'Tidak Patuh';
    }

    const entry: LabAuditSkpPetugas = {
      idAudit: `SKP-${Date.now()}-${Math.floor(Math.random() * 90 + 10)}`,
      timestampInput: new Date().toISOString(),
      tanggalObservasi,
      jamObservasi,
      periodeBulan,
      tahun,
      jenisSkp: jenisRaw,
      namaPetugas,
      profesiPetugas: String(p.profesiPetugas || 'Analis Lab (ATLM)').trim(),
      unitRuangan: String(p.unitRuangan || 'Laboratorium').trim(),
      noRmPasien: String(p.noRmPasien || '').trim(),
      namaPasien: String(p.namaPasien || '').trim(),
      momenObservasi,
      tanyaNama,
      tanyaTglLahir,
      caraVerbal,
      caraVisual,
      metodeTindakan,
      statusKepatuhan,
      keteranganTambahan: String(p.keteranganTambahan || '').trim(),
      auditor: profile?.namaLengkap || 'Petugas LAB',
    };
    list.unshift(entry);
    await writeLabState({ ...state, auditSkp: list });
    return { item: entry, auditSkp: list } as T;
  }

  const skpDelMatch = rawPath.match(/^\/api\/lab\/audit-skp\/([^/]+)$/);
  if (skpDelMatch && method === 'DELETE') {
    if (!canDeleteLabOperation(profile)) throw new Error('Akses hapus audit SKP ditolak.');
    const id = decodeURIComponent(skpDelMatch[1]);
    const state = await readLabState();
    const next = (state.auditSkp || []).filter((a) => a.idAudit !== id);
    await writeLabState({ ...state, auditSkp: next });
    return { auditSkp: next } as T;
  }

  // Signatories & PDSA
  if (rawPath === '/api/lab/signatories' && method === 'PUT') {
    const state = await readLabState();
    const nextSig: LabSignatories = {
      ...state.signatories,
      ...(body as Partial<LabSignatories>),
    };
    await writeLabState({ ...state, signatories: nextSig });
    return { signatories: nextSig } as T;
  }

  // Report Log
  if (rawPath === '/api/lab/reports/log' && method === 'POST') {
    const state = await readLabState();
    const entry: LabReportLog = {
      id: `RPT-LAB-${Date.now()}`,
      timestamp: new Date().toISOString(),
      jenis: (body.jenis as LabReportLog['jenis']) || 'PDF_A4',
      periodeLabel: String(body.periodeLabel || '-'),
      pembuat: profile?.namaLengkap || String(body.pembuat || 'Petugas LAB'),
      catatan: String(body.catatan || ''),
    };
    const nextLogs = [entry, ...state.reportLogs].slice(0, 60);
    await writeLabState({ ...state, reportLogs: nextLogs });
    return { reportLogs: nextLogs } as T;
  }

  // ===================== SEPARATE NUHA IMPORT ARCHIVE =====================
  if (rawPath === '/api/lab/nuha/import' && method === 'POST') {
    if (!canWriteLabOperations(profile)) throw new Error('Anda tidak memiliki izin mengimpor arsip NUHA.');
    const nuha = await readNuhaState();
    const tipeImport = (body.tipeImport as NuhaImportBatch['tipeImport']) || 'FILE1_MASTER';
    const fileName = String(body.fileName || 'upload.xlsx');
    const periodeLabel = String(body.periodeLabel || getLabWibToday().slice(0, 7));
    const modeDuplikat = String(body.modeDuplikat || 'SKIP');
    const batchId =
      String(body.batchId || '') ||
      `${tipeImport === 'FILE1_MASTER' ? 'IMP-F1' : 'IMP-F3'}-${Date.now()}`;

    let inserted = 0;
    let skipped = 0;
    let nextMaster = nuha.masterRows;
    let nextRikjang = nuha.rikjangRows;

    if (tipeImport === 'FILE1_MASTER') {
      const rows = (body.rows as NuhaMasterRow[]) || [];
      const existingKeys = new Set(nuha.masterRows.map((r) => r.rowKey));
      const fresh: NuhaMasterRow[] = [];
      for (const r of rows) {
        if (modeDuplikat === 'SKIP' && existingKeys.has(r.rowKey)) {
          skipped += 1;
          continue;
        }
        existingKeys.add(r.rowKey);
        fresh.push({ ...r, batchId });
        inserted += 1;
      }
      nextMaster = [...fresh, ...nuha.masterRows];
    } else {
      const rows = (body.rows as NuhaRikjangRow[]) || [];
      const existingKeys = new Set(nuha.rikjangRows.map((r) => r.rowKey));
      const fresh: NuhaRikjangRow[] = [];
      for (const r of rows) {
        if (modeDuplikat === 'SKIP' && existingKeys.has(r.rowKey)) {
          skipped += 1;
          continue;
        }
        existingKeys.add(r.rowKey);
        fresh.push({ ...r, batchId });
        inserted += 1;
      }
      nextRikjang = [...fresh, ...nuha.rikjangRows];
    }

    const totalRows = inserted + skipped;
    const batch: NuhaImportBatch = {
      batchId,
      timestamp: new Date().toISOString(),
      tipeImport,
      fileName,
      periodeLabel,
      uploader: profile?.namaLengkap || 'Petugas LAB',
      totalRows,
      insertedRows: inserted,
      skippedRows: skipped,
      status: 'SELESAI',
    };
    const nextNuha: LabNuhaArchiveBundle = {
      masterRows: nextMaster,
      rikjangRows: nextRikjang,
      batches: [batch, ...nuha.batches],
      updatedAt: new Date().toISOString(),
    };
    await writeNuhaState(nextNuha);
    return { batch, nuha: nextNuha } as T;
  }

  const rollbackMatch = rawPath.match(/^\/api\/lab\/nuha\/batches\/([^/]+)\/rollback$/);
  if (rollbackMatch && method === 'POST') {
    if (!canWriteLabOperations(profile)) throw new Error('Anda tidak memiliki izin rollback batch NUHA.');
    const batchId = decodeURIComponent(rollbackMatch[1]);
    const nuha = await readNuhaState();
    const target = nuha.batches.find((b) => b.batchId === batchId);
    if (!target) throw new Error('Batch import NUHA tidak ditemukan.');
    const nextNuha: LabNuhaArchiveBundle = {
      masterRows: nuha.masterRows.filter((r) => r.batchId !== batchId),
      rikjangRows: nuha.rikjangRows.filter((r) => r.batchId !== batchId),
      batches: nuha.batches.map((b) => (b.batchId === batchId ? { ...b, status: 'ROLLED_BACK' } : b)),
      updatedAt: new Date().toISOString(),
    };
    await writeNuhaState(nextNuha);
    return { ok: true, nuha: nextNuha } as T;
  }

  return null;
}
