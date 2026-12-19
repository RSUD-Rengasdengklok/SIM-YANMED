import { FormEvent, useEffect, useState } from 'react';
import { ArrowRight, Eye, EyeOff, Info, Lock, Tv, User } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { RanapZoneCode, RoleCode, UnitCode, UserProfile } from '../shared/types';
import { ROLE_LABELS, UNIT_MAP } from '../shared/unitsData';
import { RANAP_ZONE_MAP } from '../shared/ranap';
import loginBackdrop from '../assets/images/rsud_login_backdrop_1797668618478.jpg';
import rsudLogo from '../assets/images/logo-rsud-rengasdengklok.png';

const SAVED_USERNAME_KEY = 'rsud_yanmed_saved_username';

interface DemoAccount {
  username: string;
  namaLengkap: string;
  jabatan: string;
  role: RoleCode;
  unitCode: UnitCode | 'ALL';
  ranapZone?: RanapZoneCode | null;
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
  onOpenTvDisplay?: () => void;
}

export function LoginView({ onSuccess, supabaseConfigured, onOpenTvDisplay }: LoginViewProps) {

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [showForgotInfo, setShowForgotInfo] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [logoFailed, setLogoFailed] = useState(false);
  const [bgFailed, setBgFailed] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);
  const [showAllDemo, setShowAllDemo] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SAVED_USERNAME_KEY);
      if (saved) {
        setUsername(saved);
        setRememberMe(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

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
    setShowForgotInfo(false);
    setLoading(true);
    try {
      const cleanedUsername = username.trim();
      const res = await apiFetch<LoginSuccessPayload>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: cleanedUsername, password }),
      });
      try {
        if (rememberMe && cleanedUsername) {
          window.localStorage.setItem(SAVED_USERNAME_KEY, cleanedUsername);
        } else {
          window.localStorage.removeItem(SAVED_USERNAME_KEY);
        }
      } catch {
        // ignore storage errors
      }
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
    <div className="relative min-h-screen w-full overflow-hidden flex flex-col justify-between bg-[#EAF0EC] dark:bg-[#0B1410]">
      {/* Full-bleed atmospheric hospital atrium backdrop */}
      {!bgFailed && (
        <img
          src={loginBackdrop}
          alt="Atrium dan taman RSUD Rengasdengklok"
          referrerPolicy="no-referrer"
          onError={() => setBgFailed(true)}
          className="fixed inset-0 w-full h-full object-cover object-center scale-[1.03] blur-[2px] pointer-events-none select-none"
        />
      )}

      {/* Subtle emerald/sage daylight scrim so glass card & header remain crisp and readable */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none bg-gradient-to-br from-[#F3F8F4]/72 via-[#EAF2EC]/45 to-[#D9EAE0]/62 dark:from-[#06140F]/82 dark:via-[#0B1D16]/70 dark:to-[#071811]/82"
      />

      {/* Top Brand Header (subtle, echoing reference composition) */}
      <header className="relative z-10 w-full max-w-[1440px] mx-auto px-6 sm:px-10 pt-6 sm:pt-7 flex items-center justify-between gap-6">
        <div className="flex items-center gap-3 min-w-0">
          {!logoFailed ? (
            <img
              src={rsudLogo}
              alt="Logo RSUD Rengasdengklok"
              referrerPolicy="no-referrer"
              onError={() => setLogoFailed(true)}
              className="h-10 w-auto object-contain shrink-0 drop-shadow-[0_1px_2px_rgba(255,255,255,0.65)]"
            />
          ) : (
            <div className="h-10 w-10 rounded-xl bg-[#15803D] text-white flex items-center justify-center font-bold text-base shrink-0">
              R
            </div>
          )}
          <div className="leading-tight min-w-0">
            <div className="text-sm font-bold tracking-[0.06em] text-[#064E3B] dark:text-emerald-200 whitespace-nowrap truncate">
              RSUD Rengasdengklok
            </div>
            <div className="text-[11px] font-medium text-[#355445] dark:text-emerald-100/75 whitespace-nowrap truncate">
              SIM-YANMED &amp; Penunjang Medis
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {onOpenTvDisplay && (
            <button
              type="button"
              onClick={onOpenTvDisplay}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/85 dark:bg-[#0D1A14]/85 hover:bg-white dark:hover:bg-[#13261E] border border-[#C3DEC9] dark:border-[#24513C] text-[#064E3B] dark:text-emerald-300 text-xs font-bold shadow-xs transition-colors whitespace-nowrap cursor-pointer"
            >
              <Tv className="w-3.5 h-3.5" />
              <span>Layar TV Bed</span>
            </button>
          )}
          <div className="hidden md:flex items-center gap-3">
            <span className="text-xs font-semibold text-[#164A33] dark:text-emerald-100/90 whitespace-nowrap">
              Pelayanan &amp; Penunjang Medis Terpadu
            </span>
            <span className="w-10 h-px bg-[#15803D]/70 dark:bg-emerald-300/60" aria-hidden="true" />
          </div>
        </div>
      </header>

      {/* Centered Frosted Glass Login Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8 sm:py-10">
        <div className="w-full max-w-[440px] rounded-[30px] bg-white/78 dark:bg-[#0D1A14]/78 backdrop-blur-2xl border border-white/85 dark:border-white/15 shadow-[0_28px_72px_-20px_rgba(6,78,59,0.28)] px-7 py-9 sm:px-10 sm:py-10">
          {/* Centered Official Transparent Logo */}
          <div className="flex flex-col items-center text-center mb-7">
            {!logoFailed ? (
              <div className="mb-3 flex items-center justify-center dark:bg-white/92 dark:rounded-2xl dark:p-2.5">
                <img
                  src={rsudLogo}
                  alt="Logo Resmi RSUD Rengasdengklok Kabupaten Karawang"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFailed(true)}
                  className="h-24 sm:h-28 w-auto object-contain"
                />
              </div>
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-[#15803D] text-white flex items-center justify-center font-extrabold text-2xl mb-3 shadow-sm">
                R
              </div>
            )}

            <h1
              className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#064E3B] dark:text-white leading-tight"
              style={{ textWrap: 'balance' }}
            >
              Selamat Datang
            </h1>
            <p className="text-[13px] text-[#3E5A4C] dark:text-emerald-100/80 mt-1.5 leading-relaxed">
              {supabaseConfigured
                ? 'Masuk untuk mengakses dashboard 15 unit layanan'
                : 'Mode Demo Interaktif · Pilih akun atau masuk'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Username / Email Input */}
            <div className="relative">
              <User
                className="w-[18px] h-[18px] text-[#15803D] dark:text-emerald-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.9}
              />
              <input
                type="text"
                required
                autoComplete="username"
                aria-label="Username atau Email Petugas"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username atau Email Petugas"
                className="w-full pl-11 pr-4 py-3 text-sm rounded-full bg-white/88 dark:bg-[#13261E]/88 border border-[#D4E2DA] dark:border-[#244034] text-[#0F1E17] dark:text-white placeholder:text-[#6D8579] dark:placeholder:text-emerald-100/45 focus:outline-none focus:ring-2 focus:ring-[#15803D]/25 focus:border-[#15803D] transition-colors"
              />
            </div>

            {/* Password Input */}
            <div className="relative">
              <Lock
                className="w-[18px] h-[18px] text-[#15803D] dark:text-emerald-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.9}
              />
              <input
                type={showPass ? 'text' : 'password'}
                required
                autoComplete="current-password"
                aria-label="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full pl-11 pr-11 py-3 text-sm rounded-full bg-white/88 dark:bg-[#13261E]/88 border border-[#D4E2DA] dark:border-[#244034] text-[#0F1E17] dark:text-white placeholder:text-[#6D8579] dark:placeholder:text-emerald-100/45 focus:outline-none focus:ring-2 focus:ring-[#15803D]/25 focus:border-[#15803D] transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? 'Sembunyikan password' : 'Tampilkan password'}
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#526E60] dark:text-emerald-200/80 hover:text-[#064E3B] dark:hover:text-white absolute right-1.5 top-1/2 -translate-y-1/2 transition-colors cursor-pointer"
              >
                {showPass ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
              </button>
            </div>

            {/* Remember Me & Forgot Password */}
            <div className="flex items-center justify-between gap-2 px-1 text-xs">
              <label className="inline-flex items-center gap-2 text-[#355445] dark:text-emerald-100/85 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-3.5 h-3.5 rounded accent-[#15803D] cursor-pointer"
                />
                <span>Ingat username</span>
              </label>

              <button
                type="button"
                onClick={() => setShowForgotInfo((v) => !v)}
                className="font-semibold text-[#15803D] dark:text-emerald-400 hover:underline whitespace-nowrap cursor-pointer"
              >
                Lupa password?
              </button>
            </div>

            {showForgotInfo && (
              <div className="flex items-start gap-2.5 text-xs text-[#164A33] dark:text-emerald-100 bg-[#E8F5EC]/90 dark:bg-[#132E22]/90 border border-[#C3DEC9] dark:border-[#24513C] rounded-2xl px-3.5 py-2.5">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#15803D] dark:text-emerald-400" />
                <span className="leading-relaxed">
                  Untuk reset password akun unit, silakan hubungi Super Admin / Tim SIMRS RSUD Rengasdengklok.
                </span>
              </div>
            )}

            {error && (
              <div className="text-xs text-rose-800 dark:text-rose-200 bg-rose-50/95 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 rounded-2xl px-4 py-2.5">
                {error}
              </div>
            )}

            {/* Primary CTA Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-6 rounded-full bg-gradient-to-r from-[#0B6638] to-[#15803D] hover:from-[#064E3B] hover:to-[#166534] disabled:opacity-60 text-white text-sm font-semibold shadow-[0_14px_30px_-10px_rgba(21,128,61,0.55)] transition-all duration-150 flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <span>{loading ? 'Memverifikasi...' : 'Masuk'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {onOpenTvDisplay && (
              <button
                type="button"
                onClick={onOpenTvDisplay}
                className="w-full py-2.5 px-5 rounded-full bg-[#E8F5EC]/90 dark:bg-[#132E22]/90 hover:bg-[#D5ECDC] dark:hover:bg-[#193A2C] border border-[#C3DEC9] dark:border-[#24513C] text-[#064E3B] dark:text-emerald-300 text-xs font-bold transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Tv className="w-3.5 h-3.5" />
                <span>Layar TV Ketersediaan Bed (Publik)</span>
              </button>
            )}
          </form>

          {/* Subtle Divider + Contextual Footer / Demo Quick Access */}
          {!supabaseConfigured && visibleDemos.length > 0 ? (
            <div className="mt-6 space-y-3">
              <div className="flex items-center gap-3 text-[11px] font-medium text-[#556F62] dark:text-emerald-100/60">
                <span className="flex-1 h-px bg-[#CFE0D6] dark:bg-white/15" />
                <span>Akses Cepat Demo</span>
                <span className="flex-1 h-px bg-[#CFE0D6] dark:bg-white/15" />
              </div>

              <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-0.5">
                {visibleDemos.map((acc) => {
                  const unitText =
                    acc.unitCode === 'ALL' ? 'Semua Unit' : UNIT_MAP[acc.unitCode]?.shortName || acc.unitCode;
                  return (
                    <button
                      key={acc.username}
                      type="button"
                      disabled={loading}
                      onClick={() => handleDemoEnter(acc.username)}
                      className="text-left px-3 py-2 rounded-2xl bg-white/75 dark:bg-[#13261E]/75 hover:bg-white dark:hover:bg-[#1A3328] border border-[#D4E2DA] dark:border-[#244034] hover:border-[#15803D] transition-colors cursor-pointer"
                    >
                      <div className="text-[11px] font-bold text-[#0F1E17] dark:text-white truncate">
                        {unitText}
                      </div>
                      <div className="text-[10px] text-[#556F62] dark:text-emerald-100/65 truncate">
                        {acc.ranapZone && RANAP_ZONE_MAP[acc.ranapZone]
                          ? `Koord. ${RANAP_ZONE_MAP[acc.ranapZone].nama}`
                          : ROLE_LABELS[acc.role]}
                      </div>
                    </button>
                  );
                })}
              </div>

              {demoAccounts.length > primaryDemos.length && (
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => setShowAllDemo((v) => !v)}
                    className="text-xs font-semibold text-[#15803D] dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    {showAllDemo ? 'Tampilkan ringkas' : `Lihat semua ${demoAccounts.length} akun demo`}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-6 space-y-3 text-center">
              <div className="flex items-center gap-3 text-[11px] font-medium text-[#556F62] dark:text-emerald-100/60">
                <span className="flex-1 h-px bg-[#CFE0D6] dark:bg-white/15" />
                <span>Kabupaten Karawang</span>
                <span className="flex-1 h-px bg-[#CFE0D6] dark:bg-white/15" />
              </div>
              <p className="text-[11px] text-[#456355] dark:text-emerald-100/70">
                15 Unit Layanan · Akses Berbasis Role · Supabase Auth
              </p>
            </div>
          )}
        </div>
      </main>

      {/* Quiet bottom footer */}
      <footer className="relative z-10 w-full text-center pb-5 px-4">
        <p className="text-[11px] font-medium text-[#355445]/85 dark:text-emerald-100/60">
          © {new Date().getFullYear()} RSUD Rengasdengklok · Bidang Pelayanan &amp; Penunjang Medis
        </p>
      </footer>
    </div>
  );
}
