import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Maximize2, Minimize2, RefreshCw } from 'lucide-react';
import type { RanapPublicTvSummary } from '../shared/types';
import { apiFetch } from '../lib/api';
import rsudLogo from '../assets/images/logo-rsud-rengasdengklok.png';

interface RanapTvDisplayProps {
  onClose: () => void;
}

export function RanapTvDisplay({ onClose }: RanapTvDisplayProps) {
  const [data, setData] = useState<RanapPublicTvSummary | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [clockText, setClockText] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const loadSummary = useCallback(async () => {
    try {
      const res = await apiFetch<RanapPublicTvSummary>('/api/public/ranap-tv');
      setData(res);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat ketersediaan tempat tidur.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
    const refreshId = window.setInterval(loadSummary, 30000);
    return () => window.clearInterval(refreshId);
  }, [loadSummary]);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const formatted = now.toLocaleString('id-ID', {
        timeZone: 'Asia/Jakarta',
        weekday: 'long',
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setClockText(`${formatted} WIB`);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // fullscreen optional
    }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-[#071510] text-white overflow-y-auto flex flex-col">
      {/* Top TV Header */}
      <header className="px-6 lg:px-10 py-4 bg-[#064E3B] border-b border-emerald-800/60 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="bg-white/95 rounded-xl p-1.5 shrink-0">
            <img src={rsudLogo} alt="Logo RSUD Rengasdengklok" referrerPolicy="no-referrer" className="h-9 w-auto object-contain" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight truncate">
              Informasi Ketersediaan Tempat Tidur · RSUD Rengasdengklok
            </h1>
            <p className="text-xs text-emerald-100/80 truncate">
              SK Direktur 5 Zona / 123 Bed · Pembaruan otomatis setiap 30 detik · Tanpa data pribadi pasien
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="font-mono tabular-nums text-xs sm:text-sm text-emerald-100 hidden md:inline">
            {clockText}
          </span>
          <button
            type="button"
            onClick={loadSummary}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Segarkan
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            {isFullscreen ? 'Keluar Penuh' : 'Layar Penuh'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-[#064E3B] hover:bg-emerald-50 text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali
          </button>
        </div>
      </header>

      <main className="flex-1 p-6 lg:p-10 max-w-[1600px] w-full mx-auto space-y-6">
        {loading && !data ? (
          <div className="py-24 text-center text-emerald-100/80 text-sm">Memuat status ketersediaan tempat tidur...</div>
        ) : error ? (
          <div className="rounded-2xl bg-rose-950/60 border border-rose-800 p-5 text-sm text-rose-100">{error}</div>
        ) : data ? (
          <>
            {/* Grand Totals */}
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
              {[
                ['Total Kapasitas', data.totals.total, 'text-white', 'bg-[#0E241C] border-emerald-900/80'],
                ['Tersedia (Ready)', data.totals.ready, 'text-emerald-300', 'bg-[#0B2E20] border-emerald-600/60'],
                ['Terisi', data.totals.occupied, 'text-sky-300', 'bg-[#0D2130] border-sky-800/60'],
                ['Cleaning', data.totals.cleaning, 'text-amber-300', 'bg-[#29200C] border-amber-700/60'],
                ['Perbaikan', data.totals.maintenance, 'text-rose-300', 'bg-[#2A1116] border-rose-800/60'],
                ['BOR Saat Ini', `${data.totals.borPercent}%`, 'text-emerald-200', 'bg-[#0E241C] border-emerald-900/80'],
              ].map(([label, val, valCls, cardCls]) => (
                <div key={label as string} className={`rounded-2xl border p-5 ${cardCls}`}>
                  <div className="text-xs font-semibold text-emerald-100/75">{label as string}</div>
                  <div className={`text-4xl font-bold font-mono tabular-nums mt-2 ${valCls}`}>{val as number | string}</div>
                </div>
              ))}
            </div>

            {/* Rekap per Kelas */}
            <section className="space-y-3">
              <h2 className="text-base font-bold text-emerald-100">Ketersediaan per Kelas Perawatan</h2>
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                {data.classes.map((cls) => (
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

            {/* 5 Zona Rawat Inap */}
            <section className="space-y-3">
              <h2 className="text-base font-bold text-emerald-100">Rincian 5 Zona Rawat Inap</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
                {data.zones.map((z) => (
                  <div key={z.kodeZona} className="rounded-2xl bg-[#0D1F18] border border-emerald-900/80 p-5 flex flex-col justify-between gap-4">
                    <div>
                      <div className="text-xs font-mono text-emerald-300/90">{z.kodeZona} · {z.lantai}</div>
                      <h3 className="text-lg font-bold text-white mt-0.5">{z.namaZona}</h3>
                      <p className="text-xs text-emerald-100/70 mt-0.5">{z.peruntukan}</p>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs text-emerald-100/75">Bed Tersedia</span>
                        <span className="text-3xl font-bold font-mono tabular-nums text-emerald-300">{z.ready}</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-emerald-400 transition-all"
                          style={{ width: `${Math.min(100, z.borPercent)}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[11px] font-mono tabular-nums text-emerald-100/75">
                        <span>Terisi {z.occupied}/{z.total}</span>
                        <span>BOR {z.borPercent}%</span>
                      </div>
                      <div className="text-[11px] text-emerald-100/60">
                        Cleaning: {z.cleaning} · Perbaikan: {z.maintenance}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}
