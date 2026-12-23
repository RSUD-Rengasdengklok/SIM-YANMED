import { supabase } from './supabase';
import type { UserProfile } from '../shared/types';
import {
  canAccessIbsModule,
  canDeleteIbsOperation,
  canManageIbsMaster,
  canWriteIbsOperations,
  computeIbsPublicTvPayload,
  enrichIbsOperation,
  extractIbsTargets,
  getIbsWibToday,
  type IbsKamarOk,
  type IbsKendalaRtl,
  type IbsLingkunganSkpLog,
  type IbsOperation,
  type IbsPublicTvPayload,
  type IbsRefItem,
  type IbsReportLog,
  type IbsRoomStatus,
  type IbsSdmRecord,
  type IbsShiftSensus,
  type IbsSignatories,
  type IbsStateBundle,
  type IbsTindakanMaster,
} from '../shared/ibs';
import { createInitialIbsSeed } from '../shared/ibsSeed';

const LOCAL_FALLBACK_KEY = 'sim_yanmed_ibs_local_fallback_v1';
const STATE_ROW_ID = 'default';

let fallbackActive = false;
let cachedState: IbsStateBundle | null = null;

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

function loadFallbackState(): IbsStateBundle {
  if (cachedState) return cachedState;
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(LOCAL_FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as IbsStateBundle;
        if (parsed && Array.isArray(parsed.operations) && Array.isArray(parsed.kamarOk)) {
          cachedState = parsed;
          return cachedState;
        }
      }
    } catch {
      // ignore corrupted cache
    }
  }
  cachedState = createInitialIbsSeed();
  saveFallbackState(cachedState);
  return cachedState;
}

function saveFallbackState(next: IbsStateBundle): void {
  cachedState = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
}

export function getCachedIbsStateForPmkp(): IbsStateBundle | null {
  if (cachedState) return cachedState;
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(LOCAL_FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as IbsStateBundle;
        if (parsed && Array.isArray(parsed.operations)) {
          cachedState = parsed;
          return cachedState;
        }
      }
    } catch {
      return null;
    }
  }
  return null;
}

async function readIbsState(): Promise<IbsStateBundle> {
  if (!supabase || fallbackActive) return loadFallbackState();
  const { data, error } = await supabase
    .from('ibs_state_store')
    .select('payload')
    .eq('id', STATE_ROW_ID)
    .maybeSingle();

  if (error) {
    if (isMissingRelation(error)) {
      fallbackActive = true;
      return loadFallbackState();
    }
    throw new Error(error.message || 'Gagal memuat data IBS dari Supabase.');
  }

  if (data?.payload && typeof data.payload === 'object') {
    const payload = data.payload as IbsStateBundle;
    if (Array.isArray(payload.operations) && Array.isArray(payload.kamarOk)) {
      cachedState = payload;
      saveFallbackState(payload);
      return payload;
    }
  }

  const seed = loadFallbackState();
  const { error: upErr } = await supabase
    .from('ibs_state_store')
    .upsert({ id: STATE_ROW_ID, payload: seed, updated_at: new Date().toISOString() }, { onConflict: 'id' });
  if (upErr && isMissingRelation(upErr)) {
    fallbackActive = true;
  }
  return seed;
}

async function writeIbsState(next: IbsStateBundle): Promise<IbsStateBundle> {
  const stamped: IbsStateBundle = { ...next, updatedAt: new Date().toISOString() };
  saveFallbackState(stamped);
  if (!supabase || fallbackActive) return stamped;

  const { error } = await supabase
    .from('ibs_state_store')
    .upsert({ id: STATE_ROW_ID, payload: stamped, updated_at: stamped.updatedAt }, { onConflict: 'id' });
  if (error) {
    if (isMissingRelation(error)) {
      fallbackActive = true;
      return stamped;
    }
    throw new Error(error.message || 'Gagal menyimpan data IBS ke Supabase.');
  }
  return stamped;
}

function syncRoomStatusesFromOps(state: IbsStateBundle): IbsKamarOk[] {
  const today = getIbsWibToday();
  return state.kamarOk.map((room) => {
    const activeOp = state.operations.find(
      (o) =>
        o.tglOperasi === today &&
        o.kamarOk === room.kodeOk &&
        o.statusPelaksanaan === 'Berlangsung'
    );
    if (activeOp) {
      return {
        ...room,
        statusSaatIni: 'SEDANG_OPERASI' as IbsRoomStatus,
        idOperasiAktif: activeOp.idOperasi,
      };
    }
    if (room.statusSaatIni === 'SEDANG_OPERASI') {
      return {
        ...room,
        statusSaatIni: 'READY' as IbsRoomStatus,
        idOperasiAktif: '',
      };
    }
    return room;
  });
}

export async function fetchPublicIbsTvSupabase(): Promise<IbsPublicTvPayload> {
  const state = loadFallbackState();
  return computeIbsPublicTvPayload(state, getIbsWibToday());
}

export async function handleIbsSupabaseRequest<T>(
  rawPath: string,
  _params: URLSearchParams,
  method: string,
  body: Record<string, unknown>,
  profile: UserProfile | null
): Promise<T | null> {
  if (!rawPath.startsWith('/api/ibs')) return null;

  if (!canAccessIbsModule(profile)) {
    throw new Error('Akses modul IBS ditolak. Hanya Admin, Manajemen, Ka. Instalasi, dan unit IBS (MOD dikecualikan).');
  }

  // Bootstrap
  if (rawPath === '/api/ibs/bootstrap' && method === 'GET') {
    const state = await readIbsState();
    return {
      ...state,
      storageMode: fallbackActive ? 'local-fallback' : 'supabase',
    } as T;
  }

  // Create Operation
  if (rawPath === '/api/ibs/operations' && method === 'POST') {
    if (!canWriteIbsOperations(profile)) throw new Error('Anda hanya memiliki akses lihat (read-only) pada modul IBS.');
    const state = await readIbsState();
    const targets = extractIbsTargets(state.referensi);
    const incoming = body as unknown as IbsOperation;
    const now = new Date();
    const id = incoming.idOperasi?.trim() || `IBS-${now.getFullYear()}-${String(Date.now()).slice(-6)}`;
    const op = enrichIbsOperation(
      {
        ...incoming,
        idOperasi: id,
        timestampInput: now.toISOString(),
        petugasInput: profile?.namaLengkap || incoming.petugasInput || 'Petugas IBS',
      },
      targets
    );
    const nextOps = [op, ...state.operations];
    const nextState = await writeIbsState({
      ...state,
      operations: nextOps,
      kamarOk: syncRoomStatusesFromOps({ ...state, operations: nextOps }),
    });
    return { operation: op, kamarOk: nextState.kamarOk } as T;
  }

  // Update Operation
  const opMatch = rawPath.match(/^\/api\/ibs\/operations\/([^/]+)$/);
  if (opMatch && method === 'PUT') {
    if (!canWriteIbsOperations(profile)) throw new Error('Anda hanya memiliki akses lihat (read-only) pada modul IBS.');
    const id = decodeURIComponent(opMatch[1]);
    const state = await readIbsState();
    const idx = state.operations.findIndex((o) => o.idOperasi === id);
    if (idx === -1) throw new Error('Data operasi IBS tidak ditemukan.');
    const targets = extractIbsTargets(state.referensi);
    const merged = enrichIbsOperation(
      {
        ...state.operations[idx],
        ...(body as Partial<IbsOperation>),
        idOperasi: id,
      },
      targets
    );
    const nextOps = [...state.operations];
    nextOps[idx] = merged;
    const nextState = await writeIbsState({
      ...state,
      operations: nextOps,
      kamarOk: syncRoomStatusesFromOps({ ...state, operations: nextOps }),
    });
    return { operation: merged, kamarOk: nextState.kamarOk } as T;
  }

  // Delete Operation
  if (opMatch && method === 'DELETE') {
    if (!canDeleteIbsOperation(profile)) throw new Error('Hanya Admin, Ka. Instalasi, atau Kepala Unit IBS yang dapat menghapus data operasi.');
    const id = decodeURIComponent(opMatch[1]);
    const state = await readIbsState();
    const nextOps = state.operations.filter((o) => o.idOperasi !== id);
    const nextState = await writeIbsState({
      ...state,
      operations: nextOps,
      kamarOk: syncRoomStatusesFromOps({ ...state, operations: nextOps }),
    });
    return { ok: true, kamarOk: nextState.kamarOk } as T;
  }

  // Quick Phase / SSC / Aldrette update
  const phaseMatch = rawPath.match(/^\/api\/ibs\/operations\/([^/]+)\/phase$/);
  if (phaseMatch && method === 'POST') {
    if (!canWriteIbsOperations(profile)) throw new Error('Anda tidak memiliki hak ubah fase operasi IBS.');
    const id = decodeURIComponent(phaseMatch[1]);
    const state = await readIbsState();
    const idx = state.operations.findIndex((o) => o.idOperasi === id);
    if (idx === -1) throw new Error('Data operasi IBS tidak ditemukan.');
    const targets = extractIbsTargets(state.referensi);
    const merged = enrichIbsOperation(
      {
        ...state.operations[idx],
        ...(body as Partial<IbsOperation>),
        idOperasi: id,
      },
      targets
    );
    const nextOps = [...state.operations];
    nextOps[idx] = merged;
    const nextState = await writeIbsState({
      ...state,
      operations: nextOps,
      kamarOk: syncRoomStatusesFromOps({ ...state, operations: nextOps }),
    });
    return { operation: merged, kamarOk: nextState.kamarOk } as T;
  }

  // Update Room status / active toggle
  const roomMatch = rawPath.match(/^\/api\/ibs\/rooms\/([^/]+)$/);
  if (roomMatch && method === 'PATCH') {
    const kodeOk = decodeURIComponent(roomMatch[1]);
    const state = await readIbsState();
    const isToggleMaster = typeof body.aktif === 'boolean' || typeof body.namaOk === 'string';
    if (isToggleMaster && !canManageIbsMaster(profile)) {
      throw new Error('Hanya Admin, Ka. Instalasi, atau Kepala Unit IBS yang dapat mengubah konfigurasi Kamar OK.');
    }
    if (!isToggleMaster && !canWriteIbsOperations(profile)) {
      throw new Error('Anda tidak memiliki izin mengubah status Kamar OK.');
    }
    const idx = state.kamarOk.findIndex((r) => r.kodeOk === kodeOk);
    if (idx === -1) throw new Error('Kamar OK tidak ditemukan.');
    const updated: IbsKamarOk = {
      ...state.kamarOk[idx],
      ...(body as Partial<IbsKamarOk>),
      kodeOk,
    };
    const nextRooms = [...state.kamarOk];
    nextRooms[idx] = updated;
    await writeIbsState({ ...state, kamarOk: nextRooms });
    return { room: updated, kamarOk: nextRooms } as T;
  }

  // Create Room
  if (rawPath === '/api/ibs/rooms' && method === 'POST') {
    if (!canManageIbsMaster(profile)) throw new Error('Hanya Admin/Ka. Instalasi/Ka. Unit IBS yang dapat menambah Kamar OK.');
    const state = await readIbsState();
    const room = body as unknown as IbsKamarOk;
    if (!room.kodeOk?.trim() || !room.namaOk?.trim()) throw new Error('Kode dan nama Kamar OK wajib diisi.');
    if (state.kamarOk.some((r) => r.kodeOk === room.kodeOk.trim())) {
      throw new Error('Kode Kamar OK sudah terdaftar.');
    }
    const nextRooms = [...state.kamarOk, { ...room, kodeOk: room.kodeOk.trim(), aktif: Boolean(room.aktif), statusSaatIni: room.statusSaatIni || 'READY', idOperasiAktif: '' }];
    await writeIbsState({ ...state, kamarOk: nextRooms });
    return { kamarOk: nextRooms } as T;
  }

  // Delete Room
  if (roomMatch && method === 'DELETE') {
    if (!canManageIbsMaster(profile)) throw new Error('Akses hapus Kamar OK ditolak.');
    const kodeOk = decodeURIComponent(roomMatch[1]);
    const state = await readIbsState();
    const nextRooms = state.kamarOk.filter((r) => r.kodeOk !== kodeOk);
    await writeIbsState({ ...state, kamarOk: nextRooms });
    return { kamarOk: nextRooms } as T;
  }

  // Upsert Shift Sensus
  if (rawPath === '/api/ibs/shifts' && method === 'POST') {
    if (!canWriteIbsOperations(profile)) throw new Error('Anda tidak memiliki izin tutup shift IBS.');
    const state = await readIbsState();
    const incoming = body as unknown as IbsShiftSensus;
    const [yStr, mStr] = (incoming.tanggal || getIbsWibToday()).split('-');
    const tahun = Number(yStr) || new Date().getFullYear();
    const periodeBulan = Math.min(12, Math.max(1, Number(mStr) || 1));
    const entry: IbsShiftSensus = {
      ...incoming,
      idSensus: incoming.idSensus || `SNS-${incoming.tanggal}-${incoming.shift.slice(0, 4)}`,
      tahun,
      periodeBulan,
      periodeTriwulan: Math.ceil(periodeBulan / 3),
      petugasPj: incoming.petugasPj || profile?.namaLengkap || 'Petugas IBS',
      timestampKonfirmasi: new Date().toISOString(),
    };
    const idx = state.shiftSensus.findIndex(
      (s) => s.tanggal === entry.tanggal && s.shift === entry.shift
    );
    const nextShifts = [...state.shiftSensus];
    if (idx >= 0) nextShifts[idx] = entry;
    else nextShifts.unshift(entry);
    await writeIbsState({ ...state, shiftSensus: nextShifts });
    return { shift: entry, shiftSensus: nextShifts } as T;
  }

  // Create Lingkungan OK & 6 SKP Log
  if (rawPath === '/api/ibs/lingkungan' && method === 'POST') {
    if (!canWriteIbsOperations(profile)) throw new Error('Anda tidak memiliki izin input log lingkungan OK.');
    const state = await readIbsState();
    const targets = extractIbsTargets(state.referensi);
    const incoming = body as unknown as IbsLingkunganSkpLog;
    const [yStr, mStr] = (incoming.tanggal || getIbsWibToday()).split('-');
    const tahun = Number(yStr) || new Date().getFullYear();
    const periodeBulan = Math.min(12, Math.max(1, Number(mStr) || 1));
    const suhuOk = Number(incoming.suhuOkC) || 0;
    const rh = Number(incoming.kelembapanPersen) || 0;
    const sesuai =
      suhuOk >= targets.suhuMin &&
      suhuOk <= targets.suhuMax &&
      rh >= targets.lembapMin &&
      rh <= targets.lembapMax;
    const entry: IbsLingkunganSkpLog = {
      ...incoming,
      idLog: incoming.idLog || `ENV-${Date.now()}`,
      tahun,
      periodeBulan,
      periodeTriwulan: Math.ceil(periodeBulan / 3),
      suhuOkC: suhuOk,
      kelembapanPersen: rh,
      statusSuhuKelembapan: sesuai ? 'Sesuai Standar' : 'Di Luar Standar',
      petugasInput: incoming.petugasInput || profile?.namaLengkap || 'Petugas IBS',
    };
    const nextLogs = [entry, ...state.lingkunganLogs];
    await writeIbsState({ ...state, lingkunganLogs: nextLogs });
    return { log: entry, lingkunganLogs: nextLogs } as T;
  }

  // Upsert SDM Bulanan
  if (rawPath === '/api/ibs/sdm' && method === 'POST') {
    if (!canWriteIbsOperations(profile)) throw new Error('Anda tidak memiliki izin mengubah data SDM IBS.');
    const state = await readIbsState();
    const incoming = body as unknown as IbsSdmRecord;
    const id = incoming.id || `SDM-${incoming.tahun}-${String(incoming.periodeBulan).padStart(2, '0')}-${Date.now()}`;
    const entry: IbsSdmRecord = { ...incoming, id };
    const idx = state.sdmRecords.findIndex(
      (r) =>
        r.id === entry.id ||
        (r.tahun === entry.tahun && r.periodeBulan === entry.periodeBulan && r.nama === entry.nama)
    );
    const next = [...state.sdmRecords];
    if (idx >= 0) next[idx] = entry;
    else next.push(entry);
    await writeIbsState({ ...state, sdmRecords: next });
    return { sdmRecords: next } as T;
  }

  // Create / Update Kendala & RTL
  if (rawPath === '/api/ibs/rtl' && method === 'POST') {
    if (!canWriteIbsOperations(profile)) throw new Error('Anda tidak memiliki izin menambah RTL IBS.');
    const state = await readIbsState();
    const incoming = body as unknown as IbsKendalaRtl;
    const entry: IbsKendalaRtl = {
      ...incoming,
      id: incoming.id || `RTL-${Date.now()}`,
      pembuat: incoming.pembuat || profile?.namaLengkap || 'Petugas IBS',
      timestamp: new Date().toISOString(),
    };
    const idx = state.kendalaRtl.findIndex((r) => r.id === entry.id);
    const next = [...state.kendalaRtl];
    if (idx >= 0) next[idx] = entry;
    else next.unshift(entry);
    await writeIbsState({ ...state, kendalaRtl: next });
    return { kendalaRtl: next } as T;
  }

  const rtlDelMatch = rawPath.match(/^\/api\/ibs\/rtl\/([^/]+)$/);
  if (rtlDelMatch && method === 'DELETE') {
    if (!canWriteIbsOperations(profile)) throw new Error('Akses hapus RTL ditolak.');
    const id = decodeURIComponent(rtlDelMatch[1]);
    const state = await readIbsState();
    const next = state.kendalaRtl.filter((r) => r.id !== id);
    await writeIbsState({ ...state, kendalaRtl: next });
    return { kendalaRtl: next } as T;
  }

  // Master Tindakan CRUD
  if (rawPath === '/api/ibs/master/tindakan' && method === 'POST') {
    if (!canManageIbsMaster(profile)) throw new Error('Hanya Admin/Ka. Instalasi/Ka. Unit IBS yang dapat mengubah master tindakan.');
    const state = await readIbsState();
    const item = body as unknown as IbsTindakanMaster;
    if (!item.kodeTindakan?.trim() || !item.namaTindakan?.trim()) throw new Error('Kode dan nama tindakan wajib diisi.');
    const idx = state.tindakan.findIndex((t) => t.kodeTindakan === item.kodeTindakan);
    const next = [...state.tindakan];
    if (idx >= 0) next[idx] = item;
    else next.unshift(item);
    await writeIbsState({ ...state, tindakan: next });
    return { tindakan: next } as T;
  }

  const tindakanDelMatch = rawPath.match(/^\/api\/ibs\/master\/tindakan\/([^/]+)$/);
  if (tindakanDelMatch && method === 'DELETE') {
    if (!canManageIbsMaster(profile)) throw new Error('Akses hapus master tindakan ditolak.');
    const kode = decodeURIComponent(tindakanDelMatch[1]);
    const state = await readIbsState();
    const next = state.tindakan.filter((t) => t.kodeTindakan !== kode);
    await writeIbsState({ ...state, tindakan: next });
    return { tindakan: next } as T;
  }

  // Master Referensi CRUD
  if (rawPath === '/api/ibs/master/referensi' && method === 'POST') {
    if (!canManageIbsMaster(profile)) throw new Error('Hanya Admin/Ka. Instalasi/Ka. Unit IBS yang dapat mengubah master referensi.');
    const state = await readIbsState();
    const incoming = body as unknown as IbsRefItem;
    if (!incoming.nilai?.trim()) throw new Error('Nilai referensi wajib diisi.');
    const entry: IbsRefItem = {
      ...incoming,
      id: incoming.id || `ref-${Date.now()}`,
      kode: incoming.kode || `REF-${String(Date.now()).slice(-4)}`,
    };
    const idx = state.referensi.findIndex((r) => r.id === entry.id);
    const next = [...state.referensi];
    if (idx >= 0) next[idx] = entry;
    else next.push(entry);
    await writeIbsState({ ...state, referensi: next });
    return { referensi: next } as T;
  }

  const refDelMatch = rawPath.match(/^\/api\/ibs\/master\/referensi\/([^/]+)$/);
  if (refDelMatch && method === 'DELETE') {
    if (!canManageIbsMaster(profile)) throw new Error('Akses hapus referensi ditolak.');
    const id = decodeURIComponent(refDelMatch[1]);
    const state = await readIbsState();
    const next = state.referensi.filter((r) => r.id !== id);
    await writeIbsState({ ...state, referensi: next });
    return { referensi: next } as T;
  }

  // Save Signatories
  if (rawPath === '/api/ibs/signatories' && method === 'PUT') {
    if (!canAccessIbsModule(profile)) throw new Error('Akses ditolak.');
    const state = await readIbsState();
    const nextSig: IbsSignatories = {
      ...state.signatories,
      ...(body as Partial<IbsSignatories>),
    };
    await writeIbsState({ ...state, signatories: nextSig });
    return { signatories: nextSig } as T;
  }

  // Append Report Log
  if (rawPath === '/api/ibs/reports/log' && method === 'POST') {
    const state = await readIbsState();
    const entry: IbsReportLog = {
      id: `RPT-${Date.now()}`,
      timestamp: new Date().toISOString(),
      jenis: (body.jenis as IbsReportLog['jenis']) || 'PDF_A4',
      periodeLabel: String(body.periodeLabel || '-'),
      pembuat: profile?.namaLengkap || String(body.pembuat || 'Petugas IBS'),
      catatan: String(body.catatan || ''),
    };
    const nextLogs = [entry, ...state.reportLogs].slice(0, 60);
    await writeIbsState({ ...state, reportLogs: nextLogs });
    return { reportLogs: nextLogs } as T;
  }

  return null;
}
