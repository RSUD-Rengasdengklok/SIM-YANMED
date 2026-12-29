import { useMemo } from 'react';

import { ArrowLeft, Download, Lock, Pencil, Plus, Users } from 'lucide-react';
import type { RmClaimInap, RmClaimJalan, RmDataLock } from '../shared/types';
import {
  dateDiffDays,
  findActiveLockForPeriod,
  normalizeRmKey,
} from '../shared/rmCasemix';

export interface KonsulRowEntry {
  kind: 'inap' | 'jalan';
  id: string;
  noSep: string;
  parentSep: string;
  namaPasien: string;
  noRm: string;
  usiaPasien: string;
  jenisKelamin: string;
  layananLabel: string;
  tanggal: string;
  periodYm: string;
  dpjpKonsul: string;
  icd10: string;
  icd9: string;
  statusKoding: 'Sudah' | 'Belum';
  parentInfo: {
    noSep: string;
    dpjpUtama: string;
    tanggal: string;
    selisihHari: number | null;
  } | null;
  rawInap?: RmClaimInap;
  rawJalan?: RmClaimJalan;
}

interface RmKonsulPanelProps {
  inap: RmClaimInap[];
  jalan: RmClaimJalan[];
  allInap: RmClaimInap[];
  allJalan: RmClaimJalan[];
  locks: RmDataLock[];
  allowWrite: boolean;
  onEditInap: (rec: RmClaimInap) => void;
  onEditJalan: (rec: RmClaimJalan) => void;
  onCreateKonsul: () => void;
  onBackToMonitoring: () => void;
}

export function RmKonsulPanel({
  inap,
  jalan,
  allInap,
  allJalan,
  locks,
  allowWrite,
  onEditInap,
  onEditJalan,
  onCreateKonsul,
  onBackToMonitoring,
}: RmKonsulPanelProps) {
  // Build index of main (non-konsul) records to pair SEP Induk & DPJP Utama (within <= 7 days)
  const parentCandidates = useMemo(() => {
    const list: Array<{ noSep: string; noRmKey: string; dpjp: string; tanggal: string }> = [];
    allInap.forEach((r) => {
      if (r.isKonsulInternal) return;
      list.push({
        noSep: r.noSep,
        noRmKey: normalizeRmKey(r.noRm),
        dpjp: r.namaDpjp,
        tanggal: r.tanggalRegistrasi || r.tanggalAcuanKlaim,
      });
    });
    allJalan.forEach((r) => {
      if (r.isKonsulInternal || r.masukRanapExcluded) return;
      list.push({
        noSep: r.noSep,
        noRmKey: normalizeRmKey(r.noRm),
        dpjp: r.dpjp,
        tanggal: r.tanggalRegistrasi || r.tanggalAcuanKlaim,
      });
    });
    return list;
  }, [allInap, allJalan]);

  const konsulRows = useMemo<KonsulRowEntry[]>(() => {
    const findParent = (parentSep: string, noRm: string, tgl: string) => {
      const cleanParent = (parentSep || '').trim().toUpperCase();
      if (cleanParent) {
        const bySep = parentCandidates.find((c) => c.noSep.toUpperCase() === cleanParent);
        if (bySep) {
          return {
            noSep: bySep.noSep,
            dpjpUtama: bySep.dpjp || '-',
            tanggal: bySep.tanggal,
            selisihHari: dateDiffDays(bySep.tanggal, tgl),
          };
        }
      }
      const rmKey = normalizeRmKey(noRm);
      if (rmKey) {
        const byRm = parentCandidates.find((c) => {
          if (c.noRmKey !== rmKey) return false;
          const diff = dateDiffDays(c.tanggal, tgl);
          return diff !== null && Math.abs(diff) <= 7;
        });
        if (byRm) {
          return {
            noSep: byRm.noSep,
            dpjpUtama: byRm.dpjp || '-',
            tanggal: byRm.tanggal,
            selisihHari: dateDiffDays(byRm.tanggal, tgl),
          };
        }
      }
      if (cleanParent) {
        return { noSep: cleanParent, dpjpUtama: '-', tanggal: '', selisihHari: null };
      }
      return null;
    };

    const rows: KonsulRowEntry[] = [];
    inap
      .filter((r) => Boolean(r.isKonsulInternal))
      .forEach((r) => {
        const tgl = r.tanggalAcuanKlaim || r.tanggalPulang || r.tanggalRegistrasi;
        rows.push({
          kind: 'inap',
          id: r.id,
          noSep: r.noSep,
          parentSep: r.parentSep || '',
          namaPasien: r.namaPasien,
          noRm: r.noRm,
          usiaPasien: r.usiaPasien,
          jenisKelamin: r.jenisKelamin,
          layananLabel: `Rawat Inap · ${r.namaRuangan || '-'}`,
          tanggal: tgl,
          periodYm: r.periodYm,
          dpjpKonsul: r.namaDpjp || '-',
          icd10: r.icd10,
          icd9: r.icd9,
          statusKoding: r.statusKoding,
          parentInfo: findParent(r.parentSep || '', r.noRm, tgl),
          rawInap: r,
        });
      });

    jalan
      .filter((r) => Boolean(r.isKonsulInternal))
      .forEach((r) => {
        const tgl = r.tanggalAcuanKlaim || r.tanggalRegistrasi;
        rows.push({
          kind: 'jalan',
          id: r.id,
          noSep: r.noSep,
          parentSep: r.parentSep || '',
          namaPasien: r.namaPasien,
          noRm: r.noRm,
          usiaPasien: r.usiaPasien,
          jenisKelamin: r.jenisKelamin,
          layananLabel: `Rawat Jalan · ${r.jenisLayanan}`,
          tanggal: tgl,
          periodYm: r.periodYm,
          dpjpKonsul: r.dpjp || '-',
          icd10: r.icd10,
          icd9: r.icd9,
          statusKoding: r.statusKoding,
          parentInfo: findParent(r.parentSep || '', r.noRm, tgl),
          rawJalan: r,
        });
      });

    return rows.sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));
  }, [inap, jalan, parentCandidates]);

  const stats = useMemo(() => {
    const ranap = konsulRows.filter((r) => r.kind === 'inap').length;
    const rajal = konsulRows.filter((r) => r.kind === 'jalan').length;
    const coded = konsulRows.filter((r) => r.statusKoding === 'Sudah').length;
    const linked = konsulRows.filter((r) => Boolean(r.parentInfo)).length;
    return { total: konsulRows.length, ranap, rajal, coded, uncoded: konsulRows.length - coded, linked };
  }, [konsulRows]);

  const handleExportExcel = async () => {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        konsulRows.map((r) => ({
          ID_Konsul: r.noSep,
          SEP_Induk: r.parentInfo?.noSep || r.parentSep || '-',
          DPJP_Utama: r.parentInfo?.dpjpUtama || '-',
          DPJP_Konsul: r.dpjpKonsul,
          Nama_Pasien: r.namaPasien,
          No_RM: r.noRm,
          Layanan: r.layananLabel,
          Tanggal: r.tanggal,
          ICD_10_Konsul: r.icd10,
          ICD_9_Konsul: r.icd9,
          Status_Koding: r.statusKoding,
        }))
      ),
      'Konsul_Internal_2DPJP'
    );
    const stamp = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `RM_Konsul_Internal_2DPJP_${stamp}.xlsx`);
  };

  return (
    <div className="space-y-4">
      {/* Emerald Hero Summary */}
      <div className="bg-[#064E3B] dark:bg-[#0D3B28] text-white rounded-3xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        <div className="lg:col-span-7 space-y-1">
          <p className="text-[11px] font-semibold text-emerald-200">
            Tampilan Khusus Konsul Internal · Pasien 2 DPJP / Rawat Bersama (≤ 7 Hari)
          </p>
          <h3 className="text-base font-bold">
            Kendali Koding Berkas Konsul Internal &amp; Rawat Bersama
          </h3>
          <p className="text-xs text-emerald-100/90 leading-relaxed">
            Menampilkan seluruh baris koding dokter ke-2 (<span className="font-mono">KONSUL_</span> /{' '}
            <span className="font-mono">RB_</span>) terpisah dari penghitungan jumlah SEP klaim utama,
            disandingkan langsung dengan SEP Induk dan DPJP Utama pasien.
          </p>
        </div>

        <div className="lg:col-span-5 grid grid-cols-3 gap-2.5">
          <div className="bg-white/10 rounded-2xl p-3">
            <p className="text-[11px] text-emerald-100">Total Konsul</p>
            <p className="text-xl font-bold font-mono tabular-nums mt-0.5">{stats.total}</p>
            <p className="text-[11px] font-mono text-emerald-200 mt-0.5">
              RI: {stats.ranap} · RJ: {stats.rajal}
            </p>
          </div>
          <div className="bg-white/10 rounded-2xl p-3">
            <p className="text-[11px] text-emerald-100">Sudah Koding</p>
            <p className="text-xl font-bold font-mono tabular-nums text-emerald-300 mt-0.5">{stats.coded}</p>
            <p className="text-[11px] font-mono text-amber-200 mt-0.5">Belum: {stats.uncoded}</p>
          </div>
          <div className="bg-white/10 rounded-2xl p-3">
            <p className="text-[11px] text-emerald-100">SEP Induk</p>
            <p className="text-xl font-bold font-mono tabular-nums mt-0.5">{stats.linked}</p>
            <p className="text-[11px] text-emerald-200 mt-0.5">Terhubung</p>
          </div>
        </div>
      </div>

      {/* Comparison Table Card */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl overflow-hidden">
        <div className="p-4 border-b border-[#E6EEE9] dark:border-[#1E3129] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-[#15803D] dark:text-[#34D399]" />
              Persandingan Pasien Konsul Internal (DPJP Utama vs DPJP Konsul)
            </h4>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
              Klik <strong>Input ICD Konsul</strong> pada baris mana pun untuk mengisi kode ICD-10 &amp; ICD-9-CM khusus dokter konsultan.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {allowWrite && (
              <button
                type="button"
                onClick={onCreateKonsul}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-[#064E3B] dark:bg-[#15803D] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Konsul 2 DPJP
              </button>
            )}
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-[#EAF5EE] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export Excel Konsul
            </button>
            <button
              type="button"
              onClick={onBackToMonitoring}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Semua Berkas
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                <th className="py-3 px-3">Pasien &amp; No. RM</th>
                <th className="py-3 px-3">Layanan &amp; Tanggal</th>
                <th className="py-3 px-3">Acuan Klaim (SEP Induk &amp; DPJP Utama)</th>
                <th className="py-3 px-3">Baris Konsul (ID &amp; DPJP Konsul)</th>
                <th className="py-3 px-3">ICD-10 &amp; ICD-9 Konsul</th>
                <th className="py-3 px-3">Status Koding</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
              {konsulRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#55695E] dark:text-[#9BB2A5]">
                    Belum ada baris Konsul Internal (2 DPJP) pada periode &amp; filter yang dipilih.
                  </td>
                </tr>
              ) : (
                konsulRows.map((row) => {
                  const lock = findActiveLockForPeriod(locks, 'CBGS_REGULER', row.periodYm);
                  return (
                    <tr key={`${row.kind}-${row.id}`} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]">
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-[#0F1E17] dark:text-white">{row.namaPasien}</p>
                        <p className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5]">
                          {row.noRm || '-'}
                          {row.jenisKelamin ? ` · ${row.jenisKelamin === 'Laki-laki' ? 'L' : 'P'}` : ''}
                          {row.usiaPasien ? ` · ${row.usiaPasien}` : ''}
                        </p>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <p className="text-[#0F1E17] dark:text-white font-medium">{row.layananLabel}</p>
                        <p className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5] flex items-center gap-1">
                          {row.tanggal || row.periodYm}
                          {lock && <Lock className="w-3 h-3 text-amber-600" />}
                        </p>
                      </td>
                      <td className="py-2.5 px-3">
                        {row.parentInfo ? (
                          <div>
                            <p className="font-mono font-semibold text-[#0F1E17] dark:text-white">
                              {row.parentInfo.noSep}
                            </p>
                            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                              {row.parentInfo.dpjpUtama}
                              {row.parentInfo.selisihHari !== null
                                ? ` · H+${Math.abs(row.parentInfo.selisihHari)}`
                                : ''}
                            </p>
                          </div>
                        ) : (
                          <span className="text-[#55695E] dark:text-[#9BB2A5]">Belum tertaut SEP Induk</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-mono font-semibold text-[#15803D] dark:text-[#34D399]">{row.noSep}</p>
                        <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">{row.dpjpKonsul}</p>
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums">
                        {row.statusKoding === 'Sudah' ? (
                          <div>
                            <p className="font-bold text-[#15803D] dark:text-[#34D399]">{row.icd10 || '-'}</p>
                            {row.icd9 && (
                              <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">ICD-9: {row.icd9}</p>
                            )}
                          </div>
                        ) : (
                          <span className="font-semibold text-amber-700 dark:text-amber-300">Belum Dicoding</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`font-bold ${
                            row.statusKoding === 'Sudah'
                              ? 'text-[#15803D] dark:text-[#34D399]'
                              : 'text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {row.statusKoding === 'Sudah' ? 'Sudah Dicoding' : 'Belum Dicoding'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        {allowWrite && (
                          <button
                            type="button"
                            disabled={Boolean(lock)}
                            onClick={() => {
                              if (row.kind === 'inap' && row.rawInap) onEditInap(row.rawInap);
                              else if (row.kind === 'jalan' && row.rawJalan) onEditJalan(row.rawJalan);
                            }}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer disabled:opacity-40 ${
                              row.statusKoding === 'Belum'
                                ? 'bg-[#064E3B] dark:bg-[#15803D] text-white'
                                : 'border border-[#DCE5DF] dark:border-[#243B31] text-[#0F1E17] dark:text-white hover:border-[#15803D]'
                            }`}
                          >
                            <Pencil className="w-3 h-3" />
                            {row.statusKoding === 'Belum' ? 'Input ICD Konsul' : 'Edit'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
