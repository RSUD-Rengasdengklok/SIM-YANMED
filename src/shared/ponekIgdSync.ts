import type {
  IgdBed,
  IgdDisposition,
  IgdFlowStage,
  IgdPatient,
  IgdStateBundle,
  IgdTargetWard,
  IgdTriageLevel,
} from './types';
import {
  generatePonekSeqId,
  getPonekPeriodeInfo,
  getPonekWibNowHhmm,
  getPonekWibToday,
  PONEK_SHIFTS,
  PonekBedStatus,
  PonekShiftName,
  PonekStateBundle,
  PonekTrxRecord,
  PonekVisitStatus,
  recomputePonekDerived,
} from './ponek';

export const STANDARD_PONEK_BEDS: IgdBed[] = [
  { bedNumber: 'PNK-01', zone: 'PONEK', zoneLabel: 'Zona PONEK (Maternal & Neonatal)', capacityType: 'Kebidanan Darurat' },
];

export const STANDARD_VK_BED_CODES = ['VK-01', 'VK-02', 'VK-03', 'VK-04'] as const;

export function isPonekBedCode(bedNumber?: string): boolean {
  return /^PNK-01$/i.test(String(bedNumber || '').trim());
}

/**
 * Returns true if persisted PONEK/VK state still uses legacy bed layouts
 * (anything other than 1 PONEK bed PNK-01 and 4 uniform VK beds VK-01..VK-04).
 */
export function hasLegacyPonekVkBeds(pState: PonekStateBundle): boolean {
  const ponekIds = pState.beds.filter((b) => b.subUnit === 'IGD_PONEK').map((b) => b.idBed.toUpperCase());
  const vkIds = pState.beds.filter((b) => b.subUnit === 'VK_BERSALIN').map((b) => b.idBed.toUpperCase()).sort();
  if (ponekIds.length !== 1 || ponekIds[0] !== 'PNK-01') return true;
  if (vkIds.length !== 4) return true;
  return STANDARD_VK_BED_CODES.some((code, idx) => vkIds[idx] !== code);
}

/**
 * Ensures IGD carries exactly 1 standardized PONEK bed (PNK-01) and strips legacy PNK-02..04 beds.
 * Returns true if the beds array was modified.
 */
export function ensureStandardPonekBedsInIgd(beds: IgdBed[]): boolean {
  let changed = false;
  for (let i = beds.length - 1; i >= 0; i -= 1) {
    const b = beds[i];
    if (b.zone === 'PONEK' && b.bedNumber.toUpperCase() !== 'PNK-01') {
      beds.splice(i, 1);
      changed = true;
    }
  }
  for (const std of STANDARD_PONEK_BEDS) {
    if (!beds.some((b) => b.bedNumber.toUpperCase() === std.bedNumber)) {
      const insertIdx = beds.findIndex((b) => b.zone === 'ISOLASI');
      if (insertIdx >= 0) beds.splice(insertIdx, 0, { ...std });
      else beds.push({ ...std });
      changed = true;
    }
  }
  return changed;
}

function isoToWibDateHhmm(iso?: string): { tanggal: string; hhmm: string } {
  if (!iso) return { tanggal: getPonekWibToday(), hhmm: getPonekWibNowHhmm() };
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) {
    const s = String(iso);
    const mDate = s.match(/(\d{4}-\d{2}-\d{2})/);
    const mTime = s.match(/(\d{2}:\d{2})/);
    return {
      tanggal: mDate ? mDate[1] : getPonekWibToday(),
      hhmm: mTime ? mTime[1] : getPonekWibNowHhmm(),
    };
  }
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(dt);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  const h = parts.find((p) => p.type === 'hour')?.value ?? '08';
  const min = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return { tanggal: `${y}-${m}-${d}`, hhmm: `${h === '24' ? '00' : h}:${min}` };
}

function wibDateHhmmToIso(tgl?: string, hhmm?: string, fallbackIso?: string): string {
  const d = String(tgl || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return fallbackIso || new Date().toISOString();
  const t = /^\d{2}:\d{2}/.test(String(hhmm || '').trim()) ? String(hhmm).trim().slice(0, 5) : '08:00';
  const parsed = new Date(`${d}T${t}:00+07:00`);
  return Number.isNaN(parsed.getTime()) ? fallbackIso || new Date().toISOString() : parsed.toISOString();
}

function detectPonekShiftFromHhmm(hhmm: string): PonekShiftName {
  const h = Number(String(hhmm || '08:00').split(':')[0]);
  if (h >= 7 && h < 14) return PONEK_SHIFTS[0];
  if (h >= 14 && h < 21) return PONEK_SHIFTS[1];
  return PONEK_SHIFTS[2];
}

export function mapIgdTriageToPonek(triage: IgdTriageLevel, existingLabel?: string): string {
  if (existingLabel && existingLabel.toUpperCase().startsWith(triage)) return existingLabel;
  if (triage === 'MERAH') return 'MERAH - Resusitasi';
  if (triage === 'KUNING') return 'KUNING - Emergensi';
  if (triage === 'HIJAU') return 'HIJAU - Non-Urgent';
  return 'HITAM - DOA / Meninggal';
}

export function mapPonekTriageToIgd(triase?: string): IgdTriageLevel {
  const up = String(triase || '').toUpperCase();
  if (up.includes('MERAH')) return 'MERAH';
  if (up.includes('HIJAU')) return 'HIJAU';
  if (up.includes('HITAM')) return 'HITAM';
  return 'KUNING';
}

export function mapIgdStatusToPonek(
  flowStage: IgdFlowStage,
  disposition: IgdDisposition,
  existingStatus?: PonekVisitStatus,
  existingDisposisi?: string
): { statusKunjungan: PonekVisitStatus; disposisiAkhir: string } {
  if (flowStage !== 'COMPLETED') {
    return { statusKunjungan: 'OBSERVASI', disposisiAkhir: existingDisposisi || 'Observasi PONEK' };
  }
  if (existingStatus === 'SELESAI_TRANSFER_VK') {
    return { statusKunjungan: 'SELESAI_TRANSFER_VK', disposisiAkhir: existingDisposisi || 'Transfer ke Kamar Bersalin (VK)' };
  }
  if (disposition === 'PULANG') return { statusKunjungan: 'PULANG', disposisiAkhir: 'Pulang Atas Persetujuan Dokter' };
  if (disposition === 'RUJUK') return { statusKunjungan: 'DIRUJUK', disposisiAkhir: 'Dirujuk ke RS Lain' };
  if (disposition === 'MENINGGAL') return { statusKunjungan: 'MENINGGAL', disposisiAkhir: 'Meninggal Dunia' };
  if (disposition === 'RAWAT_INAP') return { statusKunjungan: 'SELESAI_RANAP', disposisiAkhir: 'Rawat Inap / Nifas' };
  return { statusKunjungan: 'PULANG', disposisiAkhir: existingDisposisi || 'Selesai IGD PONEK' };
}

export function mapPonekStatusToIgd(
  statusKunjungan: PonekVisitStatus,
  existingStage?: IgdFlowStage,
  existingDisp?: IgdDisposition,
  existingWard?: IgdTargetWard
): { flowStage: IgdFlowStage; disposition: IgdDisposition; targetWard: IgdTargetWard } {
  if (statusKunjungan === 'OBSERVASI') {
    const activeStage = existingStage && existingStage !== 'COMPLETED' ? existingStage : 'DOCTOR_ASSESSMENT';
    return { flowStage: activeStage, disposition: existingDisp || 'PENDING', targetWard: existingWard || '' };
  }
  if (statusKunjungan === 'SELESAI_TRANSFER_VK' || statusKunjungan === 'SELESAI_CITO_IBS') {
    return { flowStage: 'COMPLETED', disposition: 'RAWAT_INAP', targetWard: existingWard || 'KAMAR_OPERASI' };
  }
  if (statusKunjungan === 'SELESAI_RANAP') {
    return { flowStage: 'COMPLETED', disposition: 'RAWAT_INAP', targetWard: existingWard || 'BANGSAL_UMUM' };
  }
  if (statusKunjungan === 'DIRUJUK') {
    return { flowStage: 'COMPLETED', disposition: 'RUJUK', targetWard: '' };
  }
  if (statusKunjungan === 'MENINGGAL') {
    return { flowStage: 'COMPLETED', disposition: 'MENINGGAL', targetWard: '' };
  }
  return { flowStage: 'COMPLETED', disposition: 'PULANG', targetWard: '' };
}

function setPonekBedInternal(
  pState: PonekStateBundle,
  bedCode: string,
  status: PonekBedStatus,
  idTrx: string | null
): void {
  const b = pState.beds.find((x) => x.idBed.toUpperCase() === bedCode.toUpperCase() && x.subUnit === 'IGD_PONEK');
  if (!b) return;
  b.statusBed = status;
  if (idTrx !== null) b.idTransaksiAktif = idTrx;
}

function nextIgdNumericId(patients: IgdPatient[]): string {
  const maxNum = patients.reduce((max, p) => {
    const m = String(p.id).match(/(\d+)$/);
    return Math.max(max, m ? Number(m[1]) : 1000);
  }, 1000);
  return `IGD-${maxNum + 1}`;
}

/**
 * Syncs an IgdPatient mutation into PonekStateBundle (partial merge preserves all maternal-only fields).
 * Handles entering, updating, and leaving Zona PONEK cleanly without loops.
 */
export function syncIgdPatientToPonek(
  igdPatient: IgdPatient,
  pState: PonekStateBundle,
  actorName: string,
  previousZone?: string,
  previousBed?: string
): { synced: boolean; idPonek?: string } {
  const isNowPonek = igdPatient.zone === 'PONEK' || isPonekBedCode(igdPatient.bedNumber);
  const wasPonek = previousZone === 'PONEK' || isPonekBedCode(previousBed) || Boolean(igdPatient.linkedPonekId);

  if (!isNowPonek && !wasPonek) return { synced: false };

  // Find existing linked PONEK transaction
  let existingIdx = igdPatient.linkedPonekId
    ? pState.ponekTrx.findIndex((p) => p.idPonek === igdPatient.linkedPonekId)
    : -1;
  if (existingIdx < 0) {
    existingIdx = pState.ponekTrx.findIndex((p) => p.linkedIgdId === igdPatient.id);
  }

  // Case: Patient left Zona PONEK (moved to another IGD zone like Kuning Medik)
  if (!isNowPonek && wasPonek) {
    if (existingIdx >= 0) {
      const rec = pState.ponekTrx[existingIdx];
      const oldBed = rec.kodeBedPonek;
      if (rec.statusKunjungan === 'OBSERVASI') {
        rec.statusKunjungan = 'SELESAI_RANAP';
        rec.disposisiAkhir = `Pindah ke zona IGD ${igdPatient.zone}`;
      }
      rec.catatanStabilisasi = `${rec.catatanStabilisasi ? rec.catatanStabilisasi + ' | ' : ''}[Sinkron IGD] Dipindah ke ${igdPatient.bedNumber} (${igdPatient.zone}).`;
      if (oldBed) setPonekBedInternal(pState, oldBed, 'CLEANING', '');
      return { synced: true, idPonek: rec.idPonek };
    }
    if (previousBed && isPonekBedCode(previousBed)) {
      setPonekBedInternal(pState, previousBed, 'CLEANING', '');
      return { synced: true };
    }
    return { synced: false };
  }

  // Case: Patient is in Zona PONEK -> upsert with partial merge
  const arrival = isoToWibDateHhmm(igdPatient.timestamps.arrivalAt);
  const doctorSeen = igdPatient.timestamps.doctorSeenAt ? isoToWibDateHhmm(igdPatient.timestamps.doctorSeenAt) : arrival;
  const pInfo = getPonekPeriodeInfo(arrival.tanggal);
  const bedCode = isPonekBedCode(igdPatient.bedNumber) ? igdPatient.bedNumber.toUpperCase() : '';
  const prevRec = existingIdx >= 0 ? pState.ponekTrx[existingIdx] : undefined;
  const oldBedCode = prevRec?.kodeBedPonek || '';

  const mappedStatus = mapIgdStatusToPonek(
    igdPatient.flowStage,
    igdPatient.disposition,
    prevRec?.statusKunjungan,
    prevRec?.disposisiAkhir
  );

  const idPonek =
    prevRec?.idPonek ||
    igdPatient.linkedPonekId ||
    generatePonekSeqId(pState.ponekTrx.map((x) => x.idPonek), 'PNK', pInfo.tahun);

  const derived = recomputePonekDerived({
    tglDatang: prevRec?.tglDatang || arrival.tanggal,
    tanggalLahir: prevRec?.tanggalLahir || '',
    usiaThn: igdPatient.age || prevRec?.usiaThn || 0,
    jamDatang: arrival.hhmm,
    jamDilayani: doctorSeen.hhmm,
    indikasiScCitoKat1: prevRec?.indikasiScCitoKat1 || 'Tidak',
    jamKeputusanScT1: prevRec?.jamKeputusanScT1 || '',
    jamInsisiIbsT2: prevRec?.jamInsisiIbsT2 || '',
  });

  const merged: PonekTrxRecord = {
    // Preserve all maternal-only fields if editing an existing record
    idPonek,
    linkedIgdId: igdPatient.id,
    timestampInput: prevRec?.timestampInput || new Date().toISOString().replace('T', ' ').slice(0, 19),
    tglDatang: prevRec?.tglDatang || arrival.tanggal,
    periodeBulan: prevRec?.periodeBulan || pInfo.periodeBulan,
    periodeTriwulan: prevRec?.periodeTriwulan || pInfo.periodeTriwulan,
    tahun: prevRec?.tahun || pInfo.tahun,
    sif: prevRec?.sif || detectPonekShiftFromHhmm(arrival.hhmm),
    petugasInput: prevRec?.petugasInput || actorName,
    kodeBedPonek: bedCode,
    statusKunjungan: mappedStatus.statusKunjungan,
    noRm: igdPatient.mrNumber,
    namaPasien: igdPatient.name,
    nik: prevRec?.nik || '',
    tanggalLahir: prevRec?.tanggalLahir || '',
    usiaThn: derived.usiaThn,
    kategoriUsia: derived.kategoriUsia,
    alamatKecamatan: prevRec?.alamatKecamatan || '',
    jenisJaminan: prevRec?.jenisJaminan || 'BPJS Kesehatan',
    asalRujukan:
      prevRec?.asalRujukan ||
      (igdPatient.arrivalMode.toLowerCase().includes('rujuk') ? 'Rujukan Puskesmas' : 'Datang Sendiri'),
    namaFaskesPerujuk: prevRec?.namaFaskesPerujuk || (igdPatient.arrivalMode || 'Datang Sendiri (Non-Rujukan)'),
    kategoriKasus: prevRec?.kategoriKasus || 'Obstetri / Hamil-Bersalin',
    statusGpa: prevRec?.statusGpa || '',
    usiaKehamilanMgg: prevRec?.usiaKehamilanMgg ?? '',
    triasePonek: mapIgdTriageToPonek(igdPatient.triage, prevRec?.triasePonek),
    jamDatang: arrival.hhmm,
    jamDilayani: doctorSeen.hhmm,
    responseTimeMenit: derived.responseTimeMenit,
    statusResponse5Mnt: derived.statusResponse5Mnt,
    dokterJagaIgd: igdPatient.doctorInCharge || prevRec?.dokterJagaIgd || '',
    dpjpObgyn: prevRec?.dpjpObgyn || igdPatient.supportServices.specialistConsult.specialistName || '',
    kodeIcd10: igdPatient.kodeIcd10 || prevRec?.kodeIcd10 || '',
    diagnosisPonek: igdPatient.workingDiagnosis || igdPatient.chiefComplaint || prevRec?.diagnosisPonek || '',
    kasusPebEklamsia: prevRec?.kasusPebEklamsia || 'Tidak',
    penangananPebSesuaiSpo: prevRec?.penangananPebSesuaiSpo || 'N/A',
    kasusPerdarahanMaternal: prevRec?.kasusPerdarahanMaternal || 'Tidak',
    kasusSepsisMaternal: prevRec?.kasusSepsisMaternal || 'Tidak',
    indikasiScCitoKat1: prevRec?.indikasiScCitoKat1 || 'Tidak',
    jamKeputusanScT1: prevRec?.jamKeputusanScT1 || '',
    jamInsisiIbsT2: prevRec?.jamInsisiIbsT2 || '',
    durasiTanggapScMenit: derived.durasiTanggapScMenit,
    statusSc30Mnt: derived.statusSc30Mnt,
    disposisiAkhir: mappedStatus.disposisiAkhir,
    idVkTerkait: prevRec?.idVkTerkait || '',
    catatanStabilisasi: igdPatient.notes || prevRec?.catatanStabilisasi || '',
  };

  if (existingIdx >= 0) {
    pState.ponekTrx[existingIdx] = merged;
  } else {
    pState.ponekTrx.unshift(merged);
  }

  igdPatient.linkedPonekId = merged.idPonek;

  // Release old bed if changed
  if (oldBedCode && oldBedCode !== bedCode) {
    setPonekBedInternal(pState, oldBedCode, 'CLEANING', '');
  }
  if (bedCode) {
    const active = merged.statusKunjungan === 'OBSERVASI';
    setPonekBedInternal(pState, bedCode, active ? 'OCCUPIED' : 'CLEANING', active ? merged.idPonek : '');
  }

  return { synced: true, idPonek: merged.idPonek };
}

/**
 * Syncs a PonekTrxRecord mutation (save, edit, Transfer 1-Klik ke VK) into IgdStateBundle.
 */
export function syncPonekRecordToIgd(
  rec: PonekTrxRecord,
  igd: IgdStateBundle
): { synced: boolean; igdId?: string } {
  ensureStandardPonekBedsInIgd(igd.beds);

  let idx = rec.linkedIgdId ? igd.patients.findIndex((p) => p.id === rec.linkedIgdId) : -1;
  if (idx < 0) {
    idx = igd.patients.findIndex((p) => p.linkedPonekId === rec.idPonek);
  }
  const prev = idx >= 0 ? igd.patients[idx] : undefined;

  // Only auto-create an IGD row for active observations (avoid flooding IGD with historical completed seed records)
  if (!prev && rec.statusKunjungan !== 'OBSERVASI') {
    return { synced: false };
  }

  const mappedStatus = mapPonekStatusToIgd(
    rec.statusKunjungan,
    prev?.flowStage,
    prev?.disposition,
    prev?.targetWard
  );
  const nowIso = new Date().toISOString();
  const arrivalIso = wibDateHhmmToIso(rec.tglDatang, rec.jamDatang, prev?.timestamps.arrivalAt || nowIso);
  const doctorIso = wibDateHhmmToIso(rec.tglDatang, rec.jamDilayani, prev?.timestamps.doctorSeenAt || arrivalIso);
  const bedNumber = isPonekBedCode(rec.kodeBedPonek) ? rec.kodeBedPonek.toUpperCase() : prev?.bedNumber || 'TRIASE';

  // Free conflicting inactive/stale bed placeholder if another completed/non-linked record had it? No, only active non-self
  if (mappedStatus.flowStage !== 'COMPLETED' && bedNumber !== 'TRIASE') {
    for (const other of igd.patients) {
      if (other.id !== prev?.id && other.flowStage !== 'COMPLETED' && other.bedNumber.toUpperCase() === bedNumber) {
        if (other.linkedPonekId && other.linkedPonekId !== rec.idPonek) {
          other.flowStage = 'COMPLETED';
          other.timestamps.departureAt = nowIso;
          other.updatedAt = nowIso;
        }
      }
    }
  }

  const transferNote =
    rec.statusKunjungan === 'SELESAI_TRANSFER_VK'
      ? `[Transfer 1-Klik ke VK${rec.idVkTerkait ? ` · ${rec.idVkTerkait}` : ''}]`
      : '';
  const mergedNotes = [rec.catatanStabilisasi, transferNote]
    .filter((s) => s && (!prev?.notes || !s.includes('[Transfer') || !prev.notes.includes('[Transfer')))
    .join(' ')
    .trim();

  const updated: IgdPatient = {
    id: prev?.id || nextIgdNumericId(igd.patients),
    linkedPonekId: rec.idPonek,
    mrNumber: rec.noRm,
    name: rec.namaPasien,
    age: rec.usiaThn || prev?.age || 0,
    gender: 'P',
    arrivalMode: rec.asalRujukan.toLowerCase().includes('rujuk')
      ? 'Rujukan Puskesmas/RS'
      : prev?.arrivalMode || 'Datang Sendiri',
    chiefComplaint:
      prev?.chiefComplaint ||
      (rec.statusGpa ? `${rec.statusGpa} UK ${rec.usiaKehamilanMgg || '-'} mgg · ${rec.diagnosisPonek}` : rec.diagnosisPonek),
    kodeIcd10: rec.kodeIcd10 || prev?.kodeIcd10 || '',
    workingDiagnosis: rec.diagnosisPonek || prev?.workingDiagnosis || '',
    triage: mapPonekTriageToIgd(rec.triasePonek),
    zone: 'PONEK',
    bedNumber,
    doctorInCharge: rec.dokterJagaIgd || prev?.doctorInCharge || '',
    nurseInCharge: prev?.nurseInCharge || 'Bd. Dewi Lestari, S.Tr.Keb',
    flowStage: mappedStatus.flowStage,
    timestamps: {
      arrivalAt: arrivalIso,
      triageAt: prev?.timestamps.triageAt || arrivalIso,
      doctorSeenAt: doctorIso,
      diagnosticOrderAt: prev?.timestamps.diagnosticOrderAt || '',
      diagnosticResultAt: prev?.timestamps.diagnosticResultAt || '',
      consultRequestedAt: prev?.timestamps.consultRequestedAt || '',
      consultAnsweredAt: prev?.timestamps.consultAnsweredAt || '',
      decisionAt: mappedStatus.flowStage === 'COMPLETED' ? prev?.timestamps.decisionAt || nowIso : prev?.timestamps.decisionAt || '',
      departureAt: mappedStatus.flowStage === 'COMPLETED' ? prev?.timestamps.departureAt || nowIso : '',
    },
    supportServices: prev?.supportServices || {
      lab: { status: 'NONE', note: '', updatedAt: '' },
      radiology: { status: 'NONE', note: '', updatedAt: '' },
      pharmacy: { status: 'NONE', note: '', updatedAt: '' },
      specialistConsult: {
        status: rec.dpjpObgyn ? 'IN_PROGRESS' : 'NONE',
        specialistName: rec.dpjpObgyn || '',
        note: rec.kasusPebEklamsia === 'Ya' ? 'Kasus PEB/Eklamsia (Protokol MgSO4)' : '',
        updatedAt: rec.dpjpObgyn ? nowIso : '',
      },
    },
    disposition: mappedStatus.disposition,
    targetWard: mappedStatus.targetWard,
    bottleneckReason: prev?.bottleneckReason || '',
    notes: mergedNotes || prev?.notes || '',
    updatedAt: nowIso,
  };

  if (rec.dpjpObgyn && updated.supportServices.specialistConsult.status === 'NONE') {
    updated.supportServices.specialistConsult.specialistName = rec.dpjpObgyn;
  }

  rec.linkedIgdId = updated.id;

  if (idx >= 0) igd.patients[idx] = updated;
  else igd.patients.unshift(updated);

  return { synced: true, igdId: updated.id };
}

export function syncDeleteFromPonekToIgd(idPonek: string, igd: IgdStateBundle): boolean {
  const idx = igd.patients.findIndex((p) => p.linkedPonekId === idPonek);
  if (idx < 0) return false;
  igd.patients.splice(idx, 1);
  return true;
}

export function syncDeleteFromIgdToPonek(igdPatient: IgdPatient, pState: PonekStateBundle): boolean {
  const idx = pState.ponekTrx.findIndex(
    (p) => (igdPatient.linkedPonekId && p.idPonek === igdPatient.linkedPonekId) || p.linkedIgdId === igdPatient.id
  );
  if (idx < 0) return false;
  const bed = pState.ponekTrx[idx].kodeBedPonek;
  pState.ponekTrx.splice(idx, 1);
  if (bed && isPonekBedCode(bed)) {
    setPonekBedInternal(pState, bed, 'READY', '');
  }
  return true;
}

/**
 * Reconciles 1 PONEK bed (PNK-01) and active OBSERVASI records between IGD and PONEK & VK.
 * Idempotent: safe to run on bootstrap, reset, or cleanup.
 */
export function reconcilePonekAndIgdStates(igd: IgdStateBundle, pState: PonekStateBundle): boolean {
  let changed = ensureStandardPonekBedsInIgd(igd.beds);

  const activePonekList = pState.ponekTrx.filter((p) => p.statusKunjungan === 'OBSERVASI');
  const activePonekIds = new Set(activePonekList.map((p) => p.idPonek));

  // 1. Link any existing active IGD Zona PONEK patient matching same bed or MR number before creating new rows
  for (const igdPat of igd.patients) {
    if (igdPat.zone !== 'PONEK' || igdPat.flowStage === 'COMPLETED') continue;
    if (igdPat.linkedPonekId && activePonekIds.has(igdPat.linkedPonekId)) continue;

    const byBed = activePonekList.find(
      (p) =>
        isPonekBedCode(p.kodeBedPonek) &&
        p.kodeBedPonek.toUpperCase() === igdPat.bedNumber.toUpperCase() &&
        !p.linkedIgdId
    );
    const byMr = !byBed
      ? activePonekList.find((p) => p.noRm && p.noRm === igdPat.mrNumber && !p.linkedIgdId)
      : undefined;

    const match = byBed || byMr;
    if (match) {
      igdPat.linkedPonekId = match.idPonek;
      match.linkedIgdId = igdPat.id;
      syncPonekRecordToIgd(match, igd);
      changed = true;
    } else if (!igdPat.linkedPonekId) {
      // Push standalone legacy active IGD PONEK patient into PONEK module
      const res = syncIgdPatientToPonek(igdPat, pState, 'Rekonsiliasi Sistem', 'PONEK', igdPat.bedNumber);
      if (res.synced) changed = true;
    }
  }

  // 2. Ensure every active OBSERVASI PONEK record is present in IGD Zona PONEK
  for (const pRec of activePonekList) {
    const exists = igd.patients.some(
      (i) => (pRec.linkedIgdId && i.id === pRec.linkedIgdId) || i.linkedPonekId === pRec.idPonek
    );
    if (!exists) {
      syncPonekRecordToIgd(pRec, igd);
      changed = true;
    }
  }

  // 3. Close any IGD Zona PONEK patient whose linked PONEK record is no longer OBSERVASI
  for (const igdPat of igd.patients) {
    if (igdPat.zone === 'PONEK' && igdPat.flowStage !== 'COMPLETED' && igdPat.linkedPonekId) {
      const rec = pState.ponekTrx.find((p) => p.idPonek === igdPat.linkedPonekId);
      if (rec && rec.statusKunjungan !== 'OBSERVASI') {
        syncPonekRecordToIgd(rec, igd);
        changed = true;
      }
    }
  }

  return changed;
}
