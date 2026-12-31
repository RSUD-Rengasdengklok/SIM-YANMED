import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ChevronDown, CheckCircle2, Clock, Plus, Search, Trash2, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import {
  formatRupiah,
  getLabWibToday,
  hitungDurasiMenitLintasMalam,
  LAB_CATEGORIES,
  LAB_SHIFTS,
  type LabCriticalTbakLog,
  type LabSampleStatus,
  type LabShift,
  type LabStateBundle,
  type LabTransaction,
} from '../shared/lab';
import { buildLabDokterOptions } from '../shared/labDokterPengirim';

interface LabInputQueuePanelProps {
  state: LabStateBundle;
  canWrite: boolean;
  canDelete: boolean;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function LabInputQueuePanel({
  state,
  canWrite,
  canDelete,
  onRefresh,
  onToast,
}: LabInputQueuePanelProps) {
  const dpjpList = state.referensi.filter((r) => r.kategori === 'DPJP_LAB');
  const analisList = state.referensi.filter((r) => r.kategori === 'ANALIS_ATLM');
  const instalasiList = state.referensi.filter((r) => r.kategori === 'INSTALASI_ASAL');
  const asuransiList = state.referensi.filter((r) => r.kategori === 'ASURANSI');
  const kritisParams = state.referensi.filter((r) => r.kategori === 'NILAI_KRITIS');

  const nowHm = () => {
    const d = new Date(Date.now() + 7 * 60 * 60 * 1000);
    return d.toISOString().slice(11, 16);
  };

  const [tanggalDaftar, setTanggalDaftar] = useState(getLabWibToday());
  const [sif, setSif] = useState<LabShift>('SIF 1 Pagi');
  const [noRm, setNoRm] = useState('');
  const [namaPasien, setNamaPasien] = useState('');
  const [nik, setNik] = useState('');
  const [jenisKelamin, setJenisKelamin] = useState<'L' | 'P'>('L');
  const [tanggalLahir, setTanggalLahir] = useState('1990-01-01');
  const [instalasiAsal, setInstalasiAsal] = useState(instalasiList[0]?.nilai || 'IGD');
  const [ruanganPoliAsal, setRuanganPoliAsal] = useState('');
  const [dokterPengirim, setDokterPengirim] = useState('');
  const [asuransiJaminan, setAsuransiJaminan] = useState(asuransiList[0]?.nilai || 'BPJS');
  const [diagnosa, setDiagnosa] = useState('');
  const [jenisRequest, setJenisRequest] = useState<'Reguler' | 'CITO'>('Reguler');
  const [analisProses, setAnalisProses] = useState(analisList[0]?.nilai || '');
  const [dpjpLab, setDpjpLab] = useState(dpjpList[0]?.nilai || 'dr. Nurlisha Ardhilla, Sp.PK');
  const [jamDaftar, setJamDaftar] = useState(nowHm());
  const [jamSamplingTerima, setJamSamplingTerima] = useState(nowHm());
  const [selectedTests, setSelectedTests] = useState<string[]>([]);
  const [testSearch, setTestSearch] = useState('');
  const [catFilter, setCatFilter] = useState('ALL');
  const [submitting, setSubmitting] = useState(false);

  // Searchable Dokter Pengirim combobox
  const [dokterOpen, setDokterOpen] = useState(false);
  const [customDokterList, setCustomDokterList] = useState<string[]>([]);
  const dokterBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (ev: MouseEvent) => {
      if (dokterBoxRef.current && !dokterBoxRef.current.contains(ev.target as Node)) {
        setDokterOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const allDokterOptions = useMemo(() => {
    const extra: string[] = [
      ...customDokterList,
      ...state.referensi.filter((r) => r.kategori === 'DPJP_LAB').map((r) => r.nilai),
      ...state.transactions.map((t) => t.dokterPengirim),
    ];
    return buildLabDokterOptions(extra);
  }, [customDokterList, state.referensi, state.transactions]);

  const filteredDokterOptions = useMemo(() => {
    const q = dokterPengirim.trim().toLowerCase();
    if (!q) return allDokterOptions;
    return allDokterOptions.filter(
      (d) =>
        d.nama.toLowerCase().includes(q) ||
        d.smf.toLowerCase().includes(q) ||
        d.kode.toLowerCase().includes(q) ||
        d.sip.toLowerCase().includes(q)
    );
  }, [allDokterOptions, dokterPengirim]);

  const exactDokterMatch = useMemo(() => {
    const q = dokterPengirim.trim().toLowerCase();
    if (!q) return true;
    return allDokterOptions.some((d) => d.nama.toLowerCase() === q);
  }, [allDokterOptions, dokterPengirim]);

  // Modal quick validate / TBAK trigger
  const [tbakModalTx, setTbakModalTx] = useState<LabTransaction | null>(null);
  const [tbakParam, setTbakParam] = useState(kritisParams[0]?.nilai || '');
  const [tbakVal, setTbakVal] = useState('');
  const [tbakJamLapor, setTbakJamLapor] = useState(nowHm());
  const [tbakPenerima, setTbakPenerima] = useState('');
  const [tbakLengkap, setTbakLengkap] = useState(true);
  const [tbakCatatan, setTbakCatatan] = useState('');

  const filteredMaster = useMemo(() => {
    const q = testSearch.trim().toLowerCase();
    return state.masterTests.filter((t) => {
      if (!t.statusAktif) return false;
      if (catFilter !== 'ALL' && t.kategoriUtilitas !== catFilter) return false;
      if (!q) return true;
      return t.namaPemeriksaan.toLowerCase().includes(q) || t.kodeTest.toLowerCase().includes(q);
    });
  }, [state.masterTests, testSearch, catFilter]);

  const selectionSummary = useMemo(() => {
    let tarif = 0;
    let maxTat = jenisRequest === 'CITO' ? 30 : 60;
    let hasRujukan = false;
    selectedTests.forEach((name, idx) => {
      const m = state.masterTests.find((t) => t.namaPemeriksaan === name);
      if (m) {
        tarif += m.tarifRikjangRp;
        const cand = jenisRequest === 'CITO' ? m.standarTatCitoMnt : m.standarTatRegulerMnt;
        if (idx === 0 || cand > maxTat) maxTat = cand;
        if (m.isRujukanLuar) hasRujukan = true;
      }
    });
    return { tarif, maxTat, hasRujukan };
  }, [selectedTests, state.masterTests, jenisRequest]);

  const toggleTest = (name: string) => {
    setSelectedTests((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    if (!noRm.trim() || !namaPasien.trim()) {
      onToast('No. RM dan Nama Pasien wajib diisi.', 'error');
      return;
    }
    if (selectedTests.length === 0) {
      onToast('Pilih minimal 1 item pemeriksaan dari katalog 85+ test.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch('/api/lab/transactions', {
        method: 'POST',
        body: JSON.stringify({
          tanggalDaftar,
          sif,
          nomorLabNuha: `NUHA-${Date.now().toString().slice(-8)}`,
          analisProses,
          analisValidasi: '',
          dpjpLab,
          noRm: noRm.trim(),
          namaPasien: namaPasien.trim(),
          nik: nik.trim(),
          jenisKelamin,
          tanggalLahir,
          kecamatan: 'Rengasdengklok',
          instalasiAsal,
          ruanganPoliAsal: ruanganPoliAsal.trim() || instalasiAsal,
          dokterPengirim: dokterPengirim.trim() || '-',
          asuransiJaminan,
          diagnosa: diagnosa.trim() || '-',
          jenisRequest,
          daftarPemeriksaan: selectedTests,
          jamDaftar,
          jamSamplingTerima,
          jamValidasiHasil: '',
          statusSampel: 'Diterima',
          adaNilaiKritis: false,
          statusPenyerahanHasil: 'Belum Diserahkan',
        }),
      });
      const usedDokter = dokterPengirim.trim();
      if (usedDokter && usedDokter !== '-' && !allDokterOptions.some((d) => d.nama.toLowerCase() === usedDokter.toLowerCase())) {
        setCustomDokterList((prev) => [...prev, usedDokter]);
      }
      setNoRm('');
      setNamaPasien('');
      setNik('');
      setDiagnosa('');
      setSelectedTests([]);
      onToast('Permintaan pemeriksaan Lab berhasil masuk antrean.', 'success');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan transaksi Lab.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdvanceStatus = async (tx: LabTransaction, nextStatus: LabSampleStatus, markCritical = false) => {
    if (!canWrite) return;
    try {
      const hm = nowHm();
      const body: Partial<LabTransaction> = { statusSampel: nextStatus };
      if (nextStatus === 'Selesai') {
        body.jamValidasiHasil = hm;
        body.statusPenyerahanHasil = 'Benar';
        body.analisValidasi = tx.analisValidasi || analisList[0]?.nilai || 'Petugas LAB';
      }
      if (markCritical) body.adaNilaiKritis = true;
      await apiFetch(`/api/lab/transactions/${encodeURIComponent(tx.idTransaksi)}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      });
      onToast(`Status sampel ${tx.idTransaksi} → ${nextStatus}.`, 'success');
      onRefresh();
      if (markCritical) {
        setTbakModalTx({ ...tx, jamValidasiHasil: hm, statusSampel: nextStatus, adaNilaiKritis: true });
        setTbakJamLapor(hm);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memperbarui status sampel.', 'error');
    }
  };

  const handleDeleteTx = async (tx: LabTransaction) => {
    if (!canDelete) return;
    try {
      await apiFetch(`/api/lab/transactions/${encodeURIComponent(tx.idTransaksi)}`, { method: 'DELETE' });
      onToast(`Transaksi ${tx.idTransaksi} dihapus.`, 'info');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus transaksi.', 'error');
    }
  };

  const handleSaveTbak = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tbakModalTx) return;
    const jamValid = tbakModalTx.jamValidasiHasil || nowHm();
    const durasi = hitungDurasiMenitLintasMalam(jamValid, tbakJamLapor) ?? 0;
    try {
      await apiFetch('/api/lab/kritis', {
        method: 'POST',
        body: JSON.stringify({
          idTransaksi: tbakModalTx.idTransaksi,
          tanggal: tbakModalTx.tanggalDaftar,
          sif: tbakModalTx.sif,
          noRm: tbakModalTx.noRm,
          namaPasien: tbakModalTx.namaPasien,
          instalasiRuangan: tbakModalTx.ruanganPoliAsal || tbakModalTx.instalasiAsal,
          parameterKritis: tbakParam,
          nilaiHasilKritis: tbakVal.trim() || '-',
          jamHasilValidasi: jamValid,
          jamLaporUnitDpjp: tbakJamLapor,
          durasiLaporMenit: durasi,
          metodeTbakLengkap: tbakLengkap,
          namaPenerimaLaporan: tbakPenerima.trim() || '-',
          jamKonfirmasiDpjp: tbakJamLapor,
          catatanTindakLanjut: tbakCatatan.trim() || '-',
        } satisfies Partial<LabCriticalTbakLog>),
      });
      setTbakModalTx(null);
      setTbakVal('');
      setTbakPenerima('');
      setTbakCatatan('');
      onToast(`Log Nilai Kritis TBAK tersimpan (${durasi} menit).`, 'success');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan log TBAK.', 'error');
    }
  };

  const pendingQueue = state.transactions.filter((t) => t.statusSampel !== 'Selesai');

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
        {/* Form Input Multi-Test */}
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-3 space-y-4 rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#0D1A15]"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-white/10">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Input Pemeriksaan Laboratorium (Multi-Test)</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Deteksi otomatis tarif, standar TAT reguler/CITO lintas tengah malam, dan lab rujukan eksternal.
              </p>
            </div>
            <span className="font-mono text-xs font-bold text-[#15803D] dark:text-[#34D399]">
              {selectedTests.length} test dipilih
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Tanggal</label>
              <input type="date" value={tanggalDaftar} onChange={(e) => setTanggalDaftar(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Shift</label>
              <select value={sif} onChange={(e) => setSif(e.target.value as LabShift)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white">
                {LAB_SHIFTS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Jenis Request</label>
              <div className="grid grid-cols-2 gap-1.5">
                {(['Reguler', 'CITO'] as const).map((jr) => (
                  <button
                    key={jr}
                    type="button"
                    onClick={() => setJenisRequest(jr)}
                    className={`rounded-lg py-1.5 text-xs font-bold transition ${
                      jenisRequest === jr
                        ? jr === 'CITO' ? 'bg-rose-600 text-white' : 'bg-[#064E3B] text-white'
                        : 'border border-slate-200 text-slate-600 dark:border-white/10 dark:text-slate-300'
                    }`}
                  >
                    {jr}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">No. RM *</label>
              <input value={noRm} onChange={(e) => setNoRm(e.target.value)} placeholder="00-41-xx-xx" className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white" />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Nama Pasien *</label>
              <input value={namaPasien} onChange={(e) => setNamaPasien(e.target.value)} placeholder="Nama lengkap pasien" className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">JK</label>
              <select value={jenisKelamin} onChange={(e) => setJenisKelamin(e.target.value as 'L' | 'P')} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white">
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Tgl Lahir</label>
              <input type="date" value={tanggalLahir} onChange={(e) => setTanggalLahir(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Jam Daftar</label>
              <input type="time" value={jamDaftar} onChange={(e) => setJamDaftar(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Jam Terima Sampel</label>
              <input type="time" value={jamSamplingTerima} onChange={(e) => setJamSamplingTerima(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Instalasi Asal</label>
              <select value={instalasiAsal} onChange={(e) => setInstalasiAsal(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white">
                {instalasiList.map((i) => <option key={i.id} value={i.nilai}>{i.nilai}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Ruangan / Poli</label>
              <input value={ruanganPoliAsal} onChange={(e) => setRuanganPoliAsal(e.target.value)} placeholder="mis. IGD Bedah" className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Asuransi / Penjamin</label>
              <select value={asuransiJaminan} onChange={(e) => setAsuransiJaminan(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white">
                {asuransiList.map((a) => <option key={a.id} value={a.nilai}>{a.nilai}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Analis / ATLM</label>
              <select value={analisProses} onChange={(e) => setAnalisProses(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white">
                {analisList.map((a) => <option key={a.id} value={a.nilai}>{a.nilai}</option>)}
              </select>
            </div>
            <div ref={dokterBoxRef} className="relative">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Dokter Pengirim</label>
              <div className="relative">
                <input
                  value={dokterPengirim}
                  autoComplete="off"
                  onFocus={() => setDokterOpen(true)}
                  onChange={(e) => {
                    setDokterPengirim(e.target.value);
                    setDokterOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setDokterOpen(false);
                  }}
                  placeholder="Pilih 20 dokter atau ketik dr. ..."
                  className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-2.5 pr-7 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white"
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setDokterOpen((v) => !v)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label="Tampilkan daftar dokter pengirim"
                >
                  <ChevronDown className={`h-3.5 w-3.5 transition ${dokterOpen ? 'rotate-180' : ''}`} />
                </button>
              </div>
              {dokterOpen && (
                <div className="absolute left-0 right-0 z-30 mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg dark:border-white/15 dark:bg-[#0F1E18]">
                  {filteredDokterOptions.length > 0 ? (
                    filteredDokterOptions.map((d) => (
                      <button
                        key={`${d.kode}-${d.nama}`}
                        type="button"
                        onClick={() => {
                          setDokterPengirim(d.nama);
                          setDokterOpen(false);
                        }}
                        className="flex w-full items-start justify-between gap-2 border-b border-slate-100 px-3 py-2 text-left text-[11px] last:border-b-0 hover:bg-emerald-50 dark:border-white/5 dark:hover:bg-emerald-950/40"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-800 dark:text-slate-100">{d.nama}</p>
                          <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                            {d.smf}{d.sip ? ` · SIP: ${d.sip}` : ''}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-[9px] font-semibold text-[#0F766E] dark:text-teal-300">
                          {d.kode}
                        </span>
                      </button>
                    ))
                  ) : (
                    <div className="px-3 py-2 text-[11px] text-slate-400">Tidak ada dokter cocok di daftar resmi.</div>
                  )}
                  {!exactDokterMatch && dokterPengirim.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        const val = dokterPengirim.trim();
                        setCustomDokterList((prev) => [...prev, val]);
                        setDokterPengirim(val);
                        setDokterOpen(false);
                      }}
                      className="w-full border-t border-slate-200 bg-emerald-50/70 px-3 py-2 text-left text-[11px] font-semibold text-[#064E3B] hover:bg-emerald-100 dark:border-white/10 dark:bg-emerald-950/40 dark:text-emerald-200"
                    >
                      + Gunakan nama baru: &ldquo;{dokterPengirim.trim()}&rdquo;
                    </button>
                  )}
                </div>
              )}
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Diagnosa</label>
              <input value={diagnosa} onChange={(e) => setDiagnosa(e.target.value)} placeholder="Diagnosa klinis" className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white" />
            </div>
          </div>

          {/* Multi-test Picker */}
          <div className="rounded-xl border border-emerald-900/10 bg-emerald-50/40 p-3 dark:border-white/10 dark:bg-white/[0.03]">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                <input
                  value={testSearch}
                  onChange={(e) => setTestSearch(e.target.value)}
                  placeholder="Cari dari 85+ pemeriksaan..."
                  className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white"
                />
              </div>
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white"
              >
                <option value="ALL">Semua 9 Kategori</option>
                {LAB_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="grid max-h-52 grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
              {filteredMaster.map((t) => {
                const checked = selectedTests.includes(t.namaPemeriksaan);
                return (
                  <button
                    key={t.kodeTest}
                    type="button"
                    onClick={() => toggleTest(t.namaPemeriksaan)}
                    className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition ${
                      checked
                        ? 'border-[#15803D] bg-[#064E3B] text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-400 dark:border-white/10 dark:bg-[#09130F] dark:text-slate-200'
                    }`}
                  >
                    <span className="truncate pr-2">
                      {t.namaPemeriksaan}
                      {t.isRujukanLuar && <span className={`ml-1 text-[9px] font-bold ${checked ? 'text-amber-200' : 'text-amber-600'}`}>[RUJ]</span>}
                    </span>
                    <span className={`shrink-0 font-mono text-[10px] ${checked ? 'text-emerald-200' : 'text-slate-400'}`}>
                      {Math.round(t.tarifRikjangRp / 1000)}k
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selection summary + Submit */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-2.5 dark:bg-white/5">
            <div className="flex flex-wrap gap-4 text-xs">
              <span>Tarif: <strong className="font-mono text-[#064E3B] dark:text-emerald-300">{formatRupiah(selectionSummary.tarif)}</strong></span>
              <span>Target TAT: <strong className="font-mono">{selectionSummary.maxTat} mnt</strong></span>
              {selectionSummary.hasRujukan && (
                <span className="font-semibold text-amber-700 dark:text-amber-300">Termasuk Rujukan Eksternal</span>
              )}
            </div>
            <button
              type="submit"
              disabled={!canWrite || submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#15803D] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {submitting ? 'Menyimpan...' : 'Simpan ke Antrean'}
            </button>
          </div>
        </form>

        {/* Live Antrean Validasi */}
        <div className="xl:col-span-2 flex flex-col rounded-2xl border border-emerald-900/10 bg-white shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-white/10">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Antrean Sampel Aktif</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Validasi cepat otomatis menghitung TAT lintas tengah malam.
              </p>
            </div>
            <span className="font-mono text-xs font-bold text-[#0F766E] dark:text-teal-300">
              {pendingQueue.length} aktif
            </span>
          </div>
          <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5 max-h-[600px]">
            {pendingQueue.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">Semua sampel telah divalidasi & selesai.</div>
            ) : (
              pendingQueue.map((tx) => (
                <div
                  key={tx.idTransaksi}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-white/[0.03]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-[#064E3B] dark:text-emerald-300">{tx.noRm}</span>
                        <span className={`text-[10px] font-bold ${tx.jenisRequest === 'CITO' ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500'}`}>
                          {tx.jenisRequest}
                        </span>
                        <span className="text-[10px] text-slate-400">• {tx.instalasiAsal}</span>
                      </div>
                      <p className="mt-0.5 truncate text-xs font-semibold text-slate-900 dark:text-white">{tx.namaPasien}</p>
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500 dark:text-slate-400">
                        {tx.daftarPemeriksaan.join(', ')}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                      <Clock className="mr-0.5 inline h-3 w-3" />
                      {tx.jamSamplingTerima || tx.jamDaftar}
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2 dark:border-white/10">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-[#0F766E] dark:text-teal-300">
                      Tahap: {tx.statusSampel}
                    </span>
                    {canWrite && (
                      <div className="flex flex-wrap gap-1.5">
                        {tx.statusSampel === 'Diterima' && (
                          <button type="button" onClick={() => handleAdvanceStatus(tx, 'Diproses')} className="rounded-lg bg-sky-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-sky-700">
                            Proses
                          </button>
                        )}
                        {tx.statusSampel === 'Diproses' && (
                          <button type="button" onClick={() => handleAdvanceStatus(tx, 'Validasi')} className="rounded-lg bg-amber-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-amber-700">
                            Validasi
                          </button>
                        )}
                        <button type="button" onClick={() => handleAdvanceStatus(tx, 'Selesai', false)} className="inline-flex items-center gap-1 rounded-lg bg-[#15803D] px-2 py-1 text-[10px] font-semibold text-white hover:bg-[#064E3B]">
                          <CheckCircle2 className="h-3 w-3" /> Selesai
                        </button>
                        <button type="button" onClick={() => handleAdvanceStatus(tx, 'Selesai', true)} className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-rose-700">
                          <AlertTriangle className="h-3 w-3" /> Kritis TBAK
                        </button>
                        <button type="button" onClick={() => handleAdvanceStatus(tx, 'Reject / Ulang')} className="rounded-lg border border-slate-300 px-2 py-1 text-[10px] font-semibold text-slate-600 hover:bg-slate-200 dark:border-white/15 dark:text-slate-300">
                          Reject
                        </button>
                        {canDelete && (
                          <button type="button" onClick={() => handleDeleteTx(tx)} className="rounded-lg p-1 text-slate-400 hover:text-rose-600">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Modal Auto-Trigger Nilai Kritis TBAK */}
      {tbakModalTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSaveTbak}
            className="w-full max-w-lg space-y-3.5 rounded-2xl border border-rose-200 bg-white p-5 shadow-2xl dark:border-rose-500/40 dark:bg-[#0D1A15]"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="flex items-center gap-1.5 text-sm font-bold text-rose-700 dark:text-rose-400">
                  <AlertTriangle className="h-4 w-4" />
                  Lapor Nilai Kritis — Metode TBaK (INM 1 ≤30 Menit)
                </h4>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {tbakModalTx.noRm} • {tbakModalTx.namaPasien} ({tbakModalTx.instalasiAsal})
                </p>
              </div>
              <button type="button" onClick={() => setTbakModalTx(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold">Parameter Kritis</label>
              <select value={tbakParam} onChange={(e) => setTbakParam(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white">
                {kritisParams.map((k) => <option key={k.id} value={k.nilai}>{k.nilai}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold">Nilai Hasil Kritis *</label>
                <input required value={tbakVal} onChange={(e) => setTbakVal(e.target.value)} placeholder="mis. 6.5 mEq/L" className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white" />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold">Jam Lapor Unit/DPJP</label>
                <input type="time" value={tbakJamLapor} onChange={(e) => setTbakJamLapor(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white" />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold">Nama Penerima Laporan *</label>
              <input required value={tbakPenerima} onChange={(e) => setTbakPenerima(e.target.value)} placeholder="dr. ... / Ns. ..." className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white" />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
              <input type="checkbox" checked={tbakLengkap} onChange={(e) => setTbakLengkap(e.target.checked)} className="rounded border-slate-300 text-[#064E3B]" />
              Metode TBaK lengkap (Tulis, Baca ulang, Konfirmasi DPJP)
            </label>
            <div>
              <label className="mb-1 block text-[11px] font-semibold">Catatan Tindak Lanjut</label>
              <textarea rows={2} value={tbakCatatan} onChange={(e) => setTbakCatatan(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setTbakModalTx(null)} className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 dark:border-white/10 dark:text-slate-300">
                Batal
              </button>
              <button type="submit" className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700">
                Simpan Log TBAK
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
