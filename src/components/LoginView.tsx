import { FormEvent, useEffect, useState } from 'react';
import { ArrowRight, Building2, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { RoleCode, UnitCode, UserProfile } from '../shared/types';
import { ROLE_LABELS, UNIT_MAP } from '../shared/unitsData';

interface DemoAccount {
  username: string;
  namaLengkap: string;
  jabatan: string;
  role: RoleCode;
  unitCode: UnitCode | 'ALL';
}

interface LoginSuccessPayload {
  token: string;
  user: UserProfile;
  permissions: Record<string, boolean>;
  mode: 'demo' | 'supabase';
}

interface LoginViewProps {
  onSuccess: (payload: LoginSuccessPayload) => void;
  supabaseConfigured: boolean;
}

export function LoginView({ onSuccess, supabaseConfigured }: LoginViewProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);
  const [showAllDemo, setShowAllDemo] = useState(false);

  useEffect(() => {
    if (!supabaseConfigured) {
      apiFetch<{ accounts: DemoAccount[]; demoEnabled: boolean }>('/api/auth/demo-accounts')
        .then((res) => {
          if (res.demoEnabled) setDemoAccounts(res.accounts);
        })
        .catch(() => {});
    }
  }, [supabaseConfigured]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<LoginSuccessPayload>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: username.trim(), password }),
      });
      onSuccess(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke sistem.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoEnter = async (demoUsername: string) => {
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<LoginSuccessPayload>('/api/auth/demo-login', {
        method: 'POST',
        body: JSON.stringify({ username: demoUsername }),
      });
      onSuccess(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke mode demo.');
    } finally {
      setLoading(false);
    }
  };

  const primaryDemos = demoAccounts.filter((a) =>
    ['manajemen', 'radiologi', 'lab', 'farmasi', 'igd', 'ibs'].includes(a.username)
  );
  const visibleDemos = showAllDemo ? demoAccounts : primaryDemos;

  return (
    <div className="min-h-screen bg-[#F3F6F4] dark:bg-[#0B1410] flex items-center justify-center p-4 md:p-8 rsud-hero-grid-bg">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#22362D] rounded-[32px] overflow-hidden shadow-sm items-stretch">
        {/* Left Brand Panel */}
        <div className="lg:col-span-5 bg-gradient-to-br from-[#064E3B] via-[#0B6638] to-[#15803D] text-white p-8 md:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-6">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                <svg viewBox="0 0 64 64" className="w-8 h-8" fill="none">
                  <circle cx="32" cy="32" r="24" stroke="#FFFFFF" strokeWidth="3" />
                  <rect x="27" y="15" width="10" height="34" rx="2.5" fill="#FFFFFF" />
                  <rect x="15" y="27" width="34" height="10" rx="2.5" fill="#FFFFFF" />
                </svg>
              </div>
              <div className="leading-tight">
                <div className="text-[11px] font-semibold tracking-wider text-emerald-100 uppercase">
                  Kabupaten Karawang
                </div>
                <div className="text-lg font-extrabold tracking-tight">RSUD Rengasdengklok</div>
              </div>
            </div>

            <div className="space-y-3">
              <h1 className="text-2xl md:text-3xl font-bold leading-tight" style={{ textWrap: 'balance' }}>
                Platform Utilitas Pelayanan &amp; Penunjang Medis Terpadu
              </h1>
              <p className="text-sm text-emerald-50/90 leading-relaxed">
                Menghubungkan 15 unit layanan secara real-time dengan otomatisasi input AI,
                pemantauan mutu SLA, rekam jejak audit CRUD, serta ekspor laporan PDF, PPTX, dan Excel.
              </p>
            </div>
          </div>

          <div className="space-y-3 border-t border-white/20 pt-5 text-xs text-emerald-50/90">
            <div className="flex items-center gap-2.5">
              <Building2 className="w-4 h-4 shrink-0 text-emerald-200" />
              <span>9 Unit Penunjang Medis · 6 Unit Pelayanan Medis</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-200" />
              <span>Autentikasi Berbasis Role (RBAC) · Supabase Ready</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Lock className="w-4 h-4 shrink-0 text-emerald-200" />
              <span>Jejak Audit INSERT/UPDATE/DELETE &amp; Anonimisasi UU PDP</span>
            </div>
          </div>
        </div>

        {/* Right Sign-in Form & Demo Roles */}
        <div className="lg:col-span-7 p-7 md:p-10 flex flex-col justify-center gap-6">
          <div>
            <h2 className="text-xl font-bold text-[#0F1E17] dark:text-white">Masuk ke SIM-YANMED</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {supabaseConfigured
                ? 'Terhubung ke database produksi Supabase.'
                : 'Mode Demo Interaktif aktif · Siap dihubungkan ke Supabase melalui file .env.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Username / Email Petugas
              </label>
              <input
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Contoh: radiologi, manajemen, igd, atau email admin"
                className="w-full px-4 py-2.5 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/25 focus:border-[#15803D]"
              />
              {supabaseConfigured && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Cukup ketik username untuk akun unit (email admin tetap didukung).
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="text-xs font-semibold text-[#15803D] dark:text-emerald-400 inline-flex items-center gap-1 hover:underline"
                >
                  {showPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showPass ? 'Sembunyikan' : 'Tampilkan'}</span>
                </button>
              </div>
              <input
                type={showPass ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password akun..."
                className="w-full px-4 py-2.5 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/25 focus:border-[#15803D]"
              />
            </div>

            {error && (
              <div className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-xl px-3.5 py-2.5">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 bg-[#15803D] hover:bg-[#166534] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <span>{loading ? 'Memverifikasi...' : 'Masuk ke Dashboard'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {!supabaseConfigured && visibleDemos.length > 0 && (
            <div className="border-t border-[#E2E9E5] dark:border-[#22362D] pt-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Akses Cepat Mode Demo (Pilih Role / Unit)
                </div>
                {demoAccounts.length > primaryDemos.length && (
                  <button
                    type="button"
                    onClick={() => setShowAllDemo((v) => !v)}
                    className="text-xs font-semibold text-[#15803D] dark:text-emerald-400 hover:underline whitespace-nowrap"
                  >
                    {showAllDemo ? 'Tampilkan ringkas' : `Lihat semua (${demoAccounts.length})`}
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                {visibleDemos.map((acc) => {
                  const unitText =
                    acc.unitCode === 'ALL' ? 'Lintas 15 Unit' : UNIT_MAP[acc.unitCode]?.shortName || acc.unitCode;
                  return (
                    <button
                      key={acc.username}
                      type="button"
                      disabled={loading}
                      onClick={() => handleDemoEnter(acc.username)}
                      className="text-left px-3.5 py-2.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] bg-[#F8FAF9] dark:bg-[#16261F] hover:border-[#15803D] dark:hover:border-emerald-500 transition-colors"
                    >
                      <div className="text-xs font-bold text-[#0F1E17] dark:text-white truncate">
                        {ROLE_LABELS[acc.role]} · {unitText}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {acc.namaLengkap}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
