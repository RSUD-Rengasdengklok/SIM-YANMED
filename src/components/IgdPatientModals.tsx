import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  FlaskConical,
  Pill,
  Scan,
  Stethoscope,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  DoctorMasterItem,
  IgdBed,
  IgdDisposition,
  IgdFlowStage,
  IgdPatient,
  IgdStaff,
  IgdSupportStatus,
  IgdTargetWard,
  IgdTriageLevel,
  IgdZoneCode,
} from '../shared/types';
import {
  formatIgdDurationHM,
  formatIgdTimeWIB,
  getIgdBoardingMs,
  getIgdLosMs,
  IGD_ARRIVAL_MODES,
  IGD_BOTTLENECK_OPTIONS,
  IGD_FLOW_STAGES,
  IGD_TARGET_WARDS,
  IGD_TRIAGE_LEVELS,
  IGD_ZONES,
} from '../shared/igd';
import { IcdAutocomplete } from './IcdAutocomplete';

function triageBadgeClass(t: IgdTriageLevel) {
  if (t === 'MERAH') return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';
  if (t === 'KUNING') return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30';
  if (t === 'HIJAU') return 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30';
  return 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30';
}

const SUPPORT_STATUS_OPTIONS: Array<{ value: IgdSupportStatus; label: string }> = [
  { value: 'NONE', label: 'Belum Order' },
  { value: 'ORDERED', label: 'Dipesan' },
  { value: 'IN_PROGRESS', label: 'Diproses' },
  { value: 'COMPLETED', label: 'Selesai' },
];

interface IgdNewPatientModalProps {
  open: boolean;
  beds: IgdBed[];
  staff: IgdStaff[];
  occupiedBedSet: Set<string>;
  defaultZone?: IgdZoneCode | 'ALL';
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: Partial<IgdPatient>) => Promise<void>;
}

export function IgdNewPatientModal({
  open,
  beds,
  staff,
  occupiedBedSet,
  defaultZone = 'ALL',
  submitting,
  onClose,
  onSubmit,
}: IgdNewPatientModalProps) {
  const activeDoctors = useMemo(
    () => staff.filter((s) => s.status === 'AKTIF' && s.category === 'DOKTER_IGD'),
    [staff]
  );
  const activeNurses = useMemo(
    () => staff.filter((s) => s.status === 'AKTIF' && (s.category === 'PERAWAT_IGD' || s.category === 'BIDAN_PONEK')),
    [staff]
  );

  const initialZone: IgdZoneCode = defaultZone === 'PONEK' ? 'PONEK' : 'KUNING_MEDIK';
  const [mrNumber, setMrNumber] = useState('');
  const [name, setName] = useState('');
  const [age, setAge] = useState('35');
  const [gender, setGender] = useState<'L' | 'P'>(initialZone === 'PONEK' ? 'P' : 'L');
  const [arrivalMode, setArrivalMode] = useState(IGD_ARRIVAL_MODES[0]);
  const [triage, setTriage] = useState<IgdTriageLevel>(initialZone === 'PONEK' ? 'MERAH' : 'KUNING');
  const [zone, setZone] = useState<IgdZoneCode>(initialZone);
  const [bedNumber, setBedNumber] = useState('');
  const [doctorInCharge, setDoctorInCharge] = useState('');
  const [nurseInCharge, setNurseInCharge] = useState('');
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [kodeIcd10, setKodeIcd10] = useState('');
  const [workingDiagnosis, setWorkingDiagnosis] = useState('');
  const [notes, setNotes] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!open) return;
    const z: IgdZoneCode = defaultZone === 'PONEK' ? 'PONEK' : 'KUNING_MEDIK';
    setZone(z);
    setGender(z === 'PONEK' ? 'P' : 'L');
    setTriage(z === 'PONEK' ? 'MERAH' : 'KUNING');
    setMrNumber('');
    setName('');
    setAge('35');
    setArrivalMode(IGD_ARRIVAL_MODES[0]);
    const freeBed = beds.find((b) => b.zone === z && !occupiedBedSet.has(b.bedNumber.toUpperCase()));
    setBedNumber(freeBed?.bedNumber || '');
    setDoctorInCharge(activeDoctors[0]?.fullName || '');
    setNurseInCharge(
      (z === 'PONEK'
        ? activeNurses.find((n) => n.category === 'BIDAN_PONEK')?.fullName
        : activeNurses[0]?.fullName) || ''
    );
    setChiefComplaint('');
    setKodeIcd10('');
    setWorkingDiagnosis('');
    setNotes('');
    setErr('');
  }, [open, defaultZone, beds, occupiedBedSet, activeDoctors, activeNurses]);

  const zoneBeds = useMemo(() => beds.filter((b) => b.zone === zone), [beds, zone]);

  if (!open) return null;

  const handleZoneChange = (nextZone: IgdZoneCode) => {
    setZone(nextZone);
    const free = beds.find((b) => b.zone === nextZone && !occupiedBedSet.has(b.bedNumber.toUpperCase()));
    setBedNumber(free?.bedNumber || '');
    if (nextZone === 'PONEK') {
      setGender('P');
      const bidan = activeNurses.find((n) => n.category === 'BIDAN_PONEK');
      if (bidan) setNurseInCharge(bidan.fullName);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!mrNumber.trim() || !name.trim()) {
      setErr('No. RM dan Nama Lengkap pasien wajib diisi.');
      return;
    }
    if (bedNumber && occupiedBedSet.has(bedNumber.toUpperCase())) {
      setErr(`Bed ${bedNumber} sedang ditempati pasien aktif. Pilih bed kosong.`);
      return;
    }
    const nowIso = new Date().toISOString();
    try {
      await onSubmit({
        mrNumber: mrNumber.trim().toUpperCase(),
        name: name.trim(),
        age: Math.max(0, Math.min(130, Number(age) || 0)),
        gender,
        arrivalMode,
        triage,
        zone,
        bedNumber: bedNumber || 'TRIASE',
        doctorInCharge,
        nurseInCharge,
        chiefComplaint: chiefComplaint.trim(),
        kodeIcd10: kodeIcd10.trim(),
        workingDiagnosis: workingDiagnosis.trim(),
        notes: notes.trim(),
        flowStage: 'TRIAGED',
        disposition: 'PENDING',
        timestamps: {
          arrivalAt: nowIso,
          triageAt: nowIso,
          doctorSeenAt: '',
          diagnosticOrderAt: '',
          diagnosticResultAt: '',
          consultRequestedAt: '',
          consultAnsweredAt: '',
          decisionAt: '',
          departureAt: '',
        },
      });
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal menyimpan registrasi pasien.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-emerald-900/60 dark:bg-[#0B1F16]">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-emerald-900/60">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Registrasi Pasien Baru IGD & PONEK</h3>
            <p className="text-xs text-slate-500 dark:text-emerald-200/70">Timestamp kedatangan & triase tercatat otomatis dalam waktu WIB.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-emerald-200/70 dark:hover:bg-emerald-900/50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto px-6 py-5">
          {err && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {err}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">No. RM *</label>
              <input
                value={mrNumber}
                onChange={(e) => setMrNumber(e.target.value)}
                placeholder="RM-260901"
                required
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Nama Lengkap Pasien *</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Tn. / Ny. / An. ..."
                required
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Usia (Thn)</label>
              <input
                type="number"
                min={0}
                max={130}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Jenis Kelamin</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value === 'P' ? 'P' : 'L')}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
              >
                <option value="L">Laki-laki (L)</option>
                <option value="P">Perempuan (P)</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Cara Datang</label>
              <select
                value={arrivalMode}
                onChange={(e) => setArrivalMode(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
              >
                {IGD_ARRIVAL_MODES.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Triase</label>
              <select
                value={triage}
                onChange={(e) => setTriage(e.target.value as IgdTriageLevel)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
              >
                {IGD_TRIAGE_LEVELS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Zona Perawatan</label>
              <select
                value={zone}
                onChange={(e) => handleZoneChange(e.target.value as IgdZoneCode)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
              >
                {IGD_ZONES.map((z) => (
                  <option key={z.key} value={z.key}>{z.shortLabel}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Nomor Bed</label>
              <select
                value={bedNumber}
                onChange={(e) => setBedNumber(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
              >
                <option value="">Antre / Triase</option>
                {zoneBeds.map((b) => {
                  const occ = occupiedBedSet.has(b.bedNumber.toUpperCase());
                  return (
                    <option key={b.bedNumber} value={b.bedNumber} disabled={occ}>
                      {b.bedNumber} — {b.capacityType} {occ ? '(Terisi)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Dokter Jaga IGD</label>
              <select
                value={doctorInCharge}
                onChange={(e) => setDoctorInCharge(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
              >
                <option value="">— Pilih Dokter Jaga —</option>
                {activeDoctors.map((d) => (
                  <option key={d.staffId} value={d.fullName}>{d.fullName}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Perawat IGD / Bidan PONEK</label>
              <select
                value={nurseInCharge}
                onChange={(e) => setNurseInCharge(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
              >
                <option value="">— Pilih Perawat / Bidan —</option>
                {activeNurses.map((n) => (
                  <option key={n.staffId} value={n.fullName}>
                    {n.fullName} ({n.category === 'BIDAN_PONEK' ? 'Bidan' : 'Perawat'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Keluhan Utama</label>
            <input
              value={chiefComplaint}
              onChange={(e) => setChiefComplaint(e.target.value)}
              placeholder="Nyeri dada, sesak napas, rujukan eklamsia, dsb."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <IcdAutocomplete
                kind="icd10"
                label="Kode Diagnosis ICD-10 (Resmi 2010)"
                valueCode={kodeIcd10}
                valueDisplay={workingDiagnosis}
                onSelect={(entry) => {
                  setKodeIcd10(entry.code);
                  setWorkingDiagnosis(entry.display);
                }}
                onClear={() => setKodeIcd10('')}
                placeholder="Cari kode atau nama diagnosis..."
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Diagnosis Kerja</label>
              <input
                value={workingDiagnosis}
                onChange={(e) => setWorkingDiagnosis(e.target.value)}
                placeholder="Terisi otomatis dari ICD-10 atau ketik manual"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Catatan Klinis / Triase</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Tanda vital singkat atau instruksi stabilisasi awal..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4 dark:border-emerald-900/60">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-emerald-800 dark:text-emerald-100 dark:hover:bg-emerald-900/40"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[#15803D] px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#166534] disabled:opacity-60"
            >
              {submitting ? 'Menyimpan...' : 'Daftarkan Pasien'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface IgdPatientDrawerProps {
  patient: IgdPatient | null;
  beds: IgdBed[];
  staff: IgdStaff[];
  officialDoctors: DoctorMasterItem[];
  occupiedByOtherBedMap: Map<string, string>;
  canWrite: boolean;
  canDelete: boolean;
  submitting: boolean;
  nowMs: number;
  onClose: () => void;
  onSave: (id: string, patch: Partial<IgdPatient>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onOpenPonekDetail?: (idPonek?: string) => void;
}

export function IgdPatientDrawer({
  patient,
  beds,
  staff,
  officialDoctors,
  occupiedByOtherBedMap,
  canWrite,
  canDelete,
  submitting,
  nowMs,
  onClose,
  onSave,
  onDelete,
  onOpenPonekDetail,
}: IgdPatientDrawerProps) {
  const [draft, setDraft] = useState<IgdPatient | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    setDraft(patient ? structuredClone(patient) : null);
    setConfirmDelete(false);
    setErr('');
  }, [patient]);

  const activeDoctors = useMemo(
    () => staff.filter((s) => s.status === 'AKTIF' && s.category === 'DOKTER_IGD'),
    [staff]
  );
  const activeNurses = useMemo(
    () => staff.filter((s) => s.status === 'AKTIF' && (s.category === 'PERAWAT_IGD' || s.category === 'BIDAN_PONEK')),
    [staff]
  );
  const specialistOptions = useMemo(
    () => officialDoctors.filter((d) => d.statusAktif !== false),
    [officialDoctors]
  );

  if (!patient || !draft) return null;

  const zoneBeds = beds.filter((b) => b.zone === draft.zone);
  const losMs = getIgdLosMs(draft, nowMs);
  const boardingMs = getIgdBoardingMs(draft, nowMs);

  const setStageWithTimestamp = (nextStage: IgdFlowStage) => {
    const nowIso = new Date().toISOString();
    const ts = { ...draft.timestamps };
    if (nextStage === 'TRIAGED' && !ts.triageAt) ts.triageAt = nowIso;
    if (nextStage === 'DOCTOR_ASSESSMENT' && !ts.doctorSeenAt) ts.doctorSeenAt = nowIso;
    if (nextStage === 'DIAGNOSTIC_AND_CONSULT' && !ts.diagnosticOrderAt) ts.diagnosticOrderAt = nowIso;
    if (nextStage === 'DECISION_MADE' && !ts.decisionAt) ts.decisionAt = nowIso;
    if (nextStage === 'BOARDING_ADMISSION' && !ts.decisionAt) ts.decisionAt = nowIso;
    if (nextStage === 'COMPLETED' && !ts.departureAt) ts.departureAt = nowIso;
    setDraft({
      ...draft,
      flowStage: nextStage,
      timestamps: ts,
      disposition:
        nextStage === 'BOARDING_ADMISSION' && draft.disposition === 'PENDING'
          ? 'RAWAT_INAP'
          : draft.disposition,
    });
  };

  const updateSupport = (
    key: 'lab' | 'radiology' | 'pharmacy',
    patch: Partial<{ status: IgdSupportStatus; note: string }>
  ) => {
    const nowIso = new Date().toISOString();
    const prev = draft.supportServices[key];
    const nextItem = {
      ...prev,
      ...patch,
      updatedAt: patch.status !== undefined || patch.note !== undefined ? nowIso : prev.updatedAt,
    };
    const ts = { ...draft.timestamps };
    if ((key === 'lab' || key === 'radiology') && patch.status === 'ORDERED' && !ts.diagnosticOrderAt) {
      ts.diagnosticOrderAt = nowIso;
    }
    if ((key === 'lab' || key === 'radiology') && patch.status === 'COMPLETED') {
      ts.diagnosticResultAt = nowIso;
    }
    setDraft({
      ...draft,
      timestamps: ts,
      supportServices: { ...draft.supportServices, [key]: nextItem },
    });
  };

  const updateConsult = (patch: Partial<{ status: IgdSupportStatus; specialistName: string; note: string }>) => {
    const nowIso = new Date().toISOString();
    const prev = draft.supportServices.specialistConsult;
    const ts = { ...draft.timestamps };
    if ((patch.status === 'ORDERED' || patch.status === 'IN_PROGRESS') && !ts.consultRequestedAt) {
      ts.consultRequestedAt = nowIso;
    }
    if (patch.status === 'COMPLETED') {
      ts.consultAnsweredAt = nowIso;
    }
    setDraft({
      ...draft,
      timestamps: ts,
      supportServices: {
        ...draft.supportServices,
        specialistConsult: { ...prev, ...patch, updatedAt: nowIso },
      },
    });
  };

  const handleSave = async () => {
    setErr('');
    if (
      draft.flowStage !== 'COMPLETED' &&
      draft.bedNumber &&
      draft.bedNumber !== 'TRIASE' &&
      occupiedByOtherBedMap.has(draft.bedNumber.toUpperCase())
    ) {
      setErr(`Bed ${draft.bedNumber} sedang ditempati ${occupiedByOtherBedMap.get(draft.bedNumber.toUpperCase())}.`);
      return;
    }
    try {
      await onSave(draft.id, draft);
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal menyimpan perubahan pasien.');
    }
  };

  const handleDelete = async () => {
    try {
      await onDelete(draft.id);
      setConfirmDelete(false);
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal menghapus data pasien.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/55 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-emerald-900/60 dark:bg-[#0B1F16]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-emerald-900/60">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300">{draft.id}</span>
              <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${triageBadgeClass(draft.triage)}`}>
                {draft.triage}
              </span>
              <span className="font-mono text-xs text-slate-500 dark:text-emerald-200/70">{draft.mrNumber}</span>
            </div>
            <h3 className="mt-1 truncate text-lg font-extrabold text-slate-900 dark:text-white">{draft.name}</h3>
            <p className="text-xs text-slate-500 dark:text-emerald-200/70">
              {draft.age} thn · {draft.gender === 'P' ? 'Perempuan' : 'Laki-laki'} · Bed <span className="font-mono font-semibold">{draft.bedNumber}</span> · LOS <span className="font-mono font-semibold tabular-nums">{formatIgdDurationHM(losMs)}</span>
              {boardingMs > 0 ? <> · Boarding <span className="font-mono font-semibold tabular-nums text-amber-700 dark:text-amber-300">{formatIgdDurationHM(boardingMs)}</span></> : null}
            </p>
            {draft.zone === 'PONEK' && (
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                <span className="text-emerald-700 dark:text-emerald-300">
                  Tersinkron PONEK &amp; VK{draft.linkedPonekId ? ` · ${draft.linkedPonekId}` : ''}
                </span>
                {onOpenPonekDetail && (
                  <button
                    type="button"
                    onClick={() => onOpenPonekDetail(draft.linkedPonekId)}
                    className="cursor-pointer font-bold text-emerald-700 hover:underline dark:text-emerald-300"
                  >
                    Detail PONEK →
                  </button>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-emerald-200/70 dark:hover:bg-emerald-900/50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {err && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {err}
            </div>
          )}

          {/* Stage Selector */}
          <section>
            <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-emerald-200/70">
              <Activity className="h-3.5 w-3.5" /> Tahap Alur Layanan IGD
            </h4>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {IGD_FLOW_STAGES.map((st) => {
                const active = draft.flowStage === st.key;
                return (
                  <button
                    key={st.key}
                    type="button"
                    disabled={!canWrite}
                    onClick={() => setStageWithTimestamp(st.key)}
                    className={`rounded-xl border px-2.5 py-2 text-left text-[11px] font-semibold transition ${
                      active
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-400 dark:border-emerald-900/60 dark:bg-[#071A11] dark:text-emerald-100'
                    }`}
                  >
                    <span className="block font-mono text-[10px] opacity-80">Tahap {st.step}</span>
                    {st.label}
                  </button>
                );
              })}
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-[11px] sm:grid-cols-4 dark:border-emerald-900/50 dark:bg-[#071A11]/60">
              <div>
                <span className="block text-slate-500 dark:text-emerald-200/60">Datang</span>
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">{formatIgdTimeWIB(draft.timestamps.arrivalAt)}</span>
              </div>
              <div>
                <span className="block text-slate-500 dark:text-emerald-200/60">Triase</span>
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">{formatIgdTimeWIB(draft.timestamps.triageAt)}</span>
              </div>
              <div>
                <span className="block text-slate-500 dark:text-emerald-200/60">Dokter</span>
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">{formatIgdTimeWIB(draft.timestamps.doctorSeenAt)}</span>
              </div>
              <div>
                <span className="block text-slate-500 dark:text-emerald-200/60">Order Penunjang</span>
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">{formatIgdTimeWIB(draft.timestamps.diagnosticOrderAt)}</span>
              </div>
              <div>
                <span className="block text-slate-500 dark:text-emerald-200/60">Hasil Penunjang</span>
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">{formatIgdTimeWIB(draft.timestamps.diagnosticResultAt)}</span>
              </div>
              <div>
                <span className="block text-slate-500 dark:text-emerald-200/60">Jawab Konsul</span>
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">{formatIgdTimeWIB(draft.timestamps.consultAnsweredAt)}</span>
              </div>
              <div>
                <span className="block text-slate-500 dark:text-emerald-200/60">Disposisi</span>
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">{formatIgdTimeWIB(draft.timestamps.decisionAt)}</span>
              </div>
              <div>
                <span className="block text-slate-500 dark:text-emerald-200/60">Keluar IGD</span>
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">{formatIgdTimeWIB(draft.timestamps.departureAt)}</span>
              </div>
            </div>
          </section>

          {/* 4 Pillar Support */}
          <section className="space-y-2.5">
            <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-emerald-200/70">
              <Clock className="h-3.5 w-3.5" /> 4 Pilar Penunjang & Konsul DPJP
            </h4>

            {(
              [
                { key: 'lab', title: 'Laboratorium', Icon: FlaskConical },
                { key: 'radiology', title: 'Radiologi', Icon: Scan },
                { key: 'pharmacy', title: 'Farmasi / Terapi', Icon: Pill },
              ] as const
            ).map(({ key, title, Icon }) => {
              const item = draft.supportServices[key];
              return (
                <div key={key} className="rounded-xl border border-slate-200 p-3 dark:border-emerald-900/60 dark:bg-[#071A11]/50">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-emerald-100">
                      <Icon className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" /> {title}
                    </span>
                    <span className="font-mono text-[10px] text-slate-500 dark:text-emerald-200/60">
                      Update: {formatIgdTimeWIB(item.updatedAt)}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <select
                      disabled={!canWrite}
                      value={item.status}
                      onChange={(e) => updateSupport(key, { status: e.target.value as IgdSupportStatus })}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:border-emerald-800 dark:bg-[#0B1F16] dark:text-white"
                    >
                      {SUPPORT_STATUS_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                    <input
                      disabled={!canWrite}
                      value={item.note}
                      onChange={(e) => updateSupport(key, { note: e.target.value })}
                      placeholder="Catatan hasil / instruksi..."
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 sm:col-span-2 dark:border-emerald-800 dark:bg-[#0B1F16] dark:text-white"
                    />
                  </div>
                </div>
              );
            })}

            {/* Specialist Consult using 23 Official Doctors */}
            <div className="rounded-xl border border-slate-200 p-3 dark:border-emerald-900/60 dark:bg-[#071A11]/50">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-emerald-100">
                  <Stethoscope className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" /> Konsul DPJP Spesialis (23 Dokter Resmi RSUD)
                </span>
                <span className="font-mono text-[10px] text-slate-500 dark:text-emerald-200/60">
                  Update: {formatIgdTimeWIB(draft.supportServices.specialistConsult.updatedAt)}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <select
                  disabled={!canWrite}
                  value={draft.supportServices.specialistConsult.status}
                  onChange={(e) => updateConsult({ status: e.target.value as IgdSupportStatus })}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:border-emerald-800 dark:bg-[#0B1F16] dark:text-white"
                >
                  {SUPPORT_STATUS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
                <select
                  disabled={!canWrite}
                  value={draft.supportServices.specialistConsult.specialistName}
                  onChange={(e) => updateConsult({ specialistName: e.target.value })}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-emerald-800 dark:bg-[#0B1F16] dark:text-white"
                >
                  <option value="">— Pilih DPJP Resmi RSUD —</option>
                  {specialistOptions.map((doc) => (
                    <option key={doc.id} value={doc.nama}>
                      {doc.nama} — {doc.spesialisasi}
                    </option>
                  ))}
                </select>
                <input
                  disabled={!canWrite}
                  value={draft.supportServices.specialistConsult.note}
                  onChange={(e) => updateConsult({ note: e.target.value })}
                  placeholder="Jawaban / rekomendasi DPJP..."
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 sm:col-span-2 dark:border-emerald-800 dark:bg-[#0B1F16] dark:text-white"
                />
              </div>
            </div>
          </section>

          {/* Placement & Team */}
          <section className="space-y-3">
            <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-emerald-200/70">
              <UserCheck className="h-3.5 w-3.5" /> Penempatan, Tim PJ & Disposisi
            </h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Triase</label>
                <select
                  disabled={!canWrite}
                  value={draft.triage}
                  onChange={(e) => setDraft({ ...draft, triage: e.target.value as IgdTriageLevel })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
                >
                  {IGD_TRIAGE_LEVELS.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Zona</label>
                <select
                  disabled={!canWrite}
                  value={draft.zone}
                  onChange={(e) => {
                    const nextZone = e.target.value as IgdZoneCode;
                    const firstFree = beds.find(
                      (b) => b.zone === nextZone && !occupiedByOtherBedMap.has(b.bedNumber.toUpperCase())
                    );
                    setDraft({ ...draft, zone: nextZone, bedNumber: firstFree?.bedNumber || draft.bedNumber });
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
                >
                  {IGD_ZONES.map((z) => <option key={z.key} value={z.key}>{z.shortLabel}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Bed</label>
                <select
                  disabled={!canWrite}
                  value={draft.bedNumber}
                  onChange={(e) => setDraft({ ...draft, bedNumber: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
                >
                  <option value="TRIASE">TRIASE</option>
                  {zoneBeds.map((b) => {
                    const occName = occupiedByOtherBedMap.get(b.bedNumber.toUpperCase());
                    return (
                      <option key={b.bedNumber} value={b.bedNumber} disabled={Boolean(occName)}>
                        {b.bedNumber} {occName ? `(Terisi: ${occName})` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Dokter Jaga IGD</label>
                <select
                  disabled={!canWrite}
                  value={draft.doctorInCharge}
                  onChange={(e) => setDraft({ ...draft, doctorInCharge: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
                >
                  <option value="">— Pilih —</option>
                  {activeDoctors.map((d) => <option key={d.staffId} value={d.fullName}>{d.fullName}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Perawat / Bidan PJ</label>
                <select
                  disabled={!canWrite}
                  value={draft.nurseInCharge}
                  onChange={(e) => setDraft({ ...draft, nurseInCharge: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
                >
                  <option value="">— Pilih —</option>
                  {activeNurses.map((n) => <option key={n.staffId} value={n.fullName}>{n.fullName}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Disposisi</label>
                <select
                  disabled={!canWrite}
                  value={draft.disposition}
                  onChange={(e) => setDraft({ ...draft, disposition: e.target.value as IgdDisposition })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
                >
                  <option value="PENDING">Observasi / Belum Diputus</option>
                  <option value="RAWAT_INAP">Rawat Inap</option>
                  <option value="PULANG">Pulang</option>
                  <option value="RUJUK">Rujuk SISRUTE</option>
                  <option value="MENINGGAL">Meninggal</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Ruang Tujuan</label>
                <select
                  disabled={!canWrite}
                  value={draft.targetWard}
                  onChange={(e) => setDraft({ ...draft, targetWard: e.target.value as IgdTargetWard })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
                >
                  {IGD_TARGET_WARDS.map((w) => <option key={w.key || 'empty'} value={w.key}>{w.label}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Kendala / Bottleneck</label>
                <select
                  disabled={!canWrite}
                  value={draft.bottleneckReason}
                  onChange={(e) => setDraft({ ...draft, bottleneckReason: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
                >
                  <option value="">Tidak Ada Kendala</option>
                  {IGD_BOTTLENECK_OPTIONS.filter(Boolean).map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                </select>
              </div>
            </div>
          </section>

          {/* Diagnosis & ICD-10 */}
          <section className="space-y-3">
            <IcdAutocomplete
              kind="icd10"
              label="Kode Diagnosis ICD-10 (Resmi 2010)"
              valueCode={draft.kodeIcd10 || ''}
              valueDisplay={draft.workingDiagnosis}
              disabled={!canWrite}
              onSelect={(entry) =>
                setDraft({ ...draft, kodeIcd10: entry.code, workingDiagnosis: entry.display })
              }
              onClear={() => setDraft({ ...draft, kodeIcd10: '' })}
            />
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Diagnosis Kerja</label>
              <input
                disabled={!canWrite}
                value={draft.workingDiagnosis}
                onChange={(e) => setDraft({ ...draft, workingDiagnosis: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Keluhan Utama</label>
              <input
                disabled={!canWrite}
                value={draft.chiefComplaint}
                onChange={(e) => setDraft({ ...draft, chiefComplaint: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Catatan Klinis / Operan</label>
              <textarea
                rows={2}
                disabled={!canWrite}
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
              />
            </div>
          </section>

          {confirmDelete && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5">
              <p className="text-xs font-semibold text-rose-800 dark:text-rose-200">
                Hapus permanen data pasien <strong>{draft.name}</strong> ({draft.id})? Tindakan ini tercatat pada log audit.
              </p>
              <div className="mt-2.5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-emerald-800 dark:bg-[#0B1F16] dark:text-emerald-100"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleDelete}
                  className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
                >
                  Ya, Hapus Data
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-slate-200 px-5 py-3.5 dark:border-emerald-900/60">
          <div>
            {canDelete && !confirmDelete && (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-500/10 dark:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" /> Hapus
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-emerald-800 dark:text-emerald-100 dark:hover:bg-emerald-900/40"
            >
              Tutup
            </button>
            {canWrite && (
              <button
                type="button"
                disabled={submitting}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#166534] disabled:opacity-60"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {submitting ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
