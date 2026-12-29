import { supabase } from './supabase';
import type {
  IgdBed,
  IgdBootstrapResponse,
  IgdPatient,
  IgdPublicTvPayload,
  IgdStaff,
  IgdStaffCategory,
  IgdSupportServices,
  IgdTimestamps,
  IgdZoneCode,
  UserProfile,
} from '../shared/types';
import {
  canAccessIgdModule,
  canDeleteIgdPatient,
  canManageIgdMasters,
  canWriteIgd,
  createDefaultIgdStaff,
  createInitialIgdPatients,
  DEFAULT_IGD_BEDS,
  IGD_ZONE_MAP,
} from '../shared/igd';
import type { IgdStateBundle } from '../shared/types';
import type { PonekTrxRecord } from '../shared/ponek';
import {
  ensureStandardPonekBedsInIgd,
  reconcilePonekAndIgdStates,
  syncDeleteFromIgdToPonek,
  syncIgdPatientToPonek,
} from '../shared/ponekIgdSync';
import { getCachedPonekStateForPmkp, persistPonekStateExternal, readPonekStateExternal } from './ponekSupabase';

const MISSING_MIGRATION_MSG =
  'Tabel IGD & PONEK belum tersedia di Supabase. Jalankan file supabase_migrate_igd_ponek.sql di SQL Editor Supabase terlebih dahulu.';

function isMissingRelationOrRpc(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const code = String(err.code || '');
  const msg = String(err.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    code === 'PGRST202' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist') ||
    msg.includes('get_igd_public_tv')
  );
}

function requireClient() {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
  return supabase;
}

const DEFAULT_TIMESTAMPS: IgdTimestamps = {
  arrivalAt: '',
  triageAt: '',
  doctorSeenAt: '',
  diagnosticOrderAt: '',
  diagnosticResultAt: '',
  consultRequestedAt: '',
  consultAnsweredAt: '',
  decisionAt: '',
  departureAt: '',
};

const DEFAULT_SUPPORT: IgdSupportServices = {
  lab: { status: 'NONE', note: '', updatedAt: '' },
  radiology: { status: 'NONE', note: '', updatedAt: '' },
  pharmacy: { status: 'NONE', note: '', updatedAt: '' },
  specialistConsult: { status: 'NONE', specialistName: '', note: '', updatedAt: '' },
};

function mapBed(row: Record<string, unknown>): IgdBed {
  const zone = String(row.zone || 'KUNING_MEDIK') as IgdZoneCode;
  return {
    bedNumber: String(row.bed_number || ''),
    zone,
    zoneLabel: String(row.zone_label || IGD_ZONE_MAP[zone]?.zoneLabel || zone),
    capacityType: String(row.capacity_type || 'Observasi Umum'),
  };
}

function mapStaff(row: Record<string, unknown>): IgdStaff {
  return {
    staffId: String(row.staff_id || ''),
    nipSip: String(row.nip_sip || ''),
    fullName: String(row.full_name || ''),
    category: (String(row.category || 'PERAWAT_IGD') as IgdStaffCategory),
    specialtyOrUnit: String(row.specialty_or_unit || ''),
    phone: String(row.phone || ''),
    schedule: String(row.schedule || ''),
    status: row.status === 'CUTI_NONAKTIF' ? 'CUTI_NONAKTIF' : 'AKTIF',
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function mapPatient(row: Record<string, unknown>): IgdPatient {
  const ts = (row.timestamps || {}) as Partial<IgdTimestamps>;
  const sup = (row.support_services || {}) as Partial<IgdSupportServices>;
  return {
    id: String(row.id || ''),
    mrNumber: String(row.mr_number || ''),
    name: String(row.name || ''),
    age: Number(row.age || 0),
    gender: row.gender === 'P' ? 'P' : 'L',
    arrivalMode: String(row.arrival_mode || 'Datang Sendiri'),
    chiefComplaint: String(row.chief_complaint || ''),
    kodeIcd10: String(row.kode_icd10 || ''),
    workingDiagnosis: String(row.working_diagnosis || ''),
    triage: String(row.triage || 'KUNING') as IgdPatient['triage'],
    zone: String(row.zone || 'KUNING_MEDIK') as IgdZoneCode,
    bedNumber: String(row.bed_number || 'TRIASE'),
    doctorInCharge: String(row.doctor_in_charge || ''),
    nurseInCharge: String(row.nurse_in_charge || ''),
    flowStage: String(row.flow_stage || 'TRIAGED') as IgdPatient['flowStage'],
    timestamps: { ...DEFAULT_TIMESTAMPS, ...ts },
    supportServices: {
      lab: { ...DEFAULT_SUPPORT.lab, ...(sup.lab || {}) },
      radiology: { ...DEFAULT_SUPPORT.radiology, ...(sup.radiology || {}) },
      pharmacy: { ...DEFAULT_SUPPORT.pharmacy, ...(sup.pharmacy || {}) },
      specialistConsult: { ...DEFAULT_SUPPORT.specialistConsult, ...(sup.specialistConsult || {}) },
    },
    disposition: String(row.disposition || 'PENDING') as IgdPatient['disposition'],
    targetWard: String(row.target_ward || '') as IgdPatient['targetWard'],
    bottleneckReason: String(row.bottleneck_reason || ''),
    notes: String(row.notes || ''),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function patientToDb(p: IgdPatient) {
  return {
    id: p.id,
    mr_number: p.mrNumber,
    name: p.name,
    age: p.age,
    gender: p.gender,
    arrival_mode: p.arrivalMode,
    chief_complaint: p.chiefComplaint,
    kode_icd10: p.kodeIcd10 || '',
    working_diagnosis: p.workingDiagnosis,
    triage: p.triage,
    zone: p.zone,
    bed_number: p.bedNumber,
    doctor_in_charge: p.doctorInCharge,
    nurse_in_charge: p.nurseInCharge,
    flow_stage: p.flowStage,
    timestamps: p.timestamps,
    support_services: p.supportServices,
    disposition: p.disposition,
    target_ward: p.targetWard,
    bottleneck_reason: p.bottleneckReason,
    notes: p.notes,
    updated_at: p.updatedAt,
  };
}

export async function fetchPublicIgdTvSupabase(): Promise<IgdPublicTvPayload> {
  const sb = requireClient();
  const { data, error } = await sb.rpc('get_igd_public_tv');
  if (error) {
    throw new Error(isMissingRelationOrRpc(error) ? MISSING_MIGRATION_MSG : error.message);
  }
  const payload = (data || {}) as Partial<IgdPublicTvPayload>;
  return {
    serverTime: payload.serverTime || new Date().toISOString(),
    totalBeds: Number(payload.totalBeds || 0),
    summary: {
      activeCount: Number(payload.summary?.activeCount || 0),
      redCount: Number(payload.summary?.redCount || 0),
      yellowCount: Number(payload.summary?.yellowCount || 0),
      greenAndPonekCount: Number(payload.summary?.greenAndPonekCount || 0),
      boardingCount: Number(payload.summary?.boardingCount || 0),
      freeBeds: Number(payload.summary?.freeBeds || 0),
    },
    patients: Array.isArray(payload.patients) ? payload.patients : [],
  };
}

export async function trySyncPonekIntoIgdSupabase(
  rec: PonekTrxRecord,
  syncFn: (r: PonekTrxRecord, igd: IgdStateBundle) => { synced: boolean; igdId?: string }
): Promise<boolean> {
  if (!supabase) return false;
  try {
    const bundle = await loadIgdBundle();
    const igdState: IgdStateBundle = { beds: bundle.beds, staff: bundle.staff, patients: bundle.patients };
    const before = igdState.patients.find((p) => (rec.linkedIgdId && p.id === rec.linkedIgdId) || p.linkedPonekId === rec.idPonek);
    const res = syncFn(rec, igdState);
    if (!res.synced || !res.igdId) return false;
    const after = igdState.patients.find((p) => p.id === res.igdId);
    if (!after) return false;
    if (before) {
      await supabase.from('igd_patients').update(patientToDb(after)).eq('id', after.id);
    } else {
      await supabase.from('igd_patients').insert(patientToDb(after));
    }
    return true;
  } catch {
    return false;
  }
}

export async function tryDeletePonekFromIgdSupabase(
  idPonek: string,
  delFn: (idPonek: string, igd: IgdStateBundle) => boolean
): Promise<boolean> {
  if (!supabase) return false;
  try {
    const bundle = await loadIgdBundle();
    const igdState: IgdStateBundle = { beds: bundle.beds, staff: bundle.staff, patients: bundle.patients };
    const target = igdState.patients.find((p) => p.linkedPonekId === idPonek);
    const removed = delFn(idPonek, igdState);
    if (!removed || !target) return false;
    await supabase.from('igd_patients').delete().eq('id', target.id);
    return true;
  } catch {
    return false;
  }
}

async function loadIgdBundle(): Promise<IgdBootstrapResponse> {
  const sb = requireClient();
  const [bedsRes, staffRes, patRes] = await Promise.all([
    sb.from('igd_beds').select('*').order('bed_number', { ascending: true }),
    sb.from('igd_staff').select('*').order('staff_id', { ascending: true }),
    sb.from('igd_patients').select('*').order('updated_at', { ascending: false }).limit(500),
  ]);
  const firstErr = bedsRes.error || staffRes.error || patRes.error;
  if (firstErr) {
    throw new Error(isMissingRelationOrRpc(firstErr) ? MISSING_MIGRATION_MSG : firstErr.message);
  }
  const beds = ((bedsRes.data || []) as Record<string, unknown>[]).map(mapBed);
  ensureStandardPonekBedsInIgd(beds);
  const patients = ((patRes.data || []) as Record<string, unknown>[]).map(mapPatient);
  // Enrich linkedPonekId from cached ponek_state without altering Supabase igd_patients schema
  const pCached = getCachedPonekStateForPmkp();
  if (pCached) {
    for (const p of patients) {
      const match = pCached.ponekTrx.find((r) => r.linkedIgdId === p.id);
      if (match) p.linkedPonekId = match.idPonek;
    }
  }
  return {
    beds,
    staff: ((staffRes.data || []) as Record<string, unknown>[]).map(mapStaff),
    patients,
    serverTime: new Date().toISOString(),
  };
}

export async function handleIgdSupabaseRequest<T>(
  rawPath: string,
  method: string,
  body: Record<string, unknown>,
  user: UserProfile | null
): Promise<T | null> {
  if (!rawPath.startsWith('/api/igd/')) return null;
  if (!user) throw new Error('Sesi tidak valid. Silakan login kembali.');
  const sb = requireClient();

  if (rawPath === '/api/igd/bootstrap' && method === 'GET') {
    if (!canAccessIgdModule(user)) {
      throw new Error('Akses terbatas untuk IGD, PONEK/VK, Rawat Inap, ICU, IBS, dan Manajemen.');
    }
    return (await loadIgdBundle()) as unknown as T;
  }

  // ---- Patients ----
  if (rawPath === '/api/igd/patients' && method === 'POST') {
    if (!canWriteIgd(user)) {
      throw new Error('Hanya petugas IGD, Bidan PONEK, Manajemen, atau Super Admin yang dapat mendaftarkan pasien.');
    }
    const bundle = await loadIgdBundle();
    const nowIso = new Date().toISOString();
    const name = String(body.name || '').trim();
    const mrNumber = String(body.mrNumber || '').trim();
    if (!name || !mrNumber) throw new Error('No. RM dan Nama Lengkap pasien wajib diisi.');
    const bedNumber = String(body.bedNumber || 'TRIASE').trim().toUpperCase();
    if (bedNumber !== 'TRIASE' && bundle.patients.some((p) => p.flowStage !== 'COMPLETED' && p.bedNumber.toUpperCase() === bedNumber)) {
      throw new Error(`Bed ${bedNumber} sedang ditempati pasien aktif. Pilih bed kosong lain.`);
    }
    const nextNum = bundle.patients.reduce((max, p) => {
      const m = String(p.id).match(/(\d+)$/);
      return Math.max(max, m ? Number(m[1]) : 1000);
    }, 1000) + 1;
    const zone = (String(body.zone || 'KUNING_MEDIK') in IGD_ZONE_MAP
      ? String(body.zone)
      : 'KUNING_MEDIK') as IgdZoneCode;
    const tsIn = (body.timestamps || {}) as Partial<IgdTimestamps>;
    const supIn = (body.supportServices || {}) as Partial<IgdSupportServices>;
    const patient: IgdPatient = {
      id: `IGD-${nextNum}`,
      mrNumber,
      name,
      age: Math.max(0, Math.min(130, Number(body.age || 0))),
      gender: body.gender === 'P' ? 'P' : 'L',
      arrivalMode: String(body.arrivalMode || 'Datang Sendiri'),
      chiefComplaint: String(body.chiefComplaint || '').trim(),
      kodeIcd10: String(body.kodeIcd10 || '').trim(),
      workingDiagnosis: String(body.workingDiagnosis || '').trim(),
      triage: String(body.triage || 'KUNING') as IgdPatient['triage'],
      zone,
      bedNumber,
      doctorInCharge: String(body.doctorInCharge || '').trim(),
      nurseInCharge: String(body.nurseInCharge || '').trim(),
      flowStage: (body.flowStage as IgdPatient['flowStage']) || 'TRIAGED',
      timestamps: { ...DEFAULT_TIMESTAMPS, ...tsIn, arrivalAt: tsIn.arrivalAt || nowIso, triageAt: tsIn.triageAt || nowIso },
      supportServices: {
        lab: { ...DEFAULT_SUPPORT.lab, ...(supIn.lab || {}) },
        radiology: { ...DEFAULT_SUPPORT.radiology, ...(supIn.radiology || {}) },
        pharmacy: { ...DEFAULT_SUPPORT.pharmacy, ...(supIn.pharmacy || {}) },
        specialistConsult: { ...DEFAULT_SUPPORT.specialistConsult, ...(supIn.specialistConsult || {}) },
      },
      disposition: (body.disposition as IgdPatient['disposition']) || 'PENDING',
      targetWard: (body.targetWard as IgdPatient['targetWard']) || '',
      bottleneckReason: String(body.bottleneckReason || ''),
      notes: String(body.notes || ''),
      updatedAt: nowIso,
    };
    const { error } = await sb.from('igd_patients').insert(patientToDb(patient));
    if (error) throw new Error(isMissingRelationOrRpc(error) ? MISSING_MIGRATION_MSG : error.message);
    let syncedMsg = '';
    try {
      const pState = await readPonekStateExternal();
      const s = syncIgdPatientToPonek(patient, pState, user.namaLengkap);
      if (s.synced) {
        await persistPonekStateExternal(pState);
        syncedMsg = ' & otomatis tersinkron ke PONEK & VK';
      }
    } catch {
      // ignore if ponek store unavailable
    }
    return { ...(await loadIgdBundle()), patient, message: `Pasien ${patient.name} berhasil didaftarkan di ${patient.bedNumber}${syncedMsg}.` } as unknown as T;
  }

  const patMatch = rawPath.match(/^\/api\/igd\/patients\/([^/]+)$/);
  if (patMatch && method === 'PUT') {
    if (!canWriteIgd(user)) {
      throw new Error('Tidak memiliki izin memperbarui pasien IGD & PONEK.');
    }
    const id = decodeURIComponent(patMatch[1]);
    const { data: oldRow, error: fetchErr } = await sb.from('igd_patients').select('*').eq('id', id).maybeSingle();
    if (fetchErr) throw new Error(isMissingRelationOrRpc(fetchErr) ? MISSING_MIGRATION_MSG : fetchErr.message);
    if (!oldRow) throw new Error('Data pasien IGD/PONEK tidak ditemukan.');
    const old = mapPatient(oldRow as Record<string, unknown>);
    const nextBed = String(body.bedNumber ?? old.bedNumber).trim().toUpperCase();
    const nextStage = (body.flowStage as IgdPatient['flowStage']) || old.flowStage;
    if (nextStage !== 'COMPLETED' && nextBed && nextBed !== 'TRIASE') {
      const { data: conflict } = await sb
        .from('igd_patients')
        .select('id')
        .neq('id', id)
        .neq('flow_stage', 'COMPLETED')
        .eq('bed_number', nextBed)
        .limit(1);
      if (conflict && conflict.length > 0) {
        throw new Error(`Bed ${nextBed} sedang ditempati pasien aktif lain.`);
      }
    }
    const tsIn = (body.timestamps || {}) as Partial<IgdTimestamps>;
    const supIn = (body.supportServices || {}) as Partial<IgdSupportServices>;
    const updated: IgdPatient = {
      ...old,
      ...(body as Partial<IgdPatient>),
      id: old.id,
      bedNumber: nextBed || old.bedNumber,
      timestamps: { ...old.timestamps, ...tsIn },
      supportServices: {
        lab: { ...old.supportServices.lab, ...(supIn.lab || {}) },
        radiology: { ...old.supportServices.radiology, ...(supIn.radiology || {}) },
        pharmacy: { ...old.supportServices.pharmacy, ...(supIn.pharmacy || {}) },
        specialistConsult: { ...old.supportServices.specialistConsult, ...(supIn.specialistConsult || {}) },
      },
      updatedAt: new Date().toISOString(),
    };
    const { error } = await sb.from('igd_patients').update(patientToDb(updated)).eq('id', id);
    if (error) throw new Error(error.message);
    let syncedMsg = '';
    try {
      const pState = await readPonekStateExternal();
      const s = syncIgdPatientToPonek(updated, pState, user.namaLengkap, old.zone, old.bedNumber);
      if (s.synced) {
        await persistPonekStateExternal(pState);
        syncedMsg = ' & tersinkron ke PONEK & VK';
      }
    } catch {
      // ignore
    }
    return { ...(await loadIgdBundle()), patient: updated, message: `Data ${updated.name} tersimpan${syncedMsg}.` } as unknown as T;
  }

  if (patMatch && method === 'DELETE') {
    if (!canDeleteIgdPatient(user)) {
      throw new Error('Hanya Kepala Unit IGD/VK, Manajemen, atau Super Admin yang dapat menghapus data pasien.');
    }
    const id = decodeURIComponent(patMatch[1]);
    const { data: oldRow } = await sb.from('igd_patients').select('*').eq('id', id).maybeSingle();
    const { error } = await sb.from('igd_patients').delete().eq('id', id);
    if (error) throw new Error(error.message);
    if (oldRow) {
      try {
        const oldPat = mapPatient(oldRow as Record<string, unknown>);
        const pState = await readPonekStateExternal();
        if (syncDeleteFromIgdToPonek(oldPat, pState)) await persistPonekStateExternal(pState);
      } catch {
        // ignore
      }
    }
    return { ...(await loadIgdBundle()), message: 'Data pasien berhasil dihapus.' } as unknown as T;
  }

  // ---- Beds ----
  if (rawPath === '/api/igd/beds' && method === 'POST') {
    if (!canManageIgdMasters(user)) throw new Error('Tidak memiliki izin mengelola Master Bed.');
    const bedNumber = String(body.bedNumber || '').trim().toUpperCase();
    if (!bedNumber) throw new Error('Nomor bed wajib diisi.');
    const zone = (String(body.zone || 'KUNING_MEDIK') in IGD_ZONE_MAP ? String(body.zone) : 'KUNING_MEDIK') as IgdZoneCode;
    const { error } = await sb.from('igd_beds').insert({
      bed_number: bedNumber,
      zone,
      zone_label: String(body.zoneLabel || IGD_ZONE_MAP[zone].zoneLabel),
      capacity_type: String(body.capacityType || 'Observasi Umum').trim(),
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.code === '23505' ? `Bed ${bedNumber} sudah terdaftar.` : error.message);
    return { ...(await loadIgdBundle()), message: `Bed ${bedNumber} berhasil ditambahkan.` } as unknown as T;
  }

  const bedMatch = rawPath.match(/^\/api\/igd\/beds\/([^/]+)$/);
  if (bedMatch && method === 'PUT') {
    if (!canManageIgdMasters(user)) throw new Error('Tidak memiliki izin mengubah Master Bed.');
    const orig = decodeURIComponent(bedMatch[1]).toUpperCase();
    const nextNumber = String(body.bedNumber || orig).trim().toUpperCase();
    const zone = (String(body.zone || 'KUNING_MEDIK') in IGD_ZONE_MAP ? String(body.zone) : 'KUNING_MEDIK') as IgdZoneCode;
    const { error } = await sb
      .from('igd_beds')
      .update({
        bed_number: nextNumber,
        zone,
        zone_label: String(body.zoneLabel || IGD_ZONE_MAP[zone].zoneLabel),
        capacity_type: String(body.capacityType || 'Observasi Umum').trim(),
        updated_at: new Date().toISOString(),
      })
      .eq('bed_number', orig);
    if (error) throw new Error(error.message);
    await sb
      .from('igd_patients')
      .update({ bed_number: nextNumber, zone, updated_at: new Date().toISOString() })
      .neq('flow_stage', 'COMPLETED')
      .eq('bed_number', orig);
    return { ...(await loadIgdBundle()), message: `Bed ${nextNumber} berhasil diperbarui.` } as unknown as T;
  }

  if (bedMatch && method === 'DELETE') {
    if (!canManageIgdMasters(user)) throw new Error('Tidak memiliki izin menghapus Master Bed.');
    const target = decodeURIComponent(bedMatch[1]).toUpperCase();
    const { data: occ } = await sb
      .from('igd_patients')
      .select('id')
      .neq('flow_stage', 'COMPLETED')
      .eq('bed_number', target)
      .limit(1);
    if (occ && occ.length > 0) {
      throw new Error(`Bed ${target} masih digunakan pasien aktif. Pindahkan pasien terlebih dahulu.`);
    }
    const { error } = await sb.from('igd_beds').delete().eq('bed_number', target);
    if (error) throw new Error(error.message);
    return { ...(await loadIgdBundle()), message: `Bed ${target} berhasil dihapus.` } as unknown as T;
  }

  // ---- Staff ----
  if (rawPath === '/api/igd/staff' && method === 'POST') {
    if (!canManageIgdMasters(user)) throw new Error('Tidak memiliki izin mengelola staf IGD & PONEK.');
    const fullName = String(body.fullName || '').trim();
    if (!fullName) throw new Error('Nama tenaga medis wajib diisi.');
    const bundle = await loadIgdBundle();
    const nextNum = bundle.staff.reduce((max, s) => {
      const m = String(s.staffId).match(/(\d+)$/);
      return Math.max(max, m ? Number(m[1]) : 10);
    }, 10) + 1;
    const staffId = `MED-${String(nextNum).padStart(3, '0')}`;
    const { error } = await sb.from('igd_staff').insert({
      staff_id: staffId,
      nip_sip: String(body.nipSip || '').trim(),
      full_name: fullName,
      category: ['DOKTER_IGD', 'PERAWAT_IGD', 'BIDAN_PONEK'].includes(String(body.category))
        ? String(body.category)
        : 'PERAWAT_IGD',
      specialty_or_unit: String(body.specialtyOrUnit || '').trim(),
      phone: String(body.phone || '').trim(),
      schedule: String(body.schedule || '').trim(),
      status: body.status === 'CUTI_NONAKTIF' ? 'CUTI_NONAKTIF' : 'AKTIF',
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    return { ...(await loadIgdBundle()), message: `${fullName} berhasil ditambahkan.` } as unknown as T;
  }

  const staffMatch = rawPath.match(/^\/api\/igd\/staff\/([^/]+)$/);
  if (staffMatch && method === 'PUT') {
    if (!canManageIgdMasters(user)) throw new Error('Tidak memiliki izin mengubah data staf IGD & PONEK.');
    const id = decodeURIComponent(staffMatch[1]);
    const { error } = await sb
      .from('igd_staff')
      .update({
        nip_sip: String(body.nipSip || '').trim(),
        full_name: String(body.fullName || '').trim(),
        category: ['DOKTER_IGD', 'PERAWAT_IGD', 'BIDAN_PONEK'].includes(String(body.category))
          ? String(body.category)
          : 'PERAWAT_IGD',
        specialty_or_unit: String(body.specialtyOrUnit || '').trim(),
        phone: String(body.phone || '').trim(),
        schedule: String(body.schedule || '').trim(),
        status: body.status === 'CUTI_NONAKTIF' ? 'CUTI_NONAKTIF' : 'AKTIF',
        updated_at: new Date().toISOString(),
      })
      .eq('staff_id', id);
    if (error) throw new Error(error.message);
    return { ...(await loadIgdBundle()), message: 'Data tenaga medis berhasil diperbarui.' } as unknown as T;
  }

  if (staffMatch && method === 'DELETE') {
    if (!canManageIgdMasters(user)) throw new Error('Tidak memiliki izin menghapus data staf IGD & PONEK.');
    const id = decodeURIComponent(staffMatch[1]);
    const { error } = await sb.from('igd_staff').delete().eq('staff_id', id);
    if (error) throw new Error(error.message);
    return { ...(await loadIgdBundle()), message: 'Tenaga medis berhasil dihapus.' } as unknown as T;
  }

  // ---- Reset Demo ----
  if (rawPath === '/api/igd/reset' && method === 'POST') {
    if (!canManageIgdMasters(user)) throw new Error('Tidak memiliki izin mereset data simulasi IGD & PONEK.');
    const nowIso = new Date().toISOString();
    await sb.from('igd_patients').delete().neq('id', '__none__');
    await sb.from('igd_beds').upsert(
      DEFAULT_IGD_BEDS.map((b) => ({
        bed_number: b.bedNumber,
        zone: b.zone,
        zone_label: b.zoneLabel,
        capacity_type: b.capacityType,
        updated_at: nowIso,
      }))
    );
    await sb.from('igd_staff').upsert(
      createDefaultIgdStaff(nowIso).map((s) => ({
        staff_id: s.staffId,
        nip_sip: s.nipSip,
        full_name: s.fullName,
        category: s.category,
        specialty_or_unit: s.specialtyOrUnit,
        phone: s.phone,
        schedule: s.schedule,
        status: s.status,
        updated_at: s.updatedAt,
      }))
    );
    const seedPatients = createInitialIgdPatients();
    try {
      const pState = await readPonekStateExternal();
      const tmpIgd: IgdStateBundle = { beds: [...DEFAULT_IGD_BEDS], staff: createDefaultIgdStaff(nowIso), patients: seedPatients };
      reconcilePonekAndIgdStates(tmpIgd, pState);
      await persistPonekStateExternal(pState);
    } catch {
      // ignore
    }
    if (seedPatients.length > 0) {
      const { error } = await sb.from('igd_patients').insert(seedPatients.map(patientToDb));
      if (error) throw new Error(isMissingRelationOrRpc(error) ? MISSING_MIGRATION_MSG : error.message);
    }
    return { ...(await loadIgdBundle()), message: 'Data pasien IGD berhasil dikosongkan dan master bed & staf dipertahankan.' } as unknown as T;
  }

  return null;
}
