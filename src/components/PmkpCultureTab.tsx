import React, { useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Lock,
  Plus,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { UserProfile } from '../shared/types';
import {
  AHRQ_DEMOGRAFI,
  AHRQ_QUESTIONS,
  AHRQ_SECTIONS,
  AhrqAnalyticsSummary,
  AhrqCategoryLevel,
  PmkpCultureSurveyResponse,
} from '../shared/pmkp';
import { apiFetch } from '../lib/api';

interface PmkpCultureTabProps {
  user: UserProfile;
  responses: PmkpCultureSurveyResponse[];
  analytics: AhrqAnalyticsSummary;
  onRefresh: () => void;
  onToast: (type: 'success' | 'error' | 'info', msg: string) => void;
}

function getLevelStyle(level: AhrqCategoryLevel): {
  text: string;
  bar: string;
  surface: string;
  shortLabel: string;
} {
  if (level === 'STRENGTH') {
    return {
      text: 'text-[#15803D] dark:text-[#4ADE80]',
      bar: 'bg-[#15803D] dark:bg-[#22C55E]',
      surface: 'bg-[#F0FDF4] dark:bg-[#0F2419] border-[#BBF7D0] dark:border-[#1E4631]',
      shortLabel: 'Strength (>75%)',
    };
  }
  if (level === 'NEUTRAL') {
    return {
      text: 'text-[#B45309] dark:text-[#FBBF24]',
      bar: 'bg-[#D97706] dark:bg-[#F59E0B]',
      surface: 'bg-[#FFFBEB] dark:bg-[#261D0C] border-[#FDE68A] dark:border-[#4D3A14]',
      shortLabel: 'Neutral (50–75%)',
    };
  }
  return {
    text: 'text-[#B91C1C] dark:text-[#F87171]',
    bar: 'bg-[#DC2626] dark:bg-[#EF4444]',
    surface: 'bg-[#FEF2F2] dark:bg-[#2A1215] border-[#FECACA] dark:border-[#5C1D24]',
    shortLabel: 'Weakness (<50%)',
  };
}

export const PmkpCultureTab: React.FC<PmkpCultureTabProps> = ({
  user,
  responses,
  analytics,
  onRefresh,
  onToast,
}) => {
  const [showSurveyModal, setShowSurveyModal] = useState(false);
  const [sectionFilter, setSectionFilter] = useState<'ALL' | 'A' | 'B' | 'C' | 'D' | 'E'>('ALL');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Anonymous form state
  const [unitUtama, setUnitUtama] = useState<string>(AHRQ_DEMOGRAFI.unitUtama[0]);
  const [masaKerja, setMasaKerja] = useState<string>(AHRQ_DEMOGRAFI.masaKerja[1]);
  const [profesi, setProfesi] = useState<string>(AHRQ_DEMOGRAFI.profesi[1]);
  const [profesiLainnya, setProfesiLainnya] = useState<string>('');
  const [answers, setAnswers] = useState<Record<string, number>>({});

  const canDelete = user.role === 'SUPER_ADMIN' || user.role === 'MANAJEMEN';

  const answeredCount = Object.keys(answers).length;
  const totalQuestions = AHRQ_QUESTIONS.length;
  const allAnswered = answeredCount === totalQuestions;

  const openModal = () => {
    setUnitUtama(AHRQ_DEMOGRAFI.unitUtama[0]);
    setMasaKerja(AHRQ_DEMOGRAFI.masaKerja[1]);
    setProfesi(AHRQ_DEMOGRAFI.profesi[1]);
    setProfesiLainnya('');
    setAnswers({});
    setShowSurveyModal(true);
  };

  const handleAnswer = (qId: string, val: number) => {
    setAnswers((prev) => ({ ...prev, [qId]: val }));
  };

  const handleSubmitSurvey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allAnswered) {
      onToast('error', `Mohon lengkapi seluruh ${totalQuestions} butir pertanyaan (baru terisi ${answeredCount}).`);
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch('/api/pmkp/culture', {
        method: 'POST',
        body: JSON.stringify({
          periodYear: new Date().getFullYear(),
          unitUtama,
          masaKerja,
          profesi,
          profesiLainnya: profesi === 'Lainnya' ? profesiLainnya.trim() : undefined,
          answers,
        }),
      });
      onToast('success', 'Respon survei budaya keselamatan tersimpan secara anonim.');
      setShowSurveyModal(false);
      onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan survei.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteResponse = async (id: string) => {
    try {
      await apiFetch(`/api/pmkp/culture/${encodeURIComponent(id)}`, { method: 'DELETE' });
      onToast('success', 'Data respon survei dihapus.');
      setConfirmDeleteId(null);
      onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus data survei.');
    }
  };

  const overallStyle = getLevelStyle(analytics.overallCategory.level);
  const nonPunitiveLevel: AhrqCategoryLevel =
    analytics.nonPunitiveItemRate > 75
      ? 'STRENGTH'
      : analytics.nonPunitiveItemRate >= 50
        ? 'NEUTRAL'
        : 'WEAKNESS';
  const nonPunitiveStyle = getLevelStyle(nonPunitiveLevel);

  const strongestSection = [...analytics.bySection].sort((a, b) => b.positiveRate - a.positiveRate)[0];
  const weakestQuestion = [...analytics.byQuestion].sort((a, b) => a.positiveRate - b.positiveRate)[0];
  const filteredQuestions =
    sectionFilter === 'ALL'
      ? analytics.byQuestion
      : analytics.byQuestion.filter((q) => q.section === sectionFilter);

  return (
    <div className="space-y-5">
      {/* Top Banner + CTA */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#DCE5DF] bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#243B31] dark:bg-[#111E18]">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#064E3B] dark:text-[#6EE7B7]">
            <Lock className="h-3.5 w-3.5" />
            <span>Kuesioner AHRQ Anonim · Lampiran 2 Pedoman PMKP 2025</span>
          </div>
          <p className="text-sm text-[#374151] dark:text-[#D1D5DB]">
            Pengolahan menggunakan standar <strong className="font-semibold">% Respon Positif</strong> (skor 4 &amp; 5) dengan{' '}
            <strong className="font-semibold">Reverse Scoring otomatis (6 − skor)</strong> pada 8 butir negatif (A6, A8, B3, B4, C5, E3, E4, E6). Identitas pengisi tidak direkam.
          </p>
        </div>
        <button
          type="button"
          onClick={openModal}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#064E3B] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#04392B] dark:bg-[#15803D] dark:hover:bg-[#166534]"
        >
          <Plus className="h-4 w-4" />
          <span>Isi Survei Anonim (28 Butir)</span>
        </button>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[#DCE5DF] bg-white p-4 dark:border-[#243B31] dark:bg-[#111E18]">
          <div className="flex items-center justify-between text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
            <span>Total Responden Anonim</span>
            <Users className="h-4 w-4 text-[#15803D] dark:text-[#4ADE80]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#0F1F18] dark:text-white">
            {analytics.respondentCount}
          </div>
          <div className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            28 butir · Bagian A–E &amp; Demografi F
          </div>
        </div>

        <div className="rounded-xl border border-[#DCE5DF] bg-white p-4 dark:border-[#243B31] dark:bg-[#111E18]">
          <div className="flex items-center justify-between text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
            <span>Indeks Budaya Keselamatan RS</span>
            <CheckCircle2 className="h-4 w-4 text-[#15803D] dark:text-[#4ADE80]" />
          </div>
          <div className={`mt-2 font-mono text-2xl font-bold tabular-nums ${overallStyle.text}`}>
            {analytics.overallPositiveRate.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            {analytics.overallCategory.label}
          </div>
        </div>

        <div className="rounded-xl border border-[#DCE5DF] bg-white p-4 dark:border-[#243B31] dark:bg-[#111E18]">
          <div className="flex items-center justify-between text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
            <span>Respon Non-Punitif (Butir A6)</span>
            <ShieldAlert className="h-4 w-4 text-[#DC2626] dark:text-[#F87171]" />
          </div>
          <div className={`mt-2 font-mono text-2xl font-bold tabular-nums ${nonPunitiveStyle.text}`}>
            {analytics.nonPunitiveItemRate.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            {nonPunitiveStyle.shortLabel} · Reverse Scored
          </div>
        </div>

        <div className="rounded-xl border border-[#DCE5DF] bg-white p-4 dark:border-[#243B31] dark:bg-[#111E18]">
          <div className="flex items-center justify-between text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
            <span>Dimensi Tertinggi · Terlemah</span>
            <ClipboardList className="h-4 w-4 text-[#064E3B] dark:text-[#6EE7B7]" />
          </div>
          <div className="mt-2 truncate text-sm font-semibold text-[#0F1F18] dark:text-white">
            {strongestSection ? `Bagian ${strongestSection.sectionId} (${strongestSection.positiveRate.toFixed(1)}%)` : '—'}
          </div>
          <div className="mt-1 truncate text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            {weakestQuestion ? `Perlu fokus: ${weakestQuestion.id} (${weakestQuestion.positiveRate.toFixed(1)}%)` : 'Belum ada data'}
          </div>
        </div>
      </div>

      {/* Section Breakdown & Unit Breakdown */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Per Section */}
        <div className="rounded-xl border border-[#DCE5DF] bg-white p-5 lg:col-span-7 dark:border-[#243B31] dark:bg-[#111E18]">
          <div className="flex items-center justify-between border-b border-[#E5ECE8] pb-3 dark:border-[#243B31]">
            <div>
              <h3 className="text-sm font-semibold text-[#0F1F18] dark:text-white">
                Capaian % Respon Positif per Dimensi (Bagian A–E)
              </h3>
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                Acuan AHRQ: &gt;75% Strength · 50%–75% Neutral · &lt;50% Weakness
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-4">
            {analytics.bySection.map((sec) => {
              const st = getLevelStyle(sec.category.level);
              return (
                <div key={sec.sectionId} className="space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium text-[#0F1F18] dark:text-white">{sec.title}</span>
                    <span className="font-mono text-xs tabular-nums text-[#6B7280] dark:text-[#9CA3AF]">
                      <strong className={`text-sm font-bold ${st.text}`}>{sec.positiveRate.toFixed(1)}%</strong>
                      {' · '}
                      {sec.positiveAnswers}/{sec.totalAnswers} positif · {st.shortLabel}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#E8F0EB] dark:bg-[#1B2F26]">
                    <div
                      className={`h-full rounded-full transition-all ${st.bar}`}
                      style={{ width: `${Math.min(100, Math.max(0, sec.positiveRate))}%` }}
                    />
                  </div>
                  <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">{sec.category.action}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Per Unit */}
        <div className="rounded-xl border border-[#DCE5DF] bg-white p-5 lg:col-span-5 dark:border-[#243B31] dark:bg-[#111E18]">
          <div className="border-b border-[#E5ECE8] pb-3 dark:border-[#243B31]">
            <h3 className="text-sm font-semibold text-[#0F1F18] dark:text-white">
              Indeks Budaya per Unit Utama
            </h3>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              Diurutkan dari % respon positif tertinggi
            </p>
          </div>

          <div className="mt-3 divide-y divide-[#EEF3F0] dark:divide-[#1E332A]">
            {analytics.byUnit.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                Belum ada respon survei.
              </p>
            ) : (
              analytics.byUnit.map((u) => {
                const st = getLevelStyle(u.category.level);
                return (
                  <div key={u.unitUtama} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[#0F1F18] dark:text-white">
                        {u.unitUtama}
                      </div>
                      <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                        {u.respondents} responden · {st.shortLabel}
                      </div>
                    </div>
                    <div className={`font-mono text-sm font-bold tabular-nums ${st.text}`}>
                      {u.positiveRate.toFixed(1)}%
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Detailed 28-Item Table */}
      <div className="rounded-xl border border-[#DCE5DF] bg-white dark:border-[#243B31] dark:bg-[#111E18]">
        <div className="flex flex-col gap-3 border-b border-[#E5ECE8] p-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#243B31]">
          <div>
            <h3 className="text-sm font-semibold text-[#0F1F18] dark:text-white">
              Rincian 28 Butir Pertanyaan AHRQ
            </h3>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              Butir bertanda Reverse Score dibalik otomatis sebelum klasifikasi respon positif (4 &amp; 5).
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'A', 'B', 'C', 'D', 'E'] as const).map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setSectionFilter(sec)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  sectionFilter === sec
                    ? 'bg-[#064E3B] text-white dark:bg-[#15803D]'
                    : 'border border-[#DCE5DF] bg-white text-[#374151] hover:bg-[#F3F8F5] dark:border-[#243B31] dark:bg-[#0D1813] dark:text-[#D1D5DB]'
                }`}
              >
                {sec === 'ALL' ? 'Semua (28)' : `Bagian ${sec}`}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E5ECE8] bg-[#F6FAF7] text-xs font-semibold uppercase tracking-wide text-[#4B5563] dark:border-[#243B31] dark:bg-[#0D1813] dark:text-[#9CA3AF]">
              <tr>
                <th className="px-4 py-2.5 w-20">Kode</th>
                <th className="px-4 py-2.5">Pernyataan Kuesioner</th>
                <th className="px-4 py-2.5 w-32">Skoring</th>
                <th className="px-4 py-2.5 text-right w-28">% Positif</th>
                <th className="px-4 py-2.5 w-44">Kategori AHRQ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1E332A]">
              {filteredQuestions.map((q) => {
                const st = getLevelStyle(q.category.level);
                return (
                  <tr key={q.id} className="hover:bg-[#F9FCFA] dark:hover:bg-[#15241D]">
                    <td className="px-4 py-2.5 font-mono text-xs font-semibold text-[#064E3B] dark:text-[#6EE7B7]">
                      {q.id}
                    </td>
                    <td className="px-4 py-2.5 text-[#1F2937] dark:text-[#E5E7EB]">{q.text}</td>
                    <td className="px-4 py-2.5 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                      {q.isNegative ? (
                        <span className="font-semibold text-[#B45309] dark:text-[#FBBF24]">
                          Negatif (6 − skor)
                        </span>
                      ) : (
                        <span>Positif (Langsung)</span>
                      )}
                    </td>
                    <td className={`px-4 py-2.5 text-right font-mono font-bold tabular-nums ${st.text}`}>
                      {q.positiveRate.toFixed(1)}%
                    </td>
                    <td className={`px-4 py-2.5 text-xs font-semibold ${st.text}`}>
                      {q.category.label}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Anonymous Responses Archive (Demographics Only) */}
      <div className="rounded-xl border border-[#DCE5DF] bg-white dark:border-[#243B31] dark:bg-[#111E18]">
        <div className="border-b border-[#E5ECE8] p-4 dark:border-[#243B31]">
          <h3 className="text-sm font-semibold text-[#0F1F18] dark:text-white">
            Rekap Partisipasi Survei Anonim ({responses.length} Responden)
          </h3>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            Hanya menampilkan demografi agregat (Unit Utama, Profesi, Masa Kerja) tanpa nama atau akun pengisi.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E5ECE8] bg-[#F6FAF7] text-xs font-semibold uppercase tracking-wide text-[#4B5563] dark:border-[#243B31] dark:bg-[#0D1813] dark:text-[#9CA3AF]">
              <tr>
                <th className="px-4 py-2.5">ID Anonim</th>
                <th className="px-4 py-2.5">Tanggal</th>
                <th className="px-4 py-2.5">Unit Utama</th>
                <th className="px-4 py-2.5">Profesi</th>
                <th className="px-4 py-2.5">Masa Kerja</th>
                {canDelete && <th className="px-4 py-2.5 text-right w-28">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1E332A]">
              {responses.length === 0 ? (
                <tr>
                  <td colSpan={canDelete ? 6 : 5} className="px-4 py-8 text-center text-sm text-[#6B7280]">
                    Belum ada partisipasi survei yang masuk.
                  </td>
                </tr>
              ) : (
                responses.slice(0, 30).map((r) => (
                  <tr key={r.id} className="hover:bg-[#F9FCFA] dark:hover:bg-[#15241D]">
                    <td className="px-4 py-2.5 font-mono text-xs text-[#4B5563] dark:text-[#9CA3AF]">{r.id}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                      {r.submittedAt.slice(0, 10)}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-[#0F1F18] dark:text-white">{r.unitUtama}</td>
                    <td className="px-4 py-2.5 text-[#374151] dark:text-[#D1D5DB]">
                      {r.profesi === 'Lainnya' && r.profesiLainnya ? `Lainnya (${r.profesiLainnya})` : r.profesi}
                    </td>
                    <td className="px-4 py-2.5 text-[#374151] dark:text-[#D1D5DB]">{r.masaKerja}</td>
                    {canDelete && (
                      <td className="px-4 py-2.5 text-right">
                        {confirmDeleteId === r.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeleteResponse(r.id)}
                              className="rounded bg-[#DC2626] px-2 py-0.5 text-xs font-semibold text-white hover:bg-[#B91C1C]"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded border border-[#DCE5DF] px-2 py-0.5 text-xs text-[#4B5563] dark:border-[#243B31] dark:text-[#D1D5DB]"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(r.id)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#B91C1C] hover:underline dark:text-[#F87171]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Hapus</span>
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Anonymous Survey Modal */}
      {showSurveyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#DCE5DF] bg-white shadow-xl dark:border-[#243B31] dark:bg-[#111E18]">
            <div className="flex items-center justify-between border-b border-[#E5ECE8] px-5 py-4 dark:border-[#243B31]">
              <div>
                <h3 className="text-base font-bold text-[#0F1F18] dark:text-white">
                  Kuesioner Survei Budaya Keselamatan Pasien (AHRQ)
                </h3>
                <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                  Sifat: Anonim &amp; Rahasia · Terisi {answeredCount} dari {totalQuestions} butir
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSurveyModal(false)}
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F8F5] dark:hover:bg-[#1B2F26]"
                aria-label="Tutup modal survei"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitSurvey} className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
              {/* Bagian F Demografi */}
              <div className="rounded-lg border border-[#DCE5DF] bg-[#F6FAF7] p-4 dark:border-[#243B31] dark:bg-[#0D1813]">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#064E3B] dark:text-[#6EE7B7]">
                  Bagian F: Data Demografi (Wajib · Tanpa Nama)
                </h4>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                      Unit Kerja Utama
                    </label>
                    <select
                      value={unitUtama}
                      onChange={(e) => setUnitUtama(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-2 text-sm text-[#0F1F18] focus:border-[#15803D] focus:outline-none dark:border-[#243B31] dark:bg-[#111E18] dark:text-white"
                    >
                      {AHRQ_DEMOGRAFI.unitUtama.map((u) => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                      Profesi / Posisi
                    </label>
                    <select
                      value={profesi}
                      onChange={(e) => setProfesi(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-2 text-sm text-[#0F1F18] focus:border-[#15803D] focus:outline-none dark:border-[#243B31] dark:bg-[#111E18] dark:text-white"
                    >
                      {AHRQ_DEMOGRAFI.profesi.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                      Masa Kerja di RSUD
                    </label>
                    <select
                      value={masaKerja}
                      onChange={(e) => setMasaKerja(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-2 text-sm text-[#0F1F18] focus:border-[#15803D] focus:outline-none dark:border-[#243B31] dark:bg-[#111E18] dark:text-white"
                    >
                      {AHRQ_DEMOGRAFI.masaKerja.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>
                </div>
                {profesi === 'Lainnya' && (
                  <div className="mt-3">
                    <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                      Sebutkan Profesi Lainnya
                    </label>
                    <input
                      type="text"
                      value={profesiLainnya}
                      onChange={(e) => setProfesiLainnya(e.target.value)}
                      placeholder="Contoh: Elektromedis / Sanitasi / IT"
                      className="mt-1 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-2 text-sm text-[#0F1F18] focus:border-[#15803D] focus:outline-none dark:border-[#243B31] dark:bg-[#111E18] dark:text-white"
                    />
                  </div>
                )}
              </div>

              {/* Sections A - E */}
              {AHRQ_SECTIONS.map((sec) => {
                const secQuestions = AHRQ_QUESTIONS.filter((q) => q.section === sec.id);
                return (
                  <div key={sec.id} className="space-y-3">
                    <div className="border-b border-[#E5ECE8] pb-2 dark:border-[#243B31]">
                      <h4 className="text-sm font-bold text-[#064E3B] dark:text-[#6EE7B7]">{sec.title}</h4>
                      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                        Skala: {sec.scaleLabels.join(' · ')}
                      </p>
                    </div>
                    <div className="divide-y divide-[#EEF3F0] dark:divide-[#1E332A]">
                      {secQuestions.map((q) => (
                        <div key={q.id} className="py-3 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                          <div className="pr-3 text-sm text-[#1F2937] dark:text-[#E5E7EB]">
                            <span className="mr-2 font-mono text-xs font-bold text-[#064E3B] dark:text-[#6EE7B7]">
                              {q.id}
                            </span>
                            {q.text}
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {[1, 2, 3, 4, 5].map((val) => {
                              const selected = answers[q.id] === val;
                              return (
                                <button
                                  key={val}
                                  type="button"
                                  onClick={() => handleAnswer(q.id, val)}
                                  title={sec.scaleLabels[val - 1]}
                                  className={`h-8 w-10 rounded-md border text-xs font-mono font-semibold transition ${
                                    selected
                                      ? 'border-[#064E3B] bg-[#064E3B] text-white dark:border-[#22C55E] dark:bg-[#15803D]'
                                      : 'border-[#DCE5DF] bg-white text-[#374151] hover:bg-[#F3F8F5] dark:border-[#243B31] dark:bg-[#0D1813] dark:text-[#D1D5DB]'
                                  }`}
                                >
                                  {val}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}

              <div className="sticky bottom-0 -mx-5 flex items-center justify-between border-t border-[#E5ECE8] bg-white px-5 py-3.5 dark:border-[#243B31] dark:bg-[#111E18]">
                <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                  Progress pengisian:{' '}
                  <strong className="font-mono text-[#0F1F18] dark:text-white">
                    {answeredCount}/{totalQuestions}
                  </strong>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSurveyModal(false)}
                    className="rounded-lg border border-[#DCE5DF] px-4 py-2 text-sm font-medium text-[#374151] hover:bg-[#F3F8F5] dark:border-[#243B31] dark:text-[#D1D5DB] dark:hover:bg-[#1B2F26]"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={!allAnswered || submitting}
                    className="rounded-lg bg-[#064E3B] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#04392B] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#15803D] dark:hover:bg-[#166534]"
                  >
                    {submitting ? 'Menyimpan...' : 'Kirim Survei Anonim'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
