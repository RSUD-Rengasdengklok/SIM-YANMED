import React, { useMemo, useState } from 'react';
import {
  buildPonekShiftMatrices,
  getPonekAutoSensusPreview,
  getPonekWibToday,
  PONEK_KIT_STATUS_OPTIONS,
  PONEK_MONTH_NAMES,
  PONEK_SHIFT_HOURS,
  PONEK_SHIFTS,
  PonekKitStatus,
  PonekShiftName,
  PonekStateBundle,
  PonekSubUnit,
} from '../shared/ponek';

interface PonekCompliancePanelProps {
  state: PonekStateBundle;
  canEdit: boolean;
  canManageSdm: boolean;
  saving: boolean;
  onSaveSensus: (payload: Record<string, unknown>) => Promise<void>;
  onSaveAlatSkp: (payload: Record<string, unknown>) => Promise<void>;
  onSaveSdmKendala: (payload: Record<string, unknown>) => Promise<void>;
}

function matrixCellClass(val: string): string {
  if (val === 'Ada Pasien') return 'bg-emerald-600 text-white';
  if (val === 'Nihil Pasien') return 'bg-blue-600 text-white';
  return 'bg-slate-100 dark:bg-[#192820] text-slate-400 dark:text-slate-500';
}

export function PonekCompliancePanel({
  state,
  canEdit,
  canManageSdm,
  saving,
  onSaveSensus,
  onSaveAlatSkp,
  onSaveSdmKendala,
}: PonekCompliancePanelProps) {
  const today = getPonekWibToday();
  const [subTab, setSubTab] = useState<'shift' | 'skp' | 'sdm'>('shift');
  const [matrixTahun, setMatrixTahun] = useState(Number(today.slice(0, 4)));
  const [matrixBulan, setMatrixBulan] = useState(Number(today.slice(5, 7)));

  // Form Sensus 3 Shift
  const [sTanggal, setSTanggal] = useState(today);
  const [sSubUnit, setSSubUnit] = useState<PonekSubUnit>('IGD_PONEK');
  const [sSif, setSSif] = useState<PonekShiftName>('SIF 1 Pagi');
  const [sStatus, setSStatus] = useState<'Ada Pasien' | 'Nihil Pasien'>('Ada Pasien');
  const [sCatatan, setSCatatan] = useState('');

  const preview = useMemo(() => getPonekAutoSensusPreview(state, sTanggal, sSubUnit, sSif), [state, sTanggal, sSubUnit, sSif]);
  const matrices = useMemo(() => buildPonekShiftMatrices(state, matrixTahun, matrixBulan), [state, matrixTahun, matrixBulan]);

  // Form Kit & 6 SKP
  const [aTanggal, setATanggal] = useState(today);
  const [aSubUnit, setASubUnit] = useState<PonekSubUnit>('IGD_PONEK');
  const [aSif, setASif] = useState<PonekShiftName>('SIF 1 Pagi');
  const [kits, setKits] = useState<Record<string, PonekKitStatus>>({
    cekKitMgso4Peb: 'Siap Pakai',
    cekKitHppPerdarahan: 'Siap Pakai',
    cekInfantWarmerResus: 'Siap Pakai',
    cekCtgDoppler: 'Siap Pakai',
    cekPartusSetSteril: 'Siap Pakai',
    cekCrashCartOksigen: 'Siap Pakai',
  });
  const [skpNums, setSkpNums] = useState({
    s1n: 5, s1d: 5, s2n: 5, s2d: 5, s3n: 4, s3d: 4, s4n: 4, s4d: 4, s5n: 9, s5d: 10, s6n: 5, s6d: 5,
  });

  // Form SDM / IKM / Code Green / Kendala
  const [rTipe, setRTipe] = useState<'KEPUASAN_BULANAN' | 'CODE_GREEN_DRILL' | 'KENDALA_RTL'>('KENDALA_RTL');
  const [rJudul, setRJudul] = useState('');
  const [rKat, setRKat] = useState('');
  const [rN1, setRN1] = useState('');
  const [rN2, setRN2] = useState('');
  const [rDetail, setRDetail] = useState('');
  const [rRtl, setRRtl] = useState('');
  const [rStatus, setRStatus] = useState<'Selesai' | 'Proses' | 'Tertunda'>('Proses');

  const bidanList = useMemo(() => state.sdmKendala.filter((r) => r.tipeRecord === 'SDM_SERTIFIKASI_PONEK'), [state.sdmKendala]);
  const nonBidanList = useMemo(
    () => state.sdmKendala.filter((r) => r.tipeRecord !== 'SDM_SERTIFIKASI_PONEK' && r.tipeRecord !== 'LAPORAN'),
    [state.sdmKendala]
  );

  return (
    <div className="space-y-5">
      <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#13201A]">
        {([
          { id: 'shift', label: '1. Tutup Shift & Matriks 3 Shift' },
          { id: 'skp', label: '2. Kit Emergency & 6 SKP' },
          { id: 'sdm', label: '3. SDM 20 Bidan, IKM & RTL' },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === t.id
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'shift' && (
        <div className="space-y-5">
          <div className="rounded-xl bg-white dark:bg-[#111C17] border border-slate-200 dark:border-[#1E3328] p-4 space-y-4">
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">Konfirmasi Tutup Shift (Terpisah PONEK vs VK)</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Jadwal resmi: SIF 1 Pagi ({PONEK_SHIFT_HOURS['SIF 1 Pagi']}) · SIF 2 Sore ({PONEK_SHIFT_HOURS['SIF 2 Sore']}) · SIF 3 Malam ({PONEK_SHIFT_HOURS['SIF 3 Malam']})
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-semibold">Tanggal</span>
                <input type="date" value={sTanggal} onChange={(e) => setSTanggal(e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A] font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Sub-Unit</span>
                <select value={sSubUnit} onChange={(e) => setSSubUnit(e.target.value as PonekSubUnit)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                  <option value="IGD_PONEK">IGD Kebidanan / PONEK</option>
                  <option value="VK_BERSALIN">Kamar Bersalin (VK)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Shift</span>
                <select value={sSif} onChange={(e) => setSSif(e.target.value as PonekShiftName)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                  {PONEK_SHIFTS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Status Konfirmasi</span>
                <select value={sStatus} onChange={(e) => setSStatus(e.target.value as 'Ada Pasien' | 'Nihil Pasien')} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                  <option value="Ada Pasien">Ada Pasien</option>
                  <option value="Nihil Pasien">Nihil Pasien</option>
                </select>
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
              <span>Pratinjau Otomatis:</span>
              <span>Pasien {preview.totalPasienShift}</span>
              <span>· Persalinan VK {preview.totalPersalinanVk}</span>
              <span>· SC Cito {preview.totalScCito}</span>
              <span>· PEB {preview.totalPebEklamsia}</span>
              <span>· Lahir Hidup {preview.totalKelahiranHidup}</span>
            </div>
            <div className="flex flex-col md:flex-row gap-3">
              <input value={sCatatan} onChange={(e) => setSCatatan(e.target.value)} placeholder="Catatan operan shift..." className="flex-1 h-9 px-3 rounded-lg text-xs border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]" />
              {canEdit && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={async () => {
                    await onSaveSensus({
                      tanggal: sTanggal,
                      subUnit: sSubUnit,
                      sif: sSif,
                      statusKonfirmasi: sStatus,
                      catatanOperanShift: sCatatan,
                      ...preview,
                    });
                    setSCatatan('');
                  }}
                  className="h-9 px-4 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Konfirmasi Tutup Shift
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Matriks Kepatuhan 3 Shift — {PONEK_MONTH_NAMES[matrixBulan - 1]} {matrixTahun}
            </h4>
            <div className="flex items-center gap-2">
              <select value={matrixBulan} onChange={(e) => setMatrixBulan(Number(e.target.value))} className="h-8 px-2.5 rounded-lg text-xs border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#111C17]">
                {PONEK_MONTH_NAMES.map((m, idx) => <option key={m} value={idx + 1}>{m}</option>)}
              </select>
              <select value={matrixTahun} onChange={(e) => setMatrixTahun(Number(e.target.value))} className="h-8 px-2.5 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#111C17]">
                {[matrixTahun - 1, matrixTahun, matrixTahun + 1].map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {[
              { title: 'IGD Kebidanan / PONEK', data: matrices.ponek, accent: 'text-emerald-700 dark:text-emerald-400' },
              { title: 'Kamar Bersalin (VK)', data: matrices.vk, accent: 'text-blue-700 dark:text-blue-400' },
            ].map((m) => (
              <div key={m.title} className="rounded-xl bg-white dark:bg-[#111C17] border border-slate-200 dark:border-[#1E3328] p-4 space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h5 className={`text-xs font-bold ${m.accent}`}>{m.title}</h5>
                  <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {m.data.persen.toFixed(1)}% · Ada {m.data.terisi} · Nihil {m.data.nihil} · Belum {m.data.belum}
                  </span>
                </div>
                <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5 text-[10px] font-mono tabular-nums">
                  {m.data.matrix.map((day) => (
                    <div key={day.tanggal} className="space-y-0.5 text-center">
                      <div className="font-semibold text-slate-600 dark:text-slate-300">{day.hari}</div>
                      <div className="flex justify-center gap-0.5">
                        <span title={`${day.tanggal} SIF 1: ${day.sif1}`} className={`w-3 h-3 rounded-sm flex items-center justify-center ${matrixCellClass(day.sif1)}`}>1</span>
                        <span title={`${day.tanggal} SIF 2: ${day.sif2}`} className={`w-3 h-3 rounded-sm flex items-center justify-center ${matrixCellClass(day.sif2)}`}>2</span>
                        <span title={`${day.tanggal} SIF 3: ${day.sif3}`} className={`w-3 h-3 rounded-sm flex items-center justify-center ${matrixCellClass(day.sif3)}`}>3</span>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">Hijau: Ada Pasien · Biru: Nihil Pasien · Abu: Belum Konfirmasi</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'skp' && (
        <div className="space-y-5">
          <div className="rounded-xl bg-white dark:bg-[#111C17] border border-slate-200 dark:border-[#1E3328] p-4 space-y-4 text-xs">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">Checklist Kesiapan 6 Kit Emergency &amp; Audit 6 SKP</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="font-semibold">Tanggal</span>
                <input type="date" value={aTanggal} onChange={(e) => setATanggal(e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A] font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Sub-Unit</span>
                <select value={aSubUnit} onChange={(e) => setASubUnit(e.target.value as PonekSubUnit)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                  <option value="IGD_PONEK">IGD Kebidanan / PONEK</option>
                  <option value="VK_BERSALIN">Kamar Bersalin (VK)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Shift</span>
                <select value={aSif} onChange={(e) => setASif(e.target.value as PonekShiftName)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                  {PONEK_SHIFTS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                { key: 'cekKitMgso4Peb', label: 'Kit MgSO4 / PEB' },
                { key: 'cekKitHppPerdarahan', label: 'Kit HPP / Perdarahan' },
                { key: 'cekInfantWarmerResus', label: 'Infant Warmer & Resus' },
                { key: 'cekCtgDoppler', label: 'CTG / Fetal Doppler' },
                { key: 'cekPartusSetSteril', label: 'Partus Set Steril' },
                { key: 'cekCrashCartOksigen', label: 'Crash Cart & Oksigen' },
              ].map((k) => (
                <label key={k.key} className="space-y-1">
                  <span className="font-semibold">{k.label}</span>
                  <select
                    value={kits[k.key]}
                    onChange={(e) => setKits((prev) => ({ ...prev, [k.key]: e.target.value as PonekKitStatus }))}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]"
                  >
                    {PONEK_KIT_STATUS_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </label>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2 border-t border-slate-200 dark:border-[#1E3328]">
              {[
                { label: 'SKP 1 Gelang Ibu-Bayi', nk: 's1n', dk: 's1d' },
                { label: 'SKP 2 SBAR / TBAK', nk: 's2n', dk: 's2d' },
                { label: 'SKP 3 High Alert MgSO4/Oksitosin', nk: 's3n', dk: 's3d' },
                { label: 'SKP 4 Tepat Prosedur', nk: 's4n', dk: 's4d' },
                { label: 'SKP 5 Hand Hygiene', nk: 's5n', dk: 's5d' },
                { label: 'SKP 6 Cegah Jatuh', nk: 's6n', dk: 's6d' },
              ].map((s) => (
                <div key={s.nk} className="space-y-1">
                  <span className="font-semibold">{s.label} (Num / Denum)</span>
                  <div className="flex items-center gap-2">
                    <input type="number" min={0} value={skpNums[s.nk as keyof typeof skpNums]} onChange={(e) => setSkpNums((p) => ({ ...p, [s.nk]: Number(e.target.value) }))} className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A] font-mono" />
                    <span>/</span>
                    <input type="number" min={0} value={skpNums[s.dk as keyof typeof skpNums]} onChange={(e) => setSkpNums((p) => ({ ...p, [s.dk]: Number(e.target.value) }))} className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A] font-mono" />
                  </div>
                </div>
              ))}
            </div>
            {canEdit && (
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    onSaveAlatSkp({
                      tanggal: aTanggal,
                      subUnit: aSubUnit,
                      sif: aSif,
                      ...kits,
                      skp1IdentifikasiIbuBayiNum: skpNums.s1n,
                      skp1IdentifikasiIbuBayiDenum: skpNums.s1d,
                      skp2KomunikasiNum: skpNums.s2n,
                      skp2KomunikasiDenum: skpNums.s2d,
                      skp3HighAlertMgso4OksitosinNum: skpNums.s3n,
                      skp3HighAlertMgso4OksitosinDenum: skpNums.s3d,
                      skp4TepatProsedurNum: skpNums.s4n,
                      skp4TepatProsedurDenum: skpNums.s4d,
                      skp5HandHygieneNum: skpNums.s5n,
                      skp5HandHygieneDenum: skpNums.s5d,
                      skp6CegahJatuhNum: skpNums.s6n,
                      skp6CegahJatuhDenum: skpNums.s6d,
                    })
                  }
                  className="px-4 py-2 rounded-lg font-semibold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 cursor-pointer"
                >
                  Simpan Checklist Kit &amp; 6 SKP
                </button>
              </div>
            )}
          </div>

          <div className="rounded-xl bg-white dark:bg-[#111C17] border border-slate-200 dark:border-[#1E3328] overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 dark:bg-[#13201A] text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-[#1E3328]">
                <tr>
                  <th className="text-left px-3 py-2.5 font-semibold">Tanggal</th>
                  <th className="text-left px-3 py-2.5 font-semibold">Unit / Shift</th>
                  <th className="text-left px-3 py-2.5 font-semibold">MgSO4</th>
                  <th className="text-left px-3 py-2.5 font-semibold">HPP</th>
                  <th className="text-left px-3 py-2.5 font-semibold">Warmer</th>
                  <th className="text-right px-3 py-2.5 font-semibold">SKP 1</th>
                  <th className="text-right px-3 py-2.5 font-semibold">SKP 5 HH</th>
                  <th className="text-left px-3 py-2.5 font-semibold">Petugas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1A2A22]">
                {state.alatSkp.slice(0, 12).map((l) => (
                  <tr key={l.idLog}>
                    <td className="px-3 py-2 font-mono">{l.tanggal}</td>
                    <td className="px-3 py-2">{l.subUnit === 'IGD_PONEK' ? 'PONEK' : 'VK'} · {l.sif}</td>
                    <td className="px-3 py-2">{l.cekKitMgso4Peb}</td>
                    <td className="px-3 py-2">{l.cekKitHppPerdarahan}</td>
                    <td className="px-3 py-2">{l.cekInfantWarmerResus}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{l.skp1IdentifikasiIbuBayiNum}/{l.skp1IdentifikasiIbuBayiDenum}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{l.skp5HandHygieneNum}/{l.skp5HandHygieneDenum}</td>
                    <td className="px-3 py-2 text-slate-600 dark:text-slate-300">{l.petugasInput}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'sdm' && (
        <div className="space-y-5">
          {canManageSdm && (
            <div className="rounded-xl bg-white dark:bg-[#111C17] border border-slate-200 dark:border-[#1E3328] p-4 space-y-3 text-xs">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">Catat Survei IKM, Code Green Drill atau Kendala / RTL</h4>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <select value={rTipe} onChange={(e) => setRTipe(e.target.value as typeof rTipe)} className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                  <option value="KENDALA_RTL">Kendala / RTL PDSA</option>
                  <option value="CODE_GREEN_DRILL">Simulasi Code Green Drill</option>
                  <option value="KEPUASAN_BULANAN">Survei Kepuasan IKM</option>
                </select>
                <input value={rJudul} onChange={(e) => setRJudul(e.target.value)} placeholder="Judul / Nama Kegiatan" className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A] md:col-span-2" />
                <select value={rStatus} onChange={(e) => setRStatus(e.target.value as typeof rStatus)} className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                  <option value="Proses">Proses</option>
                  <option value="Selesai">Selesai</option>
                  <option value="Tertunda">Tertunda</option>
                </select>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input value={rKat} onChange={(e) => setRKat(e.target.value)} placeholder="Kategori" className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]" />
                <input type="number" value={rN1} onChange={(e) => setRN1(e.target.value)} placeholder={rTipe === 'CODE_GREEN_DRILL' ? 'Durasi (menit)' : 'Numerator / Skor'} className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A] font-mono" />
                <input type="number" value={rN2} onChange={(e) => setRN2(e.target.value)} placeholder={rTipe === 'CODE_GREEN_DRILL' ? 'Target (30 mnt)' : 'Denominator / Total'} className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A] font-mono" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input value={rDetail} onChange={(e) => setRDetail(e.target.value)} placeholder="Detail temuan / deskripsi" className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]" />
                <input value={rRtl} onChange={(e) => setRRtl(e.target.value)} placeholder="Rencana tindak lanjut (RTL)" className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]" />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={saving || !rJudul.trim()}
                  onClick={async () => {
                    await onSaveSdmKendala({
                      tipeRecord: rTipe,
                      periodeBulan: today.slice(0, 7),
                      tahun: Number(today.slice(0, 4)),
                      subUnit: 'GABUNGAN',
                      judulAtauNama: rJudul,
                      kategoriAtauJabatan: rKat,
                      nilaiAngka1: rN1,
                      nilaiAngka2: rN2,
                      detailDeskripsi: rDetail,
                      rencanaTindakLanjut: rRtl,
                      statusRtl: rStatus,
                    });
                    setRJudul('');
                    setRKat('');
                    setRN1('');
                    setRN2('');
                    setRDetail('');
                    setRRtl('');
                  }}
                  className="px-4 py-2 rounded-lg font-semibold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 cursor-pointer"
                >
                  Simpan Catatan
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div className="rounded-xl bg-white dark:bg-[#111C17] border border-slate-200 dark:border-[#1E3328] overflow-x-auto">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-[#1E3328] flex items-center justify-between">
                <h5 className="text-xs font-bold text-slate-900 dark:text-white">Sertifikasi PONEK 20 Bidan</h5>
                <span className="text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  {bidanList.filter((b) => Number(b.nilaiAngka1) === 1).length}/{bidanList.length} Terlatih
                </span>
              </div>
              <table className="w-full text-xs">
                <tbody className="divide-y divide-slate-100 dark:divide-[#1A2A22]">
                  {bidanList.map((b) => {
                    const trained = Number(b.nilaiAngka1) === 1;
                    return (
                      <tr key={b.idRecord}>
                        <td className="px-3 py-2 font-medium text-slate-800 dark:text-slate-100">{b.judulAtauNama}</td>
                        <td className="px-3 py-2 text-slate-500 dark:text-slate-400">{b.kategoriAtauJabatan}</td>
                        <td className={`px-3 py-2 text-right font-semibold ${trained ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                          {trained ? 'Terlatih' : 'Belum'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="rounded-xl bg-white dark:bg-[#111C17] border border-slate-200 dark:border-[#1E3328] overflow-x-auto">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-[#1E3328]">
                <h5 className="text-xs font-bold text-slate-900 dark:text-white">Log Kepuasan IKM, Code Green Drill &amp; Kendala/RTL</h5>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-[#1A2A22]">
                {nonBidanList.length === 0 ? (
                  <p className="p-4 text-xs text-slate-500 dark:text-slate-400">Belum ada catatan.</p>
                ) : (
                  nonBidanList.map((r) => (
                    <div key={r.idRecord} className="p-3.5 space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{r.tipeRecord} · {r.periodeBulan}</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-200">{r.statusRtl}</span>
                      </div>
                      <p className="font-bold text-slate-900 dark:text-white">{r.judulAtauNama}</p>
                      <p className="text-slate-600 dark:text-slate-300">{r.detailDeskripsi}</p>
                      {r.rencanaTindakLanjut && (
                        <p className="text-emerald-700 dark:text-emerald-400">RTL: {r.rencanaTindakLanjut}</p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
