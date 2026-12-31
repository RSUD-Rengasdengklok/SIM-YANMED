import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Baby,
  BedDouble,
  Eye,
  EyeOff,
  FlaskConical,
  HeartPulse,
  Lock,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  Scissors,
  Siren,
  Stethoscope,
  Wind,
} from 'lucide-react';
import type {
  IgdPublicTvPayload,
  IgdSupportStatus,
  IgdTriageLevel,
  IpiPublicTvPayload,
  RajalPublicTvPayload,
  RanapPublicTvSummary,
} from '../shared/types';
import type { IbsPublicTvPayload, IbsRoomStatus } from '../shared/ibs';
import type { LabPublicTvPayload } from '../shared/lab';
import type { PonekPublicTvPayload } from '../shared/ponek';
import {
  formatIgdDispositionLabel,
  formatIgdDurationHM,
  formatIgdDurationHMS,
  formatIgdTimeWIB,
  formatIgdWardLabel,
  getIgdBoardingMs,
  getIgdLosMs,
  IGD_FLOW_STAGES,
  IGD_ZONE_MAP,
  maskIgdPatientName,
} from '../shared/igd';
import { apiFetch } from '../lib/api';
import rsudLogo from '../assets/images/logo-rsud-rengasdengklok.png';

export type TvSlideTab = 'ranap' | 'igd' | 'ponek' | 'ipi' | 'rajal' | 'ibs' | 'lab';

interface UnifiedTvDisplayProps {
  defaultTab?: TvSlideTab;
  isPublic?: boolean;
  onClose: () => void;
}

const ROTATE_OPTIONS = [15, 20, 30] as const;

function tvTriageClass(t: IgdTriageLevel) {
  if (t === 'MERAH') return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
  if (t === 'KUNING') return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
  if (t === 'HIJAU') return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
  return 'bg-slate-500/20 text-slate-300 border-slate-500/40';
}

function tvSupportMeta(st: IgdSupportStatus) {
  if (st === 'COMPLETED') return { label: 'Selesai', cls: 'text-emerald-300' };
  if (st === 'IN_PROGRESS') return { label: 'Proses', cls: 'text-amber-300' };
  if (st === 'ORDERED') return { label: 'Order', cls: 'text-sky-300' };
  return { label: '-', cls: 'text-emerald-200/40' };
}

export function UnifiedTvDisplay({
  defaultTab = 'ranap',
  isPublic = true,
  onClose,
}: UnifiedTvDisplayProps) {
  const [activeSlide, setActiveSlide] = useState<TvSlideTab>(defaultTab);
  const [autoRotate, setAutoRotate] = useState(true);
  const [rotateSeconds, setRotateSeconds] = useState<number>(20);
  const [elapsedSec, setElapsedSec] = useState(0);

  const [ranapData, setRanapData] = useState<RanapPublicTvSummary | null>(null);
  const [ranapError, setRanapError] = useState('');
  const [ranapLoading, setRanapLoading] = useState(true);

  const [igdData, setIgdData] = useState<IgdPublicTvPayload | null>(null);
  const [igdError, setIgdError] = useState('');
  const [igdLoading, setIgdLoading] = useState(true);

  const [ipiData, setIpiData] = useState<IpiPublicTvPayload | null>(null);
  const [ipiError, setIpiError] = useState('');
  const [ipiLoading, setIpiLoading] = useState(true);

  const [rajalData, setRajalData] = useState<RajalPublicTvPayload | null>(null);
  const [rajalError, setRajalError] = useState('');
  const [rajalLoading, setRajalLoading] = useState(true);

  const [ibsData, setIbsData] = useState<IbsPublicTvPayload | null>(null);
  const [ibsError, setIbsError] = useState('');
  const [ibsLoading, setIbsLoading] = useState(true);

  const [labData, setLabData] = useState<LabPublicTvPayload | null>(null);
  const [labError, setLabError] = useState('');
  const [labLoading, setLabLoading] = useState(true);

  const [ponekData, setPonekData] = useState<PonekPublicTvPayload | null>(null);
  const [ponekError, setPonekError] = useState('');
  const [ponekLoading, setPonekLoading] = useState(true);

  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState('');
  const [staffMaskNames, setStaffMaskNames] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Enforce locked masking whenever opened publicly from Login screen
  const effectiveMaskNames = isPublic ? true : staffMaskNames;

  const markSyncTime = () => {
    setLastSync(
      new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
        timeZone: 'Asia/Jakarta',
      })
    );
  };

  const loadRanap = useCallback(async (silent = false) => {
    if (!silent) setRanapLoading(true);
    try {
      const res = await apiFetch<RanapPublicTvSummary>('/api/public/ranap-tv');
      setRanapData(res);
      setRanapError('');
      markSyncTime();
    } catch (err) {
      setRanapError(err instanceof Error ? err.message : 'Gagal memuat ketersediaan tempat tidur.');
    } finally {
      if (!silent) setRanapLoading(false);
    }
  }, []);

  const loadIgd = useCallback(async (silent = false) => {
    if (!silent) setIgdLoading(true);
    try {
      const res = await apiFetch<IgdPublicTvPayload>('/api/public/igd-tv');
      setIgdData(res);
      setIgdError('');
      markSyncTime();
    } catch (err) {
      setIgdError(err instanceof Error ? err.message : 'Gagal memuat data monitoring IGD & PONEK.');
    } finally {
      if (!silent) setIgdLoading(false);
    }
  }, []);

  const loadIpi = useCallback(async (silent = false) => {
    if (!silent) setIpiLoading(true);
    try {
      const res = await apiFetch<IpiPublicTvPayload>('/api/public/ipi-tv');
      setIpiData(res);
      setIpiError('');
      markSyncTime();
    } catch (err) {
      setIpiError(err instanceof Error ? err.message : 'Gagal memuat ketersediaan bed Intensif & Perinatologi.');
    } finally {
      if (!silent) setIpiLoading(false);
    }
  }, []);

  const loadRajal = useCallback(async (silent = false) => {
    if (!silent) setRajalLoading(true);
    try {
      const res = await apiFetch<RajalPublicTvPayload>('/api/public/rajal-tv');
      setRajalData(res);
      setRajalError('');
      markSyncTime();
    } catch (err) {
      setRajalError(err instanceof Error ? err.message : 'Gagal memuat status poliklinik Rawat Jalan.');
    } finally {
      if (!silent) setRajalLoading(false);
    }
  }, []);

  const loadIbs = useCallback(async (silent = false) => {
    if (!silent) setIbsLoading(true);
    try {
      const res = await apiFetch<IbsPublicTvPayload>('/api/public/ibs-tv');
      setIbsData(res);
      setIbsError('');
      markSyncTime();
    } catch (err) {
      setIbsError(err instanceof Error ? err.message : 'Gagal memuat status Kamar OK (IBS).');
    } finally {
      if (!silent) setIbsLoading(false);
    }
  }, []);

  const loadLab = useCallback(async (silent = false) => {
    if (!silent) setLabLoading(true);
    try {
      const res = await apiFetch<LabPublicTvPayload>('/api/public/lab-tv');
      setLabData(res);
      setLabError('');
      markSyncTime();
    } catch (err) {
      setLabError(err instanceof Error ? err.message : 'Gagal memuat antrean Laboratorium.');
    } finally {
      if (!silent) setLabLoading(false);
    }
  }, []);

  const loadPonek = useCallback(async (silent = false) => {
    if (!silent) setPonekLoading(true);
    try {
      const res = await apiFetch<PonekPublicTvPayload>('/api/public/ponek-tv');
      setPonekData(res);
      setPonekError('');
      markSyncTime();
    } catch (err) {
      setPonekError(err instanceof Error ? err.message : 'Gagal memuat status PONEK & Kamar Bersalin (VK).');
    } finally {
      if (!silent) setPonekLoading(false);
    }
  }, []);

  const syncAll = useCallback(async () => {
    setSyncing(true);
    try {
      await Promise.all([loadRanap(true), loadIgd(true), loadPonek(true), loadIpi(true), loadRajal(true), loadIbs(true), loadLab(true)]);
    } finally {
      setSyncing(false);
    }
  }, [loadRanap, loadIgd, loadPonek, loadIpi, loadRajal, loadIbs, loadLab]);

  // Initial load + background polling (Ranap 30s, IGD 15s, PONEK 15s, IPI 20s, Rajal 20s, IBS 15s, Lab 15s)
  useEffect(() => {
    loadRanap(false);
    loadIgd(false);
    loadPonek(false);
    loadIpi(false);
    loadRajal(false);
    loadIbs(false);
    loadLab(false);
    const ranapPoll = window.setInterval(() => loadRanap(true), 30000);
    const igdPoll = window.setInterval(() => loadIgd(true), 15000);
    const ponekPoll = window.setInterval(() => loadPonek(true), 15000);
    const ipiPoll = window.setInterval(() => loadIpi(true), 20000);
    const rajalPoll = window.setInterval(() => loadRajal(true), 20000);
    const ibsPoll = window.setInterval(() => loadIbs(true), 15000);
    const labPoll = window.setInterval(() => loadLab(true), 15000);
    return () => {
      window.clearInterval(ranapPoll);
      window.clearInterval(igdPoll);
      window.clearInterval(ponekPoll);
      window.clearInterval(ipiPoll);
      window.clearInterval(rajalPoll);
      window.clearInterval(ibsPoll);
      window.clearInterval(labPoll);
    };
  }, [loadRanap, loadIgd, loadPonek, loadIpi, loadRajal, loadIbs, loadLab]);

  // Live 1-second clock & LOS timer tick
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Auto-rotation countdown across 7 slides
  useEffect(() => {
    if (!autoRotate) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => {
        if (prev + 1 >= rotateSeconds) {
          setActiveSlide((cur) =>
            cur === 'ranap'
              ? 'igd'
              : cur === 'igd'
                ? 'ponek'
                : cur === 'ponek'
                  ? 'ipi'
                  : cur === 'ipi'
                    ? 'rajal'
                    : cur === 'rajal'
                      ? 'ibs'
                      : cur === 'ibs'
                        ? 'lab'
                        : 'ranap'
          );
          return 0;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [autoRotate, rotateSeconds]);

  // Keyboard shortcuts
  useEffect(() => {
    const order: TvSlideTab[] = ['ranap', 'igd', 'ponek', 'ipi', 'rajal', 'ibs', 'lab'];
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        setActiveSlide((cur) => order[(order.indexOf(cur) + order.length - 1) % order.length]);
        setElapsedSec(0);
      } else if (e.key === 'ArrowRight') {
        setActiveSlide((cur) => order[(order.indexOf(cur) + 1) % order.length]);
        setElapsedSec(0);
      } else if (e.key === ' ' && tag !== 'BUTTON' && tag !== 'SELECT' && tag !== 'INPUT') {
        e.preventDefault();
        setAutoRotate((v) => !v);
      }
    };
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, [onClose]);

  const switchSlide = (next: TvSlideTab) => {
    setActiveSlide(next);
    setElapsedSec(0);
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      // Optional in sandboxed iframes
    }
  };

  const wibClock = new Date(nowMs).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  });
  const wibDate = new Date(nowMs).toLocaleDateString('id-ID', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  });

  const progressPct = autoRotate ? Math.min(100, Math.round((elapsedSec / rotateSeconds) * 100)) : 0;
  const remainingSec = Math.max(0, rotateSeconds - elapsedSec);
  const igdSummary = igdData?.summary;

  return (
    <div className="fixed inset-0 z-[90] flex flex-col bg-[#071510] text-white overflow-hidden">
      {/* Unified Header */}
      <header className="relative bg-[#064E3B] border-b border-emerald-800/70 px-4 sm:px-6 lg:px-8 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="bg-white/95 rounded-xl p-1.5 shrink-0">
              <img
                src={rsudLogo}
                alt="Logo RSUD Rengasdengklok"
                referrerPolicy="no-referrer"
                className="h-8 w-auto object-contain"
              />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white truncate">
                Layar TV Monitoring · RSUD Rengasdengklok
              </h1>
              <p className="flex items-center gap-2 text-[11px] text-emerald-100/80 truncate">
                <span className="inline-flex h-2 w-2 rounded-full bg-emerald-300 animate-pulse motion-reduce:animate-none shrink-0" />
                <span>
                  {lastSync ? `Sinkron ${lastSync} WIB` : 'Menghubungkan...'}
                  {isPublic ? ' · Mode Publik (nama pasien disamarkan)' : ' · Mode Petugas'}
                </span>
              </p>
            </div>
          </div>

          {/* Segmented Slide Tabs */}
          <div
            role="tablist"
            aria-label="Pilihan tampilan layar TV"
            className="inline-flex items-center gap-1 rounded-xl bg-[#042F24] border border-emerald-700/60 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeSlide === 'ranap'}
              onClick={() => switchSlide('ranap')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                activeSlide === 'ranap'
                  ? 'bg-emerald-500 text-[#052218] shadow-xs'
                  : 'text-emerald-100/80 hover:text-white'
              }`}
            >
              <BedDouble className="w-3.5 h-3.5" />
              Bed Rawat Inap
              {ranapData ? (
                <span className="font-mono tabular-nums opacity-85">({ranapData.totals.ready})</span>
              ) : null}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSlide === 'igd'}
              onClick={() => switchSlide('igd')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                activeSlide === 'igd'
                  ? 'bg-emerald-500 text-[#052218] shadow-xs'
                  : 'text-emerald-100/80 hover:text-white'
              }`}
            >
              <Siren className="w-3.5 h-3.5" />
              IGD &amp; PONEK
              {igdSummary ? (
                <span className="font-mono tabular-nums opacity-85">({igdSummary.activeCount})</span>
              ) : null}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSlide === 'ipi'}
              onClick={() => switchSlide('ipi')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                activeSlide === 'ipi'
                  ? 'bg-emerald-500 text-[#052218] shadow-xs'
                  : 'text-emerald-100/80 hover:text-white'
              }`}
            >
              <HeartPulse className="w-3.5 h-3.5" />
              Intensif &amp; Perina
              {ipiData ? (
                <span className="font-mono tabular-nums opacity-85">({ipiData.lifeSupport.beds.ready})</span>
              ) : null}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSlide === 'rajal'}
              onClick={() => switchSlide('rajal')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                activeSlide === 'rajal'
                  ? 'bg-emerald-500 text-[#052218] shadow-xs'
                  : 'text-emerald-100/80 hover:text-white'
              }`}
            >
              <Stethoscope className="w-3.5 h-3.5" />
              Rawat Jalan
              {rajalData ? (
                <span className="font-mono tabular-nums opacity-85">({rajalData.totalKunjunganHariIni})</span>
              ) : null}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSlide === 'ibs'}
              onClick={() => switchSlide('ibs')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                activeSlide === 'ibs'
                  ? 'bg-emerald-500 text-[#052218] shadow-xs'
                  : 'text-emerald-100/80 hover:text-white'
              }`}
            >
              <Scissors className="w-3.5 h-3.5" />
              Kamar OK (IBS)
              {ibsData ? (
                <span className="font-mono tabular-nums opacity-85">({ibsData.counters.totalHariIni})</span>
              ) : null}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSlide === 'lab'}
              onClick={() => switchSlide('lab')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                activeSlide === 'lab'
                  ? 'bg-emerald-500 text-[#052218] shadow-xs'
                  : 'text-emerald-100/80 hover:text-white'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              Antrean Lab
              {labData ? (
                <span className="font-mono tabular-nums opacity-85">({labData.counters.totalHariIni})</span>
              ) : null}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSlide === 'ponek'}
              onClick={() => switchSlide('ponek')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                activeSlide === 'ponek'
                  ? 'bg-emerald-500 text-[#052218] shadow-xs'
                  : 'text-emerald-100/80 hover:text-white'
              }`}
            >
              <Baby className="w-3.5 h-3.5" />
              PONEK &amp; VK
              {ponekData ? (
                <span className="font-mono tabular-nums opacity-85">({ponekData.ponek.ready + ponekData.vk.ready}/{ponekData.ponek.totalBeds + ponekData.vk.totalBeds})</span>
              ) : null}
            </button>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="hidden xl:block text-right mr-1">
              <div className="font-mono text-base font-extrabold leading-none tabular-nums text-emerald-200">
                {wibClock} WIB
              </div>
              <div className="text-[10px] text-emerald-100/70 mt-0.5">{wibDate}</div>
            </div>

            {/* Auto-rotate controls */}
            <div className="inline-flex items-center rounded-xl bg-white/10 border border-white/10 overflow-hidden">
              <button
                type="button"
                onClick={() => setAutoRotate((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold hover:bg-white/10 cursor-pointer whitespace-nowrap"
                title={autoRotate ? 'Jeda rotasi slide otomatis' : 'Lanjutkan rotasi slide otomatis'}
              >
                {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span className="font-mono tabular-nums">{autoRotate ? `${remainingSec}s` : 'Jeda'}</span>
              </button>
              <select
                aria-label="Durasi rotasi slide"
                value={rotateSeconds}
                onChange={(e) => {
                  setRotateSeconds(Number(e.target.value));
                  setElapsedSec(0);
                }}
                className="bg-transparent border-l border-white/15 px-2 py-1.5 text-[11px] font-semibold text-white focus:outline-none cursor-pointer"
              >
                {ROTATE_OPTIONS.map((sec) => (
                  <option key={sec} value={sec} className="bg-[#064E3B] text-white">
                    {sec} dtk
                  </option>
                ))}
              </select>
            </div>

            {/* Privacy control: locked on public mode, toggleable only for logged-in staff */}
            {!isPublic && activeSlide === 'igd' && (
              <button
                type="button"
                onClick={() => setStaffMaskNames((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                {staffMaskNames ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{staffMaskNames ? 'Tampilkan Nama' : 'Samarkan'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={syncAll}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer whitespace-nowrap"
              title="Segarkan semua data"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Sinkron</span>
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer whitespace-nowrap"
              title={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white text-[#064E3B] hover:bg-emerald-50 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali
            </button>
          </div>
        </div>

        {/* Thin slide countdown progress bar */}
        {autoRotate && (
          <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-black/25">
            <div
              className="h-full bg-[#34D399] transition-[width] duration-1000 ease-linear motion-reduce:transition-none"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}
      </header>

      {/* Content */}
      <main className="flex-1 overflow-y-auto p-5 lg:p-8 max-w-[1640px] w-full mx-auto">
        {activeSlide === 'ranap' ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-white">
                  Ketersediaan Tempat Tidur Rawat Inap
                </h2>
                <p className="text-xs text-emerald-100/75 mt-0.5">
                  SK Direktur 5 Zona · 123 Bed · Pembaruan otomatis setiap 30 detik · Tanpa data pribadi pasien
                </p>
              </div>
              <span className="font-mono text-xs text-emerald-200/80 xl:hidden tabular-nums">
                {wibClock} WIB
              </span>
            </div>

            {ranapLoading && !ranapData ? (
              <div className="py-24 text-center text-emerald-100/80 text-sm">
                Memuat status ketersediaan tempat tidur...
              </div>
            ) : ranapError ? (
              <div className="rounded-2xl bg-rose-950/60 border border-rose-800 p-5 text-sm text-rose-100">
                {ranapError}
              </div>
            ) : ranapData ? (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-3.5">
                  {[
                    ['Total Kapasitas', ranapData.totals.total, 'text-white', 'bg-[#0E241C] border-emerald-900/80'],
                    ['Tersedia (Ready)', ranapData.totals.ready, 'text-emerald-300', 'bg-[#0B2E20] border-emerald-600/60'],
                    ['Terisi', ranapData.totals.occupied, 'text-sky-300', 'bg-[#0D2130] border-sky-800/60'],
                    ['Rencana Pulang', ranapData.totals.rencanaPulang ?? 0, 'text-cyan-200', 'bg-[#0B2630] border-cyan-700/60'],
                    ['Cleaning', ranapData.totals.cleaning, 'text-amber-300', 'bg-[#29200C] border-amber-700/60'],
                    ['Perbaikan', ranapData.totals.maintenance, 'text-rose-300', 'bg-[#2A1116] border-rose-800/60'],
                    ['BOR Saat Ini', `${ranapData.totals.borPercent}%`, 'text-emerald-200', 'bg-[#0E241C] border-emerald-900/80'],
                    ['Bayi RG (Non-BOR)', ranapData.totals.bayiRawatGabung ?? 0, 'text-pink-200', 'bg-[#311223] border-pink-700/60'],
                  ].map(([label, val, valCls, cardCls]) => (
                    <div key={label as string} className={`rounded-2xl border p-4 ${cardCls}`}>
                      <div className="text-[11px] font-semibold text-emerald-100/75 truncate">{label as string}</div>
                      <div className={`text-3xl font-bold font-mono tabular-nums mt-1.5 ${valCls}`}>
                        {val as number | string}
                      </div>
                    </div>
                  ))}
                </div>

                <section className="space-y-3">
                  <h3 className="text-sm font-bold text-emerald-100">Ketersediaan per Kelas Perawatan</h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                    {ranapData.classes.map((cls) => (
                      <div key={cls.kelas} className="rounded-2xl bg-[#0D1F18] border border-emerald-900/80 p-4">
                        <div className="text-sm font-bold text-white">{cls.kelas}</div>
                        <div className="text-3xl font-bold font-mono tabular-nums text-emerald-300 mt-1">
                          {cls.ready}
                          <span className="text-sm font-medium text-emerald-100/60"> / {cls.total}</span>
                        </div>
                        <div className="text-[11px] text-emerald-100/70 mt-1">
                          Terisi {cls.occupied} · Clean {cls.cleaning}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="space-y-3">
                  <h3 className="text-sm font-bold text-emerald-100">Rincian 5 Zona Rawat Inap</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
                    {ranapData.zones.map((z) => (
                      <div
                        key={z.kodeZona}
                        className="rounded-2xl bg-[#0D1F18] border border-emerald-900/80 p-5 flex flex-col justify-between gap-4"
                      >
                        <div>
                          <div className="text-xs font-mono text-emerald-300/90">
                            {z.kodeZona} · {z.lantai}
                          </div>
                          <h4 className="text-lg font-bold text-white mt-0.5">{z.namaZona}</h4>
                          <p className="text-xs text-emerald-100/70 mt-0.5">{z.peruntukan}</p>
                        </div>
                        <div className="space-y-2">
                          <div className="flex items-baseline justify-between">
                            <span className="text-xs text-emerald-100/75">Bed Tersedia</span>
                            <span className="text-3xl font-bold font-mono tabular-nums text-emerald-300">
                              {z.ready}
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full bg-emerald-400 transition-all"
                              style={{ width: `${Math.min(100, z.borPercent)}%` }}
                            />
                          </div>
                          <div className="flex justify-between text-[11px] font-mono tabular-nums text-emerald-100/75">
                            <span>
                              Terisi {z.occupied}/{z.total}
                            </span>
                            <span>BOR {z.borPercent}%</span>
                          </div>
                          <div className="text-[11px] text-emerald-100/60 font-mono tabular-nums">
                            Cleaning: {z.cleaning} · Perbaikan: {z.maintenance}
                          </div>
                          <div className="flex items-center justify-between pt-1.5 border-t border-emerald-900/70 text-[11px] font-mono tabular-nums">
                            <span className="text-cyan-200/90">
                              Renc. Pulang: {z.rencanaPulang ?? 0}
                            </span>
                            <span className="text-pink-200/90">
                              Bayi RG: {z.bayiRawatGabung ?? 0}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            ) : null}
          </div>
        ) : activeSlide === 'igd' ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-white">
                  Monitoring Alur Pasien IGD &amp; PONEK
                </h2>
                <p className="text-xs text-emerald-100/75 mt-0.5 flex flex-wrap items-center gap-1.5">
                  <span>Pembaruan otomatis setiap 15 detik · 4 Pilar Penunjang &amp; Status Boarding</span>
                  {isPublic && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                        <Lock className="w-3 h-3" /> Nama pasien disamarkan (publik)
                      </span>
                    </>
                  )}
                </p>
              </div>
              <span className="font-mono text-xs text-emerald-200/80 xl:hidden tabular-nums">
                {wibClock} WIB
              </span>
            </div>

            {igdError && (
              <div className="rounded-2xl border border-amber-500/40 bg-amber-500/15 px-4 py-3 text-xs font-semibold text-amber-200">
                {igdError}
              </div>
            )}

            {/* 6 KPI Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="rounded-2xl border border-emerald-800/70 bg-[#0D1F18] px-4 py-3">
                <span className="block text-[11px] font-semibold text-emerald-200/75">Pasien Aktif</span>
                <span className="font-mono text-3xl font-extrabold tabular-nums text-white mt-1 block">
                  {igdSummary?.activeCount ?? 0}
                </span>
              </div>
              <div className="rounded-2xl border border-rose-500/35 bg-rose-950/30 px-4 py-3">
                <span className="block text-[11px] font-semibold text-rose-200/85">Triase Merah</span>
                <span className="font-mono text-3xl font-extrabold tabular-nums text-rose-300 mt-1 block">
                  {igdSummary?.redCount ?? 0}
                </span>
              </div>
              <div className="rounded-2xl border border-amber-500/35 bg-amber-950/30 px-4 py-3">
                <span className="block text-[11px] font-semibold text-amber-200/85">Triase Kuning</span>
                <span className="font-mono text-3xl font-extrabold tabular-nums text-amber-300 mt-1 block">
                  {igdSummary?.yellowCount ?? 0}
                </span>
              </div>
              <div className="rounded-2xl border border-emerald-500/35 bg-emerald-950/40 px-4 py-3">
                <span className="block text-[11px] font-semibold text-emerald-200/85">Hijau &amp; PONEK</span>
                <span className="font-mono text-3xl font-extrabold tabular-nums text-emerald-300 mt-1 block">
                  {igdSummary?.greenAndPonekCount ?? 0}
                </span>
              </div>
              <div className="rounded-2xl border border-amber-500/35 bg-amber-950/20 px-4 py-3">
                <span className="block text-[11px] font-semibold text-amber-200/85">Boarding Inap</span>
                <span className="font-mono text-3xl font-extrabold tabular-nums text-amber-300 mt-1 block">
                  {igdSummary?.boardingCount ?? 0}
                </span>
              </div>
              <div className="rounded-2xl border border-emerald-700/60 bg-[#0B2E20] px-4 py-3">
                <span className="block text-[11px] font-semibold text-emerald-200/80">Bed Tersedia</span>
                <span className="font-mono text-3xl font-extrabold tabular-nums text-emerald-300 mt-1 block">
                  {igdSummary?.freeBeds ?? 0}
                  <span className="ml-1 text-xs font-semibold text-emerald-200/60">
                    / {igdData?.totalBeds ?? 21}
                  </span>
                </span>
              </div>
            </div>

            {/* Active Patients Table */}
            <div className="overflow-x-auto rounded-2xl border border-emerald-900/80 bg-[#0D1F18]">
              <table className="w-full text-left text-xs min-w-[820px]">
                <thead className="bg-[#072017] text-[11px] uppercase tracking-wider text-emerald-300/80">
                  <tr>
                    <th className="px-4 py-3">Bed / Zona / Triase</th>
                    <th className="px-4 py-3">Identitas &amp; Tim PJ</th>
                    <th className="px-4 py-3">Tahap &amp; Waktu (WIB)</th>
                    <th className="px-4 py-3">4 Pilar Penunjang</th>
                    <th className="px-4 py-3">Disposisi &amp; Tujuan</th>
                    <th className="px-4 py-3 text-right">Durasi LOS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-900/50">
                  {igdLoading && !igdData ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-14 text-center text-sm text-emerald-100/70">
                        Memuat papan pantau IGD &amp; PONEK...
                      </td>
                    </tr>
                  ) : (igdData?.patients || []).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-14 text-center text-sm text-emerald-200/65">
                        {igdError ? 'Data IGD & PONEK belum tersedia.' : 'Belum ada pasien aktif IGD & PONEK saat ini.'}
                      </td>
                    </tr>
                  ) : (
                    (igdData?.patients || []).map((p) => {
                      const stageMeta = IGD_FLOW_STAGES.find((st) => st.key === p.flowStage);
                      const losMs = getIgdLosMs(p, nowMs);
                      const boardMs = getIgdBoardingMs(p, nowMs);
                      const over6 = losMs > 6 * 3600 * 1000;
                      const over4 = losMs >= 4 * 3600 * 1000;
                      const sup = p.supportServices;
                      return (
                        <tr key={p.id} className={over6 ? 'bg-rose-950/20' : undefined}>
                          <td className="px-4 py-3 align-top whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-base font-extrabold text-white">{p.bedNumber}</span>
                              <span
                                className={`inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${tvTriageClass(
                                  p.triage
                                )}`}
                              >
                                {p.triage}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11px] text-emerald-200/70">
                              {IGD_ZONE_MAP[p.zone]?.shortLabel}
                            </div>
                          </td>
                          <td className="px-4 py-3 align-top">
                            <div className="text-sm font-extrabold text-white">
                              {maskIgdPatientName(p.name, effectiveMaskNames)}
                              <span className="ml-1.5 text-[11px] font-normal text-emerald-200/60">
                                ({p.age}th/{p.gender})
                              </span>
                            </div>
                            <div className="mt-0.5 font-mono text-[10px] text-emerald-300/80">{p.mrNumber}</div>
                            <div className="mt-1 text-[10px] text-emerald-200/60">
                              {p.doctorInCharge || '-'} · {p.nurseInCharge || '-'}
                            </div>
                          </td>
                          <td className="px-4 py-3 align-top">
                            <div className="font-bold text-emerald-100">{stageMeta?.label || p.flowStage}</div>
                            <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5 font-mono text-[10px] text-emerald-200/75">
                              <span>Dtg: {formatIgdTimeWIB(p.timestamps?.arrivalAt)}</span>
                              <span>Trs: {formatIgdTimeWIB(p.timestamps?.triageAt)}</span>
                              <span>Dr: {formatIgdTimeWIB(p.timestamps?.doctorSeenAt)}</span>
                              <span>Dsp: {formatIgdTimeWIB(p.timestamps?.decisionAt)}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 align-top">
                            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                              <span>
                                Lab:{' '}
                                <strong className={tvSupportMeta(sup.lab.status).cls}>
                                  {tvSupportMeta(sup.lab.status).label}
                                </strong>
                              </span>
                              <span>
                                Rad:{' '}
                                <strong className={tvSupportMeta(sup.radiology.status).cls}>
                                  {tvSupportMeta(sup.radiology.status).label}
                                </strong>
                              </span>
                              <span>
                                Farm:{' '}
                                <strong className={tvSupportMeta(sup.pharmacy.status).cls}>
                                  {tvSupportMeta(sup.pharmacy.status).label}
                                </strong>
                              </span>
                              <span>
                                DPJP:{' '}
                                <strong className={tvSupportMeta(sup.specialistConsult.status).cls}>
                                  {tvSupportMeta(sup.specialistConsult.status).label}
                                </strong>
                              </span>
                            </div>
                            {sup.specialistConsult.specialistName && (
                              <div className="mt-1 truncate max-w-[210px] text-[10px] text-emerald-200/60">
                                {sup.specialistConsult.specialistName}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 align-top">
                            <div className="font-bold text-white">{formatIgdDispositionLabel(p.disposition)}</div>
                            <div className="text-[11px] text-emerald-200/80">{formatIgdWardLabel(p.targetWard)}</div>
                            {p.bottleneckReason && (
                              <div className="mt-0.5 text-[10px] font-semibold text-amber-300">
                                {p.bottleneckReason}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                            <div
                              className={`font-mono text-lg font-extrabold tabular-nums ${
                                over6 ? 'text-rose-400' : over4 ? 'text-amber-300' : 'text-emerald-300'
                              }`}
                            >
                              {formatIgdDurationHMS(losMs)}
                            </div>
                            {boardMs > 0 && (
                              <div className="mt-0.5 font-mono text-[10px] font-semibold text-amber-300">
                                Board {formatIgdDurationHM(boardMs)}
                              </div>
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
        ) : activeSlide === 'ipi' ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-white">
                  Ketersediaan Bed Kritis &amp; Alat Life-Support (ICU · PICU · NICU · Perinatologi{ipiData?.hcuActive ? ' · HCU' : ''})
                </h2>
                <p className="text-xs text-emerald-100/75 mt-0.5 flex flex-wrap items-center gap-1.5">
                  <span>Pembaruan otomatis setiap 20 detik · Zero-PII Publik (tanpa identitas pasien)</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                    <Lock className="w-3 h-3" /> Privasi Terlindungi
                  </span>
                </p>
              </div>
              <span className="font-mono text-xs text-emerald-200/80 xl:hidden tabular-nums">
                {wibClock} WIB
              </span>
            </div>

            {ipiLoading && !ipiData ? (
              <div className="py-24 text-center text-emerald-100/80 text-sm">
                Memuat ketersediaan bed &amp; alat bantu hidup Intensif &amp; Perinatologi...
              </div>
            ) : ipiError ? (
              <div className="rounded-2xl bg-rose-950/60 border border-rose-800 p-5 text-sm text-rose-100">
                {ipiError}
              </div>
            ) : ipiData ? (
              <>
                {/* Life-Support Real-Time Counters */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { item: ipiData.lifeSupport.ventilator, icon: Wind, tone: 'text-sky-300', box: 'bg-[#0C212E] border-sky-700/60' },
                    { item: ipiData.lifeSupport.incubator, icon: Baby, tone: 'text-teal-300', box: 'bg-[#0B2825] border-teal-700/60' },
                    { item: ipiData.lifeSupport.cpap, icon: Activity, tone: 'text-amber-300', box: 'bg-[#29200C] border-amber-700/60' },
                    { item: ipiData.lifeSupport.monitor, icon: HeartPulse, tone: 'text-emerald-300', box: 'bg-[#0B2E20] border-emerald-600/60' },
                  ].map(({ item, icon: Icon, tone, box }) => (
                    <div key={item.kode} className={`rounded-2xl border p-5 ${box}`}>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-emerald-100/80">{item.nama}</span>
                        <Icon className={`w-4 h-4 ${tone}`} />
                      </div>
                      <div className={`text-4xl font-extrabold font-mono tabular-nums mt-2 ${tone}`}>
                        {item.available}
                        <span className="text-base font-semibold text-white/55"> / {item.total}</span>
                      </div>
                      <div className="text-[11px] text-emerald-100/70 mt-1">
                        Siap Pakai · Terpakai {item.used} unit
                      </div>
                    </div>
                  ))}
                </div>

                {/* Bed Totals Bar */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {[
                    ['Total Bed Aktif', ipiData.lifeSupport.beds.total, 'text-white'],
                    ['Tersedia (Ready)', ipiData.lifeSupport.beds.ready, 'text-emerald-300'],
                    ['Terisi (Occupied)', ipiData.lifeSupport.beds.occupied, 'text-sky-300'],
                    ['Dekontaminasi', ipiData.lifeSupport.beds.cleaning, 'text-amber-300'],
                    ['Perbaikan', ipiData.lifeSupport.beds.maintenance, 'text-rose-300'],
                  ].map(([lbl, val, cls]) => (
                    <div key={lbl as string} className="rounded-2xl bg-[#0D1F18] border border-emerald-900/80 px-4 py-3">
                      <div className="text-[11px] font-semibold text-emerald-200/75">{lbl as string}</div>
                      <div className={`font-mono text-2xl font-extrabold tabular-nums mt-1 ${cls as string}`}>
                        {val as number}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Per-Unit Availability & Zero-PII Bed Tiles */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                  {ipiData.units.map((u) => (
                    <div
                      key={u.kodeUnit}
                      className="rounded-2xl bg-[#0D1F18] border border-emerald-900/80 p-5 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-emerald-300">
                            {u.kodeUnit} · {u.lantai}
                          </span>
                          <span className="font-mono text-xs font-bold text-emerald-200/80">
                            BOR {u.borPercent}%
                          </span>
                        </div>
                        <h3 className="text-base font-extrabold text-white mt-0.5">{u.namaUnit}</h3>
                        <div className="flex items-baseline justify-between mt-3">
                          <span className="text-xs text-emerald-100/75">Bed Siap Terima</span>
                          <span className="font-mono text-3xl font-extrabold tabular-nums text-emerald-300">
                            {u.ready}
                            <span className="text-sm font-medium text-emerald-100/55"> / {u.total}</span>
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        {u.beds.map((b) => (
                          <div
                            key={b.idBed}
                            className={`rounded-xl border px-2 py-1.5 text-center ${
                              b.statusBed === 'READY'
                                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                                : b.statusBed === 'OCCUPIED'
                                  ? 'bg-sky-500/20 border-sky-400/40 text-sky-200'
                                  : b.statusBed === 'CLEANING'
                                    ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                                    : 'bg-rose-500/20 border-rose-400/40 text-rose-200'
                            }`}
                          >
                            <div className="font-mono text-[11px] font-extrabold truncate">{b.noBed}</div>
                            <div className="text-[9px] uppercase font-bold opacity-85">{b.statusBed}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : null}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-white">
                  Status Layanan Poliklinik Rawat Jalan (9 Poliklinik)
                </h2>
                <p className="text-xs text-emerald-100/75 mt-0.5 flex flex-wrap items-center gap-1.5">
                  <span>Pembaruan otomatis setiap 20 detik · Zero-PII Publik (tanpa identitas pasien)</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                    <Lock className="w-3 h-3" /> Privasi Terlindungi
                  </span>
                </p>
              </div>
              <span className="font-mono text-xs text-emerald-200/80 xl:hidden tabular-nums">
                {wibClock} WIB
              </span>
            </div>

            {rajalLoading && !rajalData ? (
              <div className="py-24 text-center text-emerald-100/80 text-sm">
                Memuat status poliklinik Rawat Jalan...
              </div>
            ) : rajalError ? (
              <div className="rounded-2xl bg-rose-950/60 border border-rose-800 p-5 text-sm text-rose-100">
                {rajalError}
              </div>
            ) : rajalData ? (
              <>
                {/* Top KPI Summary Bar */}
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                  {[
                    {
                      label: 'Kunjungan Hari Ini',
                      value: String(rajalData.totalKunjunganHariIni),
                      sub: 'Total pasien aktif',
                      tone: 'text-white',
                    },
                    {
                      label: 'Rata Waktu Tunggu',
                      value: rajalData.avgWtrjMenit === null ? '-' : `${rajalData.avgWtrjMenit} mnt`,
                      sub: 'Daftar → Dokter',
                      tone: 'text-emerald-300',
                    },
                    {
                      label: 'WTRJ ≤60 mnt',
                      value: rajalData.patuhWtrjPercent === null ? '-' : `${rajalData.patuhWtrjPercent.toFixed(1)}%`,
                      sub: 'Target ≥80%',
                      tone:
                        rajalData.patuhWtrjPercent !== null && rajalData.patuhWtrjPercent >= 80
                          ? 'text-emerald-300'
                          : 'text-amber-300',
                    },
                    {
                      label: 'Jam Buka Tepat Waktu',
                      value:
                        rajalData.jamBukaTepatPercent === null
                          ? '-'
                          : `${rajalData.jamBukaTepatPercent.toFixed(1)}%`,
                      sub: 'Target 100%',
                      tone:
                        rajalData.jamBukaTepatPercent !== null && rajalData.jamBukaTepatPercent >= 100
                          ? 'text-emerald-300'
                          : 'text-amber-300',
                    },
                    {
                      label: 'Poli Tutup Sensus',
                      value: `${rajalData.poliTutupCount} / ${rajalData.poliKlinisTotal}`,
                      sub: 'Poliklinik selesai hari ini',
                      tone: 'text-sky-300',
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-2xl bg-[#0D1F18] border border-emerald-900/80 px-4 py-3.5"
                    >
                      <div className="text-[11px] font-semibold text-emerald-200/75">{item.label}</div>
                      <div className={`font-mono text-2xl sm:text-3xl font-extrabold tabular-nums mt-1 ${item.tone}`}>
                        {item.value}
                      </div>
                      <div className="text-[10px] text-emerald-100/60 mt-0.5">{item.sub}</div>
                    </div>
                  ))}
                </div>

                {/* 9 Poliklinik Card Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {rajalData.polis.map((p) => {
                    const jbTone =
                      p.statusJamBuka === 'Tepat Waktu' || p.statusJamBuka === 'Buka Lebih Awal'
                        ? 'text-emerald-300'
                        : p.statusJamBuka === 'Terlambat'
                          ? 'text-rose-300'
                          : 'text-amber-300';
                    const sensusTone =
                      p.statusSensus === 'Sudah Tutup'
                        ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                        : p.statusSensus === 'Berjalan'
                          ? 'bg-sky-500/20 text-sky-200 border-sky-400/40'
                          : 'bg-slate-500/20 text-slate-200 border-slate-400/30';
                    return (
                      <div
                        key={p.kodePoli}
                        className="rounded-2xl bg-[#0D1F18] border border-emerald-900/80 p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-mono text-[10px] font-bold text-emerald-300/85">
                              {p.lokasi}
                            </div>
                            <h3 className="text-base font-extrabold text-white leading-snug mt-0.5">
                              {p.namaPoli}
                            </h3>
                          </div>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border whitespace-nowrap ${sensusTone}`}>
                            {p.statusSensus}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-emerald-900/60">
                          <div>
                            <div className="text-[10px] text-emerald-200/70">Kunjungan</div>
                            <div className="font-mono text-xl font-extrabold tabular-nums text-white">
                              {p.totalKunjunganHariIni}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-emerald-200/70">Menunggu</div>
                            <div className="font-mono text-xl font-extrabold tabular-nums text-amber-300">
                              {p.menunggu}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-emerald-200/70">Selesai</div>
                            <div className="font-mono text-xl font-extrabold tabular-nums text-emerald-300">
                              {p.selesai}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[11px] pt-2 border-t border-emerald-900/60">
                          <span className={jbTone}>
                            Buka: {p.jamAktual ?? p.jamBukaStd} ({p.statusJamBuka})
                          </span>
                          <span className="font-mono tabular-nums text-emerald-100/80">
                            WTRJ {p.avgWtrjMenit === null ? '-' : `${p.avgWtrjMenit}m`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : null}
          </div>
        )}

        {activeSlide === 'ibs' && (
          <div className="space-y-6">
            {ibsLoading && !ibsData ? (
              <div className="py-20 text-center text-emerald-200/70 text-sm">Memuat status Kamar OK (IBS)...</div>
            ) : ibsError ? (
              <div className="rounded-2xl border border-rose-500/40 bg-rose-950/40 p-6 text-center text-rose-200 text-sm">
                {ibsError}
              </div>
            ) : ibsData ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                  {[
                    { label: 'Total Hari Ini', val: ibsData.counters.totalHariIni, cls: 'text-white' },
                    { label: 'Berlangsung', val: ibsData.counters.berlangsung, cls: 'text-rose-300' },
                    { label: 'Holding', val: ibsData.counters.holding, cls: 'text-amber-300' },
                    { label: 'PACU', val: ibsData.counters.pacu, cls: 'text-sky-300' },
                    { label: 'Selesai', val: ibsData.counters.selesai, cls: 'text-emerald-300' },
                    { label: 'Terjadwal', val: ibsData.counters.terjadwal, cls: 'text-emerald-100' },
                  ].map((k) => (
                    <div key={k.label} className="rounded-2xl border border-emerald-800/60 bg-[#0A261B]/90 px-4 py-3.5">
                      <div className="text-[11px] font-medium text-emerald-200/70">{k.label}</div>
                      <div className={`font-mono text-2xl font-extrabold tabular-nums mt-1 ${k.cls}`}>{k.val}</div>
                    </div>
                  ))}
                </div>

                <div className={`grid grid-cols-1 gap-4 ${ibsData.rooms.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
                  {ibsData.rooms.map((rm) => {
                    const tone: Record<IbsRoomStatus, string> = {
                      READY: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
                      SEDANG_OPERASI: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
                      STERILISASI: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
                      MAINTENANCE: 'bg-slate-500/20 text-slate-300 border-slate-500/40',
                    };
                    return (
                      <div key={rm.kodeOk} className="rounded-2xl border border-emerald-800/60 bg-[#0A261B]/90 p-5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xl font-extrabold text-white">{rm.kodeOk}</span>
                          <span className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border ${tone[rm.statusSaatIni]}`}>
                            {rm.statusSaatIni.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="text-sm font-bold text-emerald-100">{rm.namaOk}</div>
                        <div className="text-xs text-emerald-200/75">{rm.activeLabel}</div>
                        {rm.activeStart && (
                          <div className="text-[11px] font-mono text-emerald-300/90">
                            Mulai: {rm.activeStart} WIB {rm.activeSifat ? `· ${rm.activeSifat}` : ''}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-2xl border border-emerald-800/60 bg-[#0A261B]/90 p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-bold text-white">Antrean Kamar Operasi Hari Ini (Zero-PII)</h3>
                    <span className="text-[11px] text-emerald-200/70">Tanpa Nama Pasien / No. RM / NIK</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-emerald-800/60 text-left text-emerald-200/70">
                          <th className="py-2 pr-3 font-semibold">Kode Antrean</th>
                          <th className="py-2 pr-3 font-semibold">KSM / Layanan</th>
                          <th className="py-2 px-3 font-semibold">Sifat</th>
                          <th className="py-2 px-3 font-semibold">Jadwal</th>
                          <th className="py-2 pl-3 text-right font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-900/50">
                        {ibsData.queue.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-6 text-center text-emerald-200/60">Belum ada jadwal operasi hari ini.</td>
                          </tr>
                        ) : (
                          ibsData.queue.map((q) => (
                            <tr key={q.queueCode}>
                              <td className="py-2.5 pr-3 font-mono font-bold text-white">{q.queueCode}</td>
                              <td className="py-2.5 pr-3 text-emerald-100">{q.ksmSmf}</td>
                              <td className="py-2.5 px-3 text-emerald-200">{q.sifatLabel}</td>
                              <td className="py-2.5 px-3 font-mono text-emerald-100">{q.jamJadwal}</td>
                              <td className="py-2.5 pl-3 text-right font-bold text-emerald-300">{q.status}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : null}
          </div>
        )}

        {activeSlide === 'lab' && (
          <div className="space-y-5">
            {labLoading && !labData ? (
              <div className="py-20 text-center text-emerald-200/70 text-sm">Memuat antrean sampel Laboratorium...</div>
            ) : labError ? (
              <div className="rounded-2xl border border-rose-500/40 bg-rose-950/40 p-6 text-center text-sm text-rose-200">
                {labError}
              </div>
            ) : labData ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {[
                    { label: 'Total Hari Ini', val: String(labData.counters.totalHariIni), cls: 'text-white' },
                    { label: 'Diterima', val: String(labData.counters.diterima), cls: 'text-emerald-100' },
                    { label: 'Diproses', val: String(labData.counters.diproses), cls: 'text-amber-300' },
                    { label: 'Validasi', val: String(labData.counters.validasi), cls: 'text-sky-300' },
                    { label: 'Selesai', val: String(labData.counters.selesai), cls: 'text-emerald-300' },
                    {
                      label: 'Patuh TAT',
                      val: labData.counters.patuhTatPersen === null ? 'TDD' : `${labData.counters.patuhTatPersen.toFixed(1)}%`,
                      cls: 'text-emerald-300',
                    },
                  ].map((c) => (
                    <div key={c.label} className="rounded-2xl border border-emerald-700/40 bg-[#0A2F23]/90 p-3.5 text-center">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-200/70">{c.label}</div>
                      <div className={`mt-1 font-mono text-2xl font-extrabold tabular-nums ${c.cls}`}>{c.val}</div>
                    </div>
                  ))}
                </div>

                <div className="rounded-2xl border border-emerald-700/40 bg-[#0A2F23]/90 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <FlaskConical className="w-4 h-4 text-emerald-300" />
                      Antrean Sampel Laboratorium (Anonim / Zero-PII)
                    </h3>
                    <span className="text-[11px] text-emerald-200/70">
                      CITO Aktif: <strong className="font-mono text-rose-300">{labData.counters.citoAktif}</strong> • Tanpa Nama Pasien, No. RM, maupun NIK
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-emerald-800/60 text-left text-emerald-200/70">
                          <th className="py-2 pr-3 font-semibold">Kode Tiket</th>
                          <th className="py-2 pr-3 font-semibold">Kategori</th>
                          <th className="py-2 px-3 font-semibold">Instalasi</th>
                          <th className="py-2 px-3 font-semibold">Prioritas</th>
                          <th className="py-2 px-3 font-semibold">Jam Masuk</th>
                          <th className="py-2 px-3 font-semibold text-right">Target TAT</th>
                          <th className="py-2 pl-3 text-right font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-900/50">
                        {labData.queue.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-6 text-center text-emerald-200/60">Belum ada antrean sampel laboratorium hari ini.</td>
                          </tr>
                        ) : (
                          labData.queue.map((q) => (
                            <tr key={q.kodeTiket}>
                              <td className="py-2.5 pr-3 font-mono font-bold text-white">{q.kodeTiket}</td>
                              <td className="py-2.5 pr-3 text-emerald-100">{q.kategori}</td>
                              <td className="py-2.5 px-3 text-emerald-200">{q.instalasi}</td>
                              <td className={`py-2.5 px-3 font-bold ${q.jenisRequest === 'CITO' ? 'text-rose-300' : 'text-emerald-200'}`}>{q.jenisRequest}</td>
                              <td className="py-2.5 px-3 font-mono text-emerald-100">{q.jamMasuk}</td>
                              <td className="py-2.5 px-3 text-right font-mono text-emerald-200">{q.targetTatMenit} mnt</td>
                              <td className="py-2.5 pl-3 text-right font-bold text-emerald-300">{q.statusSampel}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : null}
          </div>
        )}

        {activeSlide === 'ponek' && (
          <div className="space-y-5">
            {ponekLoading && !ponekData ? (
              <div className="py-20 text-center text-emerald-200/70 text-sm">Memuat status bed PONEK &amp; Kamar Bersalin (VK)...</div>
            ) : ponekError ? (
              <div className="rounded-2xl border border-rose-500/40 bg-rose-950/40 p-6 text-center text-sm text-rose-200">
                {ponekError}
              </div>
            ) : ponekData ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {[
                    { label: 'Bed Siap (Total)', val: `${ponekData.ponek.ready + ponekData.vk.ready}/${ponekData.ponek.totalBeds + ponekData.vk.totalBeds}`, cls: 'text-emerald-300' },
                    { label: 'Triase Merah', val: String(ponekData.ponek.merah), cls: 'text-rose-300' },
                    { label: 'Triase Kuning', val: String(ponekData.ponek.kuning), cls: 'text-amber-300' },
                    { label: 'Kala I / II-III / IV', val: `${ponekData.vk.kalaI}/${ponekData.vk.kalaII_III}/${ponekData.vk.kalaIV}`, cls: 'text-sky-300' },
                    { label: 'Lahir Hidup Hari Ini', val: String(ponekData.vk.lahirHidupToday), cls: 'text-emerald-300' },
                    { label: 'SC Hari Ini', val: String(ponekData.vk.scToday + ponekData.ponek.scCitoToday), cls: 'text-sky-300' },
                  ].map((c) => (
                    <div key={c.label} className="rounded-2xl border border-emerald-700/40 bg-[#0A2F23]/90 p-3.5 text-center">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-200/70">{c.label}</div>
                      <div className={`mt-1 font-mono text-2xl font-extrabold tabular-nums ${c.cls}`}>{c.val}</div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-emerald-600/50 bg-[#0A2F23]/90 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        <Baby className="w-4 h-4 text-emerald-300" />
                        IGD Kebidanan / PONEK (1 Bed — Zero-PII)
                      </h3>
                      <span className="text-[11px] font-mono text-emerald-200/80">
                        Siap: {ponekData.ponek.ready} · Terisi: {ponekData.ponek.occupied}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5">
                      {ponekData.ponek.beds.map((b) => (
                        <div
                          key={b.idBed}
                          className={`rounded-xl border p-3 ${
                            b.statusBed === 'OCCUPIED'
                              ? 'border-emerald-400/70 bg-emerald-800/45'
                              : b.statusBed === 'CLEANING'
                                ? 'border-amber-400/50 bg-amber-900/25'
                                : 'border-emerald-700/40 bg-[#062017]/80'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-xs font-extrabold text-emerald-200">{b.idBed}</span>
                            <span className="text-[11px] font-bold text-white">
                              {b.statusBed === 'OCCUPIED' ? 'TERISI' : b.statusBed === 'READY' ? 'SIAP' : b.statusBed}
                            </span>
                          </div>
                          <div className="mt-1 text-[11px] text-emerald-100/80 truncate">{b.labelShort}</div>
                          <div className="mt-1 text-[11px] text-emerald-200/70">
                            {b.triase ? `Triase: ${b.triase}` : b.kategori}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-blue-500/50 bg-[#0C213D]/85 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        <BedDouble className="w-4 h-4 text-blue-300" />
                        Kamar Bersalin / VK (4 Bed — Zero-PII)
                      </h3>
                      <span className="text-[11px] font-mono text-blue-200/80">
                        Siap: {ponekData.vk.ready} · Terisi: {ponekData.vk.occupied}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      {ponekData.vk.beds.map((b) => (
                        <div
                          key={b.idBed}
                          className={`rounded-xl border p-3 ${
                            b.statusBed === 'OCCUPIED'
                              ? 'border-blue-400/70 bg-blue-800/45'
                              : b.statusBed === 'CLEANING'
                                ? 'border-amber-400/50 bg-amber-900/25'
                                : 'border-blue-700/40 bg-[#08172B]/80'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-xs font-extrabold text-blue-200">{b.idBed}</span>
                            <span className="text-[11px] font-bold text-white">
                              {b.statusBed === 'OCCUPIED' ? 'TERISI' : b.statusBed === 'READY' ? 'SIAP' : b.statusBed}
                            </span>
                          </div>
                          <div className="mt-1 text-[11px] text-blue-100/80 truncate">{b.labelShort}</div>
                          <div className="mt-1 text-[11px] text-blue-200/70">
                            {b.statusVk ? b.statusVk.replace(/_/g, ' ') : b.kategori}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                <p className="text-center text-[11px] text-emerald-200/60">
                  Layar Informasi Publik Anonim (Zero-PII) — Tanpa Nama Pasien, No. RM, maupun NIK. Avg Response Time PONEK: {ponekData.ponek.avgRespMenit === null ? 'TDD' : `${ponekData.ponek.avgRespMenit} mnt`}.
                </p>
              </>
            ) : null}
          </div>
        )}
      </main>
    </div>
  );
}
