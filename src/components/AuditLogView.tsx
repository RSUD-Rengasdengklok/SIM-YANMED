import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, ShieldAlert } from 'lucide-react';
import { AuditLogItem, UnitCode } from '../shared/types';
import { HOSPITAL_UNITS, ROLE_LABELS, UNIT_MAP } from '../shared/unitsData';

interface AuditLogViewProps {
  logs: AuditLogItem[];
  unitScope: UnitCode | 'ALL';
}

const ACTION_COLORS: Record<AuditLogItem['action'], string> = {
  INSERT: 'text-[#15803D] dark:text-[#34D399]',
  UPDATE: 'text-sky-600 dark:text-sky-400',
  DELETE: 'text-red-600 dark:text-red-400',
  LOGIN: 'text-slate-600 dark:text-slate-300',
  EXPORT: 'text-amber-600 dark:text-amber-400',
  RBAC: 'text-purple-600 dark:text-purple-400',
};

export function AuditLogView({ logs, unitScope }: AuditLogViewProps) {
  const [actionFilter, setActionFilter] = useState<'ALL' | AuditLogItem['action']>('ALL');
  const [selectedUnit, setSelectedUnit] = useState<UnitCode | 'ALL'>(unitScope);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (actionFilter !== 'ALL' && l.action !== actionFilter) return false;
      if (selectedUnit !== 'ALL' && l.unitCode !== selectedUnit && l.unitCode !== 'ALL') return false;
      if (
        q &&
        !l.summary.toLowerCase().includes(q) &&
        !l.actorName.toLowerCase().includes(q) &&
        !l.entityId.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [logs, actionFilter, selectedUnit, search]);

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#0F1E17] dark:text-white">Jejak Audit Sistem (Append-Only)</h2>
            <p className="text-sm text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
              {filtered.length} entri tercatat · Setiap INSERT, UPDATE, DELETE, EXPORT, dan perubahan RBAC tidak dapat dihapus
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari ID record, nama aktor, atau ringkasan perubahan..."
          className="flex-1 min-w-[240px] px-4 py-2.5 rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white"
        />

        <div className="flex flex-wrap items-center gap-1 bg-white dark:bg-[#111D18] p-1 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31]">
          {(['ALL', 'INSERT', 'UPDATE', 'DELETE', 'EXPORT', 'LOGIN', 'RBAC'] as const).map((act) => (
            <button
              key={act}
              type="button"
              onClick={() => setActionFilter(act)}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                actionFilter === act
                  ? 'bg-[#15803D] text-white'
                  : 'text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
              }`}
            >
              {act === 'ALL' ? 'Semua' : act}
            </button>
          ))}
        </div>

        <select
          value={selectedUnit}
          onChange={(e) => setSelectedUnit(e.target.value as UnitCode | 'ALL')}
          className="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white"
        >
          <option value="ALL">Semua Unit</option>
          {HOSPITAL_UNITS.map((u) => (
            <option key={u.code} value={u.code}>{u.shortName}</option>
          ))}
        </select>
      </div>

      {/* Log Table */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                <th className="py-3.5 px-4">Waktu WIB</th>
                <th className="py-3.5 px-4">Aksi</th>
                <th className="py-3.5 px-4">Unit</th>
                <th className="py-3.5 px-4">Pengguna / Role</th>
                <th className="py-3.5 px-4">Ringkasan Perubahan</th>
                <th className="py-3.5 px-4 text-right">Diff JSON</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#55695E] dark:text-[#9BB2A5]">
                    Belum ada log audit yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                filtered.slice(0, 150).map((log) => {
                  const isExpanded = expandedId === log.id;
                  const hasDiff = Boolean(log.oldData || log.newData);
                  return (
                    <>
                      <tr key={log.id} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]">
                        <td className="py-3 px-4 font-mono text-xs text-[#55695E] dark:text-[#9BB2A5] whitespace-nowrap">
                          {log.timestamp}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`font-mono text-xs font-bold ${ACTION_COLORS[log.action]}`}>
                            {log.action}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs font-medium text-[#0F1E17] dark:text-white whitespace-nowrap">
                          {log.unitCode === 'ALL' ? 'Lintas Unit' : UNIT_MAP[log.unitCode]?.shortName || log.unitCode}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-xs text-[#0F1E17] dark:text-white">{log.actorName}</div>
                          <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                            {ROLE_LABELS[log.actorRole] || log.actorRole}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-xs text-[#0F1E17] dark:text-white">{log.summary}</div>
                          <div className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
                            {log.entity} · {log.entityId}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {hasDiff ? (
                            <button
                              type="button"
                              onClick={() => setExpandedId(isExpanded ? null : log.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-medium text-[#15803D] dark:text-[#34D399] hover:bg-[#E8F5EC] dark:hover:bg-[#163125] cursor-pointer whitespace-nowrap shrink-0"
                            >
                              {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                              {isExpanded ? 'Tutup' : 'Lihat Diff'}
                            </button>
                          ) : (
                            <span className="text-xs text-[#94A3B8]">—</span>
                          )}
                        </td>
                      </tr>
                      {isExpanded && hasDiff && (
                        <tr key={`${log.id}-diff`} className="bg-[#FAFBF9] dark:bg-[#0D1713]">
                          <td colSpan={6} className="p-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                              <div className="rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] bg-white dark:bg-[#111D18] p-3">
                                <p className="font-bold text-red-600 dark:text-red-400 mb-1.5">Data Sebelum (Before)</p>
                                <pre className="font-mono text-[11px] text-[#334155] dark:text-slate-300 overflow-x-auto max-h-56 whitespace-pre-wrap break-all">
                                  {log.oldData ? JSON.stringify(log.oldData, null, 2) : '(Tidak ada — record baru)'}
                                </pre>
                              </div>
                              <div className="rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] bg-white dark:bg-[#111D18] p-3">
                                <p className="font-bold text-[#15803D] dark:text-[#34D399] mb-1.5">Data Sesudah (After)</p>
                                <pre className="font-mono text-[11px] text-[#334155] dark:text-slate-300 overflow-x-auto max-h-56 whitespace-pre-wrap break-all">
                                  {log.newData ? JSON.stringify(log.newData, null, 2) : '(Dihapus dari tabel aktif)'}
                                </pre>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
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
