import { useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  MonitorPlay,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  enrichIbsOperation,
  getIbsWibToday,
  IBS_OP_STATUSES,
  IBS_ROOM_STATUSES,
  IBS_SHIFTS,
  type IbsKamarOk,
  type IbsOperation,
  type IbsOpStatus,
  type IbsRefItem,
  type IbsRoomStatus,
  type IbsShift,
  type IbsTargets,
  type IbsTindakanMaster,
} from '../shared/ibs';

interface IbsLiveOkPanelProps {
  kamarOk: IbsKamarOk[];
  operations: IbsOperation[];
  tindakan: IbsTindakanMaster[];
  referensi: IbsRefItem[];
  targets: IbsTargets;
  canWrite: boolean;
  canDelete: boolean;
  onOpenTvDisplay: () => void;
  onSaveOperation: (op: IbsOperation, isEdit: boolean) => Promise<void>;
  onQuickPhase: (idOperasi: string, patch: Partial<IbsOperation>) => Promise<void>;
  onDeleteOperation: (idOperasi: string) => Promise<void>;
  onUpdateRoomStatus: (kodeOk: string, statusSaatIni: IbsRoomStatus) => Promise<void>;
}

const ROOM_STYLE: Record<IbsRoomStatus, { label: string; cls: string }> = {
  READY: { label: 'READY', cls: 'bg-emerald-50 text-[#15803D] border-emerald-200 dark:bg-emerald-950/50 dark:text-[#34D399] dark:border-emerald-900' },
  SEDANG_OPERASI: { label: 'SEDANG OPERASI', cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900' },
  STERILISASI: { label: 'STERILISASI', cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900' },
  MAINTENANCE: { label: 'MAINTENANCE', cls: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700' },
};

const STATUS_TEXT: Record<IbsOpStatus, string> = {
  Terjadwal: 'text-sky-700 dark:text-sky-400',
  Holding: 'text-amber-700 dark:text-amber-400',
  Berlangsung: 'text-rose-600 dark:text-rose-400',
  PACU: 'text-indigo-600 dark:text-indigo-400',
  Selesai: 'text-[#15803D] dark:text-[#34D399]',
  Ditunda: 'text-amber-600 dark:text-amber-400',
  Dibatalkan: 'text-[#55695E] dark:text-[#9BB2A5]',
};

function makeBlankOp(kamarOk: IbsKamarOk[], refs: IbsRefItem[], defaultDate: string): IbsOperation {
  const activeRooms = kamarOk.filter((r) => r.aktif);
  const firstRef = (kat: IbsRefItem['kategori'], fb: string) =>
    refs.find((r) => r.kategori === kat)?.nilai || fb;
  return {
    idOperasi: '',
    timestampInput: new Date().toISOString(),
    tglDaftarRencana: defaultDate,
    tglOperasi: defaultDate,
    periodeBulan: Number(defaultDate.split('-')[1]) || 1,
    periodeTriwulan: 1,
    tahun: Number(defaultDate.split('-')[0]) || 2026,
    shiftPelaksanaan: 'Pagi (07:45-15:45)',
    petugasInput: '',
    noRm: '',
    namaPasien: '',
    nik: '',
    jenisKelamin: 'P',
    tanggalLahir: '',
    usiaThn: 0,
    kategoriUsia: 'Dewasa (18-59 thn)',
    ruanganAsal: firstRef('RUANGAN_ASAL', 'VK'),
    caraBayar: firstRef('CARA_BAYAR', 'BPJS Kesehatan'),
    kamarOk: activeRooms[0]?.kodeOk || 'OK-1',
    ksmSmf: firstRef('KSM', 'Bedah Kebidanan'),
    sifatOperasi: firstRef('SIFAT_OPERASI', 'Elektif'),
    isScEmergensiKat1: false,
    statusInfeksi: 'Non-Infeksius',
    klasifikasiLuka: firstRef('KLASIFIKASI_LUKA', 'Operasi Bersih Tercemar'),
    golonganOperasi: firstRef('GOLONGAN_OPERASI', 'Operasi Besar'),
    jenisAnestesi: firstRef('JENIS_ANESTESI', 'Anestesi Regional'),
    dokterOperator: firstRef('DOKTER_OPERATOR', ''),
    dokterAnestesi: firstRef('DOKTER_ANESTESI', ''),
    dokterAnakStandby: '-',
    perawatInstrumen: firstRef('SDM_IBS', ''),
    perawatSirkuler: '',
    penataAnestesi: 'Zulia Nurfauziah, S.Tr.Kes',
    kodeIcd10: '',
    diagnosisPreOp: '',
    diagnosisPostOp: '',
    kesesuaianDiagPrePost: 'Belum Diisi',
    namaTindakanOperasi: '',
    pemeriksaanPa: false,
    jamJadwalRencana: '09:00',
    jamKeputusanCitoT1: '',
    jamMasukHolding: '',
    jamMasukOk: '',
    jamMulaiAnestesi: '',
    jamInsisiMulaiT2: '',
    jamSelesaiOp: '',
    jamKeluarPacu: '',
    waktuTungguElektifHari: null,
    durasiTanggapScCitoMenit: null,
    keterlambatanMulaiMenit: null,
    durasiOperasiMenit: null,
    durasiPacuMenit: null,
    statusPelaksanaan: 'Terjadwal',
    isDitundaLebih1Jam: false,
    kategoriAlasanTundaBatal: '',
    alasanDetailTundaBatal: '',
    betulPasienIdentitas: true,
    siteMarkingBetulSayatan: true,
    checklistSignIn: false,
    checklistTimeOut: false,
    checklistSignOut: false,
    statusSscLengkap: false,
    jenisSkorPacu: 'Aldrette',
    nilaiSkorPacu: '',
    ketepatanPenilaianAldrette: false,
    insidenSalahSisi: false,
    insidenSalahTindakan: false,
    insidenTertinggalInstrumen: false,
    insidenTertinggalKassaBendaAsing: false,
    komplikasiAnestesi: '',
    tujuanPascaOp: firstRef('TUJUAN_PASCA_OP', 'Ranap Fatmawati'),
    meninggalMejaOp: false,
    catatanKlinis: '',
  };
}

export function IbsLiveOkPanel({
  kamarOk,
  operations,
  tindakan,
  referensi,
  targets,
  canWrite,
  canDelete,
  onOpenTvDisplay,
  onSaveOperation,
  onQuickPhase,
  onDeleteOperation,
  onUpdateRoomStatus,
}: IbsLiveOkPanelProps) {
  const [selectedDate, setSelectedDate] = useState<string>(getIbsWibToday());
  const [formOpen, setFormOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<IbsOperation>(() => makeBlankOp(kamarOk, referensi, selectedDate));
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [phaseTarget, setPhaseTarget] = useState<IbsOperation | null>(null);
  const [phaseDraft, setPhaseDraft] = useState<Partial<IbsOperation>>({});
  const [deleteTarget, setDeleteTarget] = useState<IbsOperation | null>(null);

  const activeRooms = useMemo(() => kamarOk.filter((r) => r.aktif), [kamarOk]);
  const dailyOps = useMemo(
    () =>
      operations
        .filter((o) => o.tglOperasi === selectedDate)
        .sort((a, b) => (a.jamJadwalRencana || '23:59').localeCompare(b.jamJadwalRencana || '23:59')),
    [operations, selectedDate]
  );

  const refByKat = (kat: IbsRefItem['kategori']) => referensi.filter((r) => r.kategori === kat);
  const previewMetrics = useMemo(() => enrichIbsOperation(draft, targets), [draft, targets]);

  const openCreate = () => {
    setIsEditing(false);
    setFormError('');
    setDraft(makeBlankOp(kamarOk, referensi, selectedDate));
    setFormOpen(true);
  };

  const openEdit = (op: IbsOperation) => {
    setIsEditing(true);
    setFormError('');
    setDraft({ ...op });
    setFormOpen(true);
  };

  const openPhase = (op: IbsOperation) => {
    setPhaseTarget(op);
    setPhaseDraft({
      statusPelaksanaan: op.statusPelaksanaan,
      jamMasukHolding: op.jamMasukHolding,
      jamMasukOk: op.jamMasukOk,
      jamInsisiMulaiT2: op.jamInsisiMulaiT2,
      jamSelesaiOp: op.jamSelesaiOp,
      jamKeluarPacu: op.jamKeluarPacu,
      checklistSignIn: op.checklistSignIn,
      checklistTimeOut: op.checklistTimeOut,
      checklistSignOut: op.checklistSignOut,
      siteMarkingBetulSayatan: op.siteMarkingBetulSayatan,
      nilaiSkorPacu: op.nilaiSkorPacu,
      ketepatanPenilaianAldrette: op.ketepatanPenilaianAldrette,
      kategoriAlasanTundaBatal: op.kategoriAlasanTundaBatal,
    });
  };

  const applyPreset = (kode: string) => {
    const t = tindakan.find((x) => x.kodeTindakan === kode);
    if (!t) return;
    setDraft((prev) => ({
      ...prev,
      namaTindakanOperasi: t.namaTindakan,
      ksmSmf: t.ksmSmf,
      golonganOperasi: t.defaultGolongan,
      klasifikasiLuka: t.defaultLuka,
      kodeIcd10: t.defaultIcd10,
      diagnosisPreOp: t.defaultDiagnosis,
      isScEmergensiKat1:
        t.namaTindakan.toLowerCase().includes('sectio caesarea') &&
        prev.sifatOperasi.toLowerCase().includes('cito'),
    }));
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!draft.namaPasien.trim() || !draft.namaTindakanOperasi.trim()) {
      setFormError('Nama pasien dan nama tindakan operasi wajib diisi.');
      return;
    }
    if (
      (draft.statusPelaksanaan === 'Ditunda' || draft.statusPelaksanaan === 'Dibatalkan') &&
      !draft.kategoriAlasanTundaBatal.trim()
    ) {
      setFormError('Alasan wajib dipilih apabila status operasi Ditunda atau Dibatalkan.');
      return;
    }
    setSaving(true);
    try {
      await onSaveOperation(enrichIbsOperation(draft, targets), isEditing);
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data operasi.');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePhase = async () => {
    if (!phaseTarget) return;
    setSaving(true);
    try {
      await onQuickPhase(phaseTarget.idOperasi, phaseDraft);
      setPhaseTarget(null);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await onDeleteOperation(deleteTarget.idOperasi);
      setDeleteTarget(null);
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] bg-white dark:bg-[#0B1410] px-3 py-2 text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/30';
  const labelCls = 'block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1';

  return (
    <div className="space-y-6">
      {/* Live OK Room Cards */}
      <div className={`grid grid-cols-1 gap-4 ${activeRooms.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
        {activeRooms.map((room) => {
          const runningOp = dailyOps.find(
            (o) => o.kamarOk === room.kodeOk && o.statusPelaksanaan === 'Berlangsung'
          );
          const effectiveStatus: IbsRoomStatus = runningOp ? 'SEDANG_OPERASI' : room.statusSaatIni;
          const st = ROOM_STYLE[effectiveStatus];
          return (
            <div
              key={room.kodeOk}
              className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-extrabold font-mono text-[#0F1E17] dark:text-white">
                      {room.kodeOk}
                    </span>
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold whitespace-nowrap ${st.cls}`}>
                      {st.label}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-[#0F1E17] dark:text-white mt-1">
                    {room.namaOk}
                  </div>
                  <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
                    {room.tipeLayanan}
                  </div>
                </div>
                {canWrite && (
                  <select
                    value={effectiveStatus}
                    onChange={(e) => onUpdateRoomStatus(room.kodeOk, e.target.value as IbsRoomStatus)}
                    aria-label={`Ubah status ${room.kodeOk}`}
                    className="rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] bg-[#F6FAF7] dark:bg-[#0B1410] px-2 py-1 text-[11px] font-semibold text-[#0F1E17] dark:text-white cursor-pointer"
                  >
                    {IBS_ROOM_STATUSES.map((s) => (
                      <option key={s} value={s}>{s.replace('_', ' ')}</option>
                    ))}
                  </select>
                )}
              </div>

              {runningOp ? (
                <div className="pt-3 border-t border-[#EDF3EE] dark:border-[#192A22] flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#0F1E17] dark:text-white truncate">
                      {runningOp.namaPasien} · <span className="font-mono">{runningOp.noRm}</span>
                    </div>
                    <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] truncate">
                      {runningOp.ksmSmf} · Insisi {runningOp.jamInsisiMulaiT2 || '-'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openPhase(runningOp)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#15803D] text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer hover:bg-[#116931]"
                  >
                    Fase
                  </button>
                </div>
              ) : (
                <div className="pt-3 border-t border-[#EDF3EE] dark:border-[#192A22] text-xs text-[#55695E] dark:text-[#9BB2A5]">
                  {room.catatan || 'Tidak ada operasi aktif saat ini.'}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Daily Schedule Toolbar */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">Rencana & Pelaksanaan Harian</h3>
              <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
                {dailyOps.length} jadwal operasi pada <span className="font-mono">{selectedDate}</span>
              </p>
            </div>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] bg-[#F6FAF7] dark:bg-[#0B1410] px-2.5 py-1.5 text-xs font-mono text-[#0F1E17] dark:text-white"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenTvDisplay}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] text-xs font-semibold text-[#0F1E17] dark:text-white hover:bg-[#F6FAF7] dark:hover:bg-[#172820] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MonitorPlay className="w-3.5 h-3.5 text-[#15803D] dark:text-[#34D399]" />
              Layar TV Publik OK
            </button>
            {canWrite && (
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold hover:bg-[#116931] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Jadwal / Input Operasi
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#DCE7DF] dark:border-[#1E3129] text-left text-[#55695E] dark:text-[#9BB2A5]">
                <th className="py-2 pr-3 font-semibold whitespace-nowrap">Jam / Kamar</th>
                <th className="py-2 pr-3 font-semibold">Pasien & RM</th>
                <th className="py-2 pr-3 font-semibold">Tindakan & KSM</th>
                <th className="py-2 px-2 font-semibold whitespace-nowrap">Sifat</th>
                <th className="py-2 px-2 font-semibold whitespace-nowrap">WHO SSC</th>
                <th className="py-2 px-2 font-semibold whitespace-nowrap">Status</th>
                <th className="py-2 pl-2 text-right font-semibold whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF3EE] dark:divide-[#192A22]">
              {dailyOps.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#55695E] dark:text-[#9BB2A5]">
                    Belum ada jadwal operasi pada tanggal {selectedDate}.
                  </td>
                </tr>
              ) : (
                dailyOps.map((op) => (
                  <tr key={op.idOperasi} className="hover:bg-[#F6FAF7] dark:hover:bg-[#14231C]">
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <div className="font-mono font-bold text-[#0F1E17] dark:text-white">{op.jamJadwalRencana || '-'}</div>
                      <div className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5]">{op.kamarOk}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-[#0F1E17] dark:text-white">{op.namaPasien}</div>
                      <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] font-mono">
                        RM {op.noRm} · {op.ruanganAsal}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 max-w-[260px]">
                      <div className="font-medium text-[#0F1E17] dark:text-white truncate">{op.namaTindakanOperasi}</div>
                      <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] truncate">
                        {op.ksmSmf} · {op.dokterOperator} · {op.kodeIcd10 || '-'}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap">
                      <span className={`font-semibold ${op.sifatOperasi.toLowerCase().includes('cito') ? 'text-rose-600 dark:text-rose-400' : 'text-[#0F1E17] dark:text-white'}`}>
                        {op.sifatOperasi.toLowerCase().includes('cito') ? 'Cito' : op.sifatOperasi.includes('ODCS') ? 'ODCS' : 'Elektif'}
                      </span>
                      {op.isScEmergensiKat1 && <span className="text-[11px] text-rose-600 dark:text-rose-400"> · SC1</span>}
                      {op.statusInfeksi === 'Infeksius' && <span className="text-[11px] text-amber-600 dark:text-amber-400"> · Inf</span>}
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap font-mono text-[11px]">
                      <span className={op.statusSscLengkap ? 'text-[#15803D] dark:text-[#34D399] font-bold' : 'text-[#55695E] dark:text-[#9BB2A5]'}>
                        {[op.checklistSignIn ? 'I' : '-', op.checklistTimeOut ? 'T' : '-', op.checklistSignOut ? 'O' : '-'].join('/')}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap">
                      <span className={`font-bold ${STATUS_TEXT[op.statusPelaksanaan]}`}>
                        {op.statusPelaksanaan}
                      </span>
                    </td>
                    <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {canWrite && (
                          <>
                            <button
                              type="button"
                              onClick={() => openPhase(op)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#E8F5EC] dark:bg-[#173024] text-[#15803D] dark:text-[#34D399] text-[11px] font-semibold cursor-pointer hover:opacity-90"
                              title="Update Cepat Fase & WHO SSC"
                            >
                              <Activity className="w-3 h-3" />
                              Fase
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(op)}
                              className="p-1.5 rounded-md text-[#55695E] dark:text-[#9BB2A5] hover:bg-[#F0F6F2] dark:hover:bg-[#1A2D24] cursor-pointer"
                              title="Edit Operasi"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(op)}
                            className="p-1.5 rounded-md text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            title="Hapus Operasi"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4-Section Clinical Operation Form Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-white dark:bg-[#111D18] border-b border-[#DCE7DF] dark:border-[#1E3129]">
              <div>
                <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
                  {isEditing ? 'Edit Data Operasi IBS' : 'Jadwal / Input Operasi IBS (4 Bagian Klinis)'}
                </h3>
                <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
                  Pilih preset tindakan ICD-10 agar KSM, golongan, luka & diagnosis terisi otomatis
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1.5 rounded-lg text-[#55695E] hover:bg-[#F0F6F2] dark:hover:bg-[#1E3129] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="p-6 space-y-6">
              {formError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-900 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                  {formError}
                </div>
              )}

              {/* Live Auto-Metrics Preview Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] p-3 text-center">
                <div>
                  <div className="text-[10px] text-[#55695E] dark:text-[#9BB2A5]">Tunggu Elektif</div>
                  <div className="font-mono text-xs font-bold text-[#0F1E17] dark:text-white">{previewMetrics.waktuTungguElektifHari ?? '-'} hari</div>
                </div>
                <div>
                  <div className="text-[10px] text-[#55695E] dark:text-[#9BB2A5]">Tanggap SC Kat 1</div>
                  <div className="font-mono text-xs font-bold text-[#0F1E17] dark:text-white">{previewMetrics.durasiTanggapScCitoMenit ?? '-'} mnt</div>
                </div>
                <div>
                  <div className="text-[10px] text-[#55695E] dark:text-[#9BB2A5]">Keterlambatan</div>
                  <div className={`font-mono text-xs font-bold ${(previewMetrics.keterlambatanMulaiMenit ?? 0) > 60 ? 'text-rose-600' : 'text-[#0F1E17] dark:text-white'}`}>
                    {previewMetrics.keterlambatanMulaiMenit ?? '-'} mnt
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#55695E] dark:text-[#9BB2A5]">Durasi Operasi</div>
                  <div className="font-mono text-xs font-bold text-[#0F1E17] dark:text-white">{previewMetrics.durasiOperasiMenit ?? '-'} mnt</div>
                </div>
                <div>
                  <div className="text-[10px] text-[#55695E] dark:text-[#9BB2A5]">Durasi PACU</div>
                  <div className="font-mono text-xs font-bold text-[#0F1E17] dark:text-white">{previewMetrics.durasiPacuMenit ?? '-'} mnt</div>
                </div>
              </div>

              {/* Section 1: Identitas & Asal */}
              <fieldset className="space-y-3">
                <legend className="text-xs font-bold text-[#15803D] dark:text-[#34D399] pb-1.5 border-b border-[#DCE7DF] dark:border-[#1E3129] w-full">
                  1. Identitas Pasien & Asal Ruangan
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className={labelCls}>No. Rekam Medis (RM)</label>
                    <input className={inputCls} value={draft.noRm} onChange={(e) => setDraft({ ...draft, noRm: e.target.value })} placeholder="00142500" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Nama Pasien *</label>
                    <input className={inputCls} required value={draft.namaPasien} onChange={(e) => setDraft({ ...draft, namaPasien: e.target.value })} placeholder="Ny. / Tn. ..." />
                  </div>
                  <div>
                    <label className={labelCls}>NIK</label>
                    <input className={inputCls} value={draft.nik} onChange={(e) => setDraft({ ...draft, nik: e.target.value })} placeholder="3215..." />
                  </div>
                  <div>
                    <label className={labelCls}>Jenis Kelamin</label>
                    <select className={inputCls} value={draft.jenisKelamin} onChange={(e) => setDraft({ ...draft, jenisKelamin: e.target.value as 'L' | 'P' })}>
                      <option value="P">Perempuan</option>
                      <option value="L">Laki-laki</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Tanggal Lahir</label>
                    <input type="date" className={inputCls} value={draft.tanggalLahir} onChange={(e) => setDraft({ ...draft, tanggalLahir: e.target.value })} />
                  </div>
                  <div>
                    <label className={labelCls}>Ruangan Asal</label>
                    <select className={inputCls} value={draft.ruanganAsal} onChange={(e) => setDraft({ ...draft, ruanganAsal: e.target.value })}>
                      {refByKat('RUANGAN_ASAL').map((r) => <option key={r.id} value={r.nilai}>{r.nilai}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Cara Bayar / Jaminan</label>
                    <select className={inputCls} value={draft.caraBayar} onChange={(e) => setDraft({ ...draft, caraBayar: e.target.value })}>
                      {refByKat('CARA_BAYAR').map((r) => <option key={r.id} value={r.nilai}>{r.nilai}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Shift Pelaksanaan</label>
                    <select className={inputCls} value={draft.shiftPelaksanaan} onChange={(e) => setDraft({ ...draft, shiftPelaksanaan: e.target.value as IbsShift })}>
                      {IBS_SHIFTS.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                </div>
              </fieldset>

              {/* Section 2: Rencana, Kategori & Tim Bedah */}
              <fieldset className="space-y-3">
                <legend className="text-xs font-bold text-[#15803D] dark:text-[#34D399] pb-1.5 border-b border-[#DCE7DF] dark:border-[#1E3129] w-full">
                  2. Rencana, Tindakan ICD-10 & Tim Bedah (5 Peran)
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-3">
                    <label className={labelCls}>Preset Master Tindakan (Auto-Fill KSM, Golongan, Luka & ICD-10)</label>
                    <select className={inputCls} defaultValue="" onChange={(e) => applyPreset(e.target.value)}>
                      <option value="">-- Pilih preset dari 25 tindakan IBS --</option>
                      {tindakan.map((t) => (
                        <option key={t.kodeTindakan} value={t.kodeTindakan}>
                          [{t.defaultIcd10}] {t.namaTindakan} ({t.ksmSmf})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Nama Tindakan Operasi *</label>
                    <input className={inputCls} required value={draft.namaTindakanOperasi} onChange={(e) => setDraft({ ...draft, namaTindakanOperasi: e.target.value })} />
                  </div>
                  <div>
                    <label className={labelCls}>Kode ICD-10</label>
                    <input className={inputCls} value={draft.kodeIcd10} onChange={(e) => setDraft({ ...draft, kodeIcd10: e.target.value })} placeholder="O82" />
                  </div>
                  <div>
                    <label className={labelCls}>Kamar OK</label>
                    <select className={inputCls} value={draft.kamarOk} onChange={(e) => setDraft({ ...draft, kamarOk: e.target.value })}>
                      {activeRooms.map((r) => <option key={r.kodeOk} value={r.kodeOk}>{r.kodeOk} — {r.namaOk}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>KSM / SMF</label>
                    <select className={inputCls} value={draft.ksmSmf} onChange={(e) => setDraft({ ...draft, ksmSmf: e.target.value })}>
                      {refByKat('KSM').map((r) => <option key={r.id} value={r.nilai}>{r.nilai}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Sifat Operasi</label>
                    <select className={inputCls} value={draft.sifatOperasi} onChange={(e) => setDraft({ ...draft, sifatOperasi: e.target.value })}>
                      {refByKat('SIFAT_OPERASI').map((r) => <option key={r.id} value={r.nilai}>{r.nilai}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Golongan Operasi</label>
                    <select className={inputCls} value={draft.golonganOperasi} onChange={(e) => setDraft({ ...draft, golonganOperasi: e.target.value })}>
                      {refByKat('GOLONGAN_OPERASI').map((r) => <option key={r.id} value={r.nilai}>{r.nilai}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Klasifikasi Luka</label>
                    <select className={inputCls} value={draft.klasifikasiLuka} onChange={(e) => setDraft({ ...draft, klasifikasiLuka: e.target.value })}>
                      {refByKat('KLASIFIKASI_LUKA').map((r) => <option key={r.id} value={r.nilai}>{r.nilai}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Status Infeksi & Anestesi</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <select className={inputCls} value={draft.statusInfeksi} onChange={(e) => setDraft({ ...draft, statusInfeksi: e.target.value as 'Non-Infeksius' | 'Infeksius' })}>
                        <option value="Non-Infeksius">Non-Infeksius</option>
                        <option value="Infeksius">Infeksius</option>
                      </select>
                      <select className={inputCls} value={draft.jenisAnestesi} onChange={(e) => setDraft({ ...draft, jenisAnestesi: e.target.value })}>
                        {refByKat('JENIS_ANESTESI').map((r) => <option key={r.id} value={r.nilai}>{r.nilai}</option>)}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>Dokter Operator</label>
                    <select className={inputCls} value={draft.dokterOperator} onChange={(e) => setDraft({ ...draft, dokterOperator: e.target.value })}>
                      <option value="">- Pilih -</option>
                      {refByKat('DOKTER_OPERATOR').map((r) => <option key={r.id} value={r.nilai}>{r.nilai}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Dokter Anestesi</label>
                    <select className={inputCls} value={draft.dokterAnestesi} onChange={(e) => setDraft({ ...draft, dokterAnestesi: e.target.value })}>
                      <option value="">- Pilih -</option>
                      {refByKat('DOKTER_ANESTESI').map((r) => <option key={r.id} value={r.nilai}>{r.nilai}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Dokter Anak Standby</label>
                    <select className={inputCls} value={draft.dokterAnakStandby} onChange={(e) => setDraft({ ...draft, dokterAnakStandby: e.target.value })}>
                      <option value="-">Tidak Ada</option>
                      {refByKat('DOKTER_ANAK').map((r) => <option key={r.id} value={r.nilai}>{r.nilai}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Perawat Instrumen</label>
                    <select className={inputCls} value={draft.perawatInstrumen} onChange={(e) => setDraft({ ...draft, perawatInstrumen: e.target.value })}>
                      <option value="">- Pilih -</option>
                      {refByKat('SDM_IBS').map((r) => <option key={r.id} value={r.nilai}>{r.nilai}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Perawat Sirkuler</label>
                    <select className={inputCls} value={draft.perawatSirkuler} onChange={(e) => setDraft({ ...draft, perawatSirkuler: e.target.value })}>
                      <option value="">- Pilih -</option>
                      {refByKat('SDM_IBS').map((r) => <option key={r.id} value={r.nilai}>{r.nilai}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Penata Anestesi</label>
                    <select className={inputCls} value={draft.penataAnestesi} onChange={(e) => setDraft({ ...draft, penataAnestesi: e.target.value })}>
                      <option value="">- Pilih -</option>
                      {refByKat('SDM_IBS').map((r) => <option key={r.id} value={r.nilai}>{r.nilai}</option>)}
                    </select>
                  </div>
                  <div className="sm:col-span-3 flex flex-wrap gap-5 pt-1 text-xs text-[#0F1E17] dark:text-white">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={draft.isScEmergensiKat1} onChange={(e) => setDraft({ ...draft, isScEmergensiKat1: e.target.checked })} />
                      SC Emergensi Kategori 1 (Target Respon &lt;= 30 menit)
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={draft.pemeriksaanPa} onChange={(e) => setDraft({ ...draft, pemeriksaanPa: e.target.checked })} />
                      Pemeriksaan Patologi Anatomi (PA)
                    </label>
                  </div>
                  <div className="sm:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Diagnosis Pra-Operasi</label>
                      <input className={inputCls} value={draft.diagnosisPreOp} onChange={(e) => setDraft({ ...draft, diagnosisPreOp: e.target.value })} />
                    </div>
                    <div>
                      <label className={labelCls}>Diagnosis Pasca-Operasi</label>
                      <input className={inputCls} value={draft.diagnosisPostOp} onChange={(e) => setDraft({ ...draft, diagnosisPostOp: e.target.value })} />
                    </div>
                  </div>
                </div>
              </fieldset>

              {/* Section 3: 8 Timestamps & Status */}
              <fieldset className="space-y-3">
                <legend className="text-xs font-bold text-[#15803D] dark:text-[#34D399] pb-1.5 border-b border-[#DCE7DF] dark:border-[#1E3129] w-full">
                  3. Tanggal, 8 Cap Waktu & Status Pelaksanaan
                </legend>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className={labelCls}>Tgl Daftar Rencana</label>
                    <input type="date" className={inputCls} value={draft.tglDaftarRencana} onChange={(e) => setDraft({ ...draft, tglDaftarRencana: e.target.value })} />
                  </div>
                  <div>
                    <label className={labelCls}>Tgl Operasi</label>
                    <input type="date" className={inputCls} value={draft.tglOperasi} onChange={(e) => setDraft({ ...draft, tglOperasi: e.target.value })} />
                  </div>
                  <div>
                    <label className={labelCls}>Status Pelaksanaan</label>
                    <select className={inputCls} value={draft.statusPelaksanaan} onChange={(e) => setDraft({ ...draft, statusPelaksanaan: e.target.value as IbsOpStatus })}>
                      {IBS_OP_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Tujuan Pasca-Op</label>
                    <select className={inputCls} value={draft.tujuanPascaOp} onChange={(e) => setDraft({ ...draft, tujuanPascaOp: e.target.value })}>
                      {refByKat('TUJUAN_PASCA_OP').map((r) => <option key={r.id} value={r.nilai}>{r.nilai}</option>)}
                    </select>
                  </div>
                  {(
                    [
                      ['jamJadwalRencana', '1. Jam Jadwal'],
                      ['jamKeputusanCitoT1', '2. T1 Keputusan Cito'],
                      ['jamMasukHolding', '3. Masuk Holding'],
                      ['jamMasukOk', '4. Masuk Kamar OK'],
                      ['jamMulaiAnestesi', '5. Mulai Anestesi'],
                      ['jamInsisiMulaiT2', '6. T2 Insisi'],
                      ['jamSelesaiOp', '7. Selesai Operasi'],
                      ['jamKeluarPacu', '8. Keluar PACU'],
                    ] as const
                  ).map(([field, lbl]) => (
                    <div key={field}>
                      <label className={labelCls}>{lbl}</label>
                      <input type="time" className={inputCls} value={draft[field]} onChange={(e) => setDraft({ ...draft, [field]: e.target.value })} />
                    </div>
                  ))}
                  <div className="col-span-2">
                    <label className={labelCls}>Alasan Tunda / Batal</label>
                    <select className={inputCls} value={draft.kategoriAlasanTundaBatal} onChange={(e) => setDraft({ ...draft, kategoriAlasanTundaBatal: e.target.value })}>
                      <option value="">- Tidak Ada -</option>
                      {refByKat('ALASAN_TUNDA_BATAL').map((r) => <option key={r.id} value={r.nilai}>{r.nilai}</option>)}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className={labelCls}>Detail Alasan / Catatan Penundaan</label>
                    <input className={inputCls} value={draft.alasanDetailTundaBatal} onChange={(e) => setDraft({ ...draft, alasanDetailTundaBatal: e.target.value })} />
                  </div>
                </div>
              </fieldset>

              {/* Section 4: Safety Checklist & Incidents */}
              <fieldset className="space-y-3">
                <legend className="text-xs font-bold text-[#15803D] dark:text-[#34D399] pb-1.5 border-b border-[#DCE7DF] dark:border-[#1E3129] w-full">
                  4. Keselamatan Bedah (WHO SSC), Skor Pemulihan & Insiden
                </legend>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs text-[#0F1E17] dark:text-white">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={draft.betulPasienIdentitas} onChange={(e) => setDraft({ ...draft, betulPasienIdentitas: e.target.checked })} />
                    Identitas Benar
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={draft.siteMarkingBetulSayatan} onChange={(e) => setDraft({ ...draft, siteMarkingBetulSayatan: e.target.checked })} />
                    Site Marking Tepat
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={draft.checklistSignIn} onChange={(e) => setDraft({ ...draft, checklistSignIn: e.target.checked })} />
                    WHO Sign In
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={draft.checklistTimeOut} onChange={(e) => setDraft({ ...draft, checklistTimeOut: e.target.checked })} />
                    WHO Time Out
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={draft.checklistSignOut} onChange={(e) => setDraft({ ...draft, checklistSignOut: e.target.checked })} />
                    WHO Sign Out
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={draft.ketepatanPenilaianAldrette} onChange={(e) => setDraft({ ...draft, ketepatanPenilaianAldrette: e.target.checked })} />
                    Skor Pemulihan Tepat
                  </label>
                  <div>
                    <select className={inputCls} value={draft.jenisSkorPacu} onChange={(e) => setDraft({ ...draft, jenisSkorPacu: e.target.value as IbsOperation['jenisSkorPacu'] })}>
                      <option value="Aldrette">Aldrette</option>
                      <option value="Bromage">Bromage</option>
                      <option value="Steward">Steward</option>
                      <option value="Tidak Berlaku">Tidak Berlaku</option>
                    </select>
                  </div>
                  <div>
                    <input className={inputCls} value={draft.nilaiSkorPacu} onChange={(e) => setDraft({ ...draft, nilaiSkorPacu: e.target.value })} placeholder="Nilai skor (mis. 9)" />
                  </div>
                </div>
                <div className="pt-2 border-t border-[#EDF3EE] dark:border-[#192A22] grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs text-rose-700 dark:text-rose-400">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={draft.insidenSalahSisi} onChange={(e) => setDraft({ ...draft, insidenSalahSisi: e.target.checked })} />
                    Salah Sisi
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={draft.insidenSalahTindakan} onChange={(e) => setDraft({ ...draft, insidenSalahTindakan: e.target.checked })} />
                    Salah Tindakan
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={draft.insidenTertinggalInstrumen} onChange={(e) => setDraft({ ...draft, insidenTertinggalInstrumen: e.target.checked })} />
                    Instrumen Tertinggal
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={draft.insidenTertinggalKassaBendaAsing} onChange={(e) => setDraft({ ...draft, insidenTertinggalKassaBendaAsing: e.target.checked })} />
                    Kassa Tertinggal
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={draft.meninggalMejaOp} onChange={(e) => setDraft({ ...draft, meninggalMejaOp: e.target.checked })} />
                    Meninggal Meja Op
                  </label>
                </div>
              </fieldset>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#DCE7DF] dark:border-[#1E3129]">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] text-xs font-semibold text-[#0F1E17] dark:text-white cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold hover:bg-[#116931] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : isEditing ? 'Simpan Perubahan' : 'Simpan Jadwal Operasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Phase / WHO SSC / Aldrette Modal */}
      {phaseTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#15803D] dark:text-[#34D399]" />
                  Update Cepat Fase Klinis
                </h3>
                <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
                  {phaseTarget.namaPasien} · {phaseTarget.kamarOk}
                </p>
              </div>
              <button type="button" onClick={() => setPhaseTarget(null)} className="p-1 text-[#55695E] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className={labelCls}>Status Alur Operasi</label>
                <select
                  className={inputCls}
                  value={phaseDraft.statusPelaksanaan || 'Terjadwal'}
                  onChange={(e) => setPhaseDraft({ ...phaseDraft, statusPelaksanaan: e.target.value as IbsOpStatus })}
                >
                  {IBS_OP_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>Masuk Holding</label>
                <input type="time" className={inputCls} value={phaseDraft.jamMasukHolding || ''} onChange={(e) => setPhaseDraft({ ...phaseDraft, jamMasukHolding: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Masuk OK</label>
                <input type="time" className={inputCls} value={phaseDraft.jamMasukOk || ''} onChange={(e) => setPhaseDraft({ ...phaseDraft, jamMasukOk: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Jam Insisi (T2)</label>
                <input type="time" className={inputCls} value={phaseDraft.jamInsisiMulaiT2 || ''} onChange={(e) => setPhaseDraft({ ...phaseDraft, jamInsisiMulaiT2: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Selesai Op</label>
                <input type="time" className={inputCls} value={phaseDraft.jamSelesaiOp || ''} onChange={(e) => setPhaseDraft({ ...phaseDraft, jamSelesaiOp: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Keluar PACU</label>
                <input type="time" className={inputCls} value={phaseDraft.jamKeluarPacu || ''} onChange={(e) => setPhaseDraft({ ...phaseDraft, jamKeluarPacu: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Skor Pemulihan</label>
                <input className={inputCls} value={phaseDraft.nilaiSkorPacu || ''} onChange={(e) => setPhaseDraft({ ...phaseDraft, nilaiSkorPacu: e.target.value })} placeholder="mis. 9" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-[#0F1E17] dark:text-white pt-2 border-t border-[#EDF3EE] dark:border-[#192A22]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={Boolean(phaseDraft.siteMarkingBetulSayatan)} onChange={(e) => setPhaseDraft({ ...phaseDraft, siteMarkingBetulSayatan: e.target.checked })} />
                Site Marking Tepat
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={Boolean(phaseDraft.checklistSignIn)} onChange={(e) => setPhaseDraft({ ...phaseDraft, checklistSignIn: e.target.checked })} />
                Sign In
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={Boolean(phaseDraft.checklistTimeOut)} onChange={(e) => setPhaseDraft({ ...phaseDraft, checklistTimeOut: e.target.checked })} />
                Time Out
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={Boolean(phaseDraft.checklistSignOut)} onChange={(e) => setPhaseDraft({ ...phaseDraft, checklistSignOut: e.target.checked })} />
                Sign Out
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer col-span-2">
                <input type="checkbox" checked={Boolean(phaseDraft.ketepatanPenilaianAldrette)} onChange={(e) => setPhaseDraft({ ...phaseDraft, ketepatanPenilaianAldrette: e.target.checked })} />
                Penilaian Skor Aldrette / Bromage / Steward tepat
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPhaseTarget(null)} className="px-3.5 py-2 rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] text-xs font-semibold text-[#0F1E17] dark:text-white cursor-pointer">
                Batal
              </button>
              <button type="button" onClick={handleSavePhase} disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold cursor-pointer hover:bg-[#116931]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {saving ? 'Menyimpan...' : 'Simpan Fase'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* In-App Delete Confirm Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-6 space-y-4 shadow-2xl">
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">Hapus Data Operasi?</h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Data operasi <strong>{deleteTarget.namaPasien}</strong> ({deleteTarget.idOperasi}) akan dihapus permanen.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-3.5 py-2 rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] text-xs font-semibold text-[#0F1E17] dark:text-white cursor-pointer">
                Batal
              </button>
              <button type="button" onClick={handleConfirmDelete} disabled={saving} className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer">
                {saving ? 'Menghapus...' : 'Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
