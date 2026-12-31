import { useState } from 'react';
import { RSUD_LOGO_URL } from '../lib/officialLetterhead';

interface RsudLoadingScreenProps {
  variant?: 'fullscreen' | 'panel';
  message?: string;
  title?: string;
  footer?: string;
  className?: string;
}

export function RsudLoadingScreen({
  variant = 'panel',
  message = 'Menarik data layanan...',
  title = 'SIM-YANMED',
  footer = 'RSUD RENGASDENGKLOK',
  className = '',
}: RsudLoadingScreenProps) {
  const [logoError, setLogoError] = useState(false);
  const isFull = variant === 'fullscreen';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={message}
      className={[
        'rsud-splash-bg relative flex flex-col items-center justify-between overflow-hidden text-white select-none',
        isFull
          ? 'fixed inset-0 z-50 min-h-screen w-full px-6 py-10 sm:py-12'
          : 'min-h-[420px] md:min-h-[520px] w-full rounded-3xl px-6 py-8 sm:py-10 shadow-lg border border-white/10',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* Top spacer for vertical optical centering */}
      <div className={isFull ? 'h-6' : 'h-4'} aria-hidden="true" />

      {/* Center Emblem & Copy */}
      <div className="flex flex-col items-center text-center">
        <div
          className={[
            'relative flex items-center justify-center',
            isFull ? 'w-52 h-52 sm:w-56 sm:h-56 mb-8' : 'w-44 h-44 sm:w-48 sm:h-48 mb-6',
          ].join(' ')}
        >
          {/* Outer concentric rounded-square pulse ring */}
          <div
            aria-hidden="true"
            className={[
              'rsud-pulse-ring-outer absolute inset-0 border border-white/18 bg-white/[0.02]',
              isFull ? 'rounded-[2.75rem]' : 'rounded-[2.25rem]',
            ].join(' ')}
          />
          {/* Inner concentric rounded-square pulse ring */}
          <div
            aria-hidden="true"
            className={[
              'rsud-pulse-ring-inner absolute border border-white/24 bg-white/[0.04]',
              isFull ? 'inset-4 rounded-[2.25rem]' : 'inset-3.5 rounded-[1.85rem]',
            ].join(' ')}
          />
          {/* White rounded-square emblem containing official RSUD Rengasdengklok logo */}
          <div
            className={[
              'relative z-10 flex items-center justify-center bg-white shadow-[0_18px_45px_rgba(4,24,20,0.42)]',
              isFull
                ? 'w-32 h-32 sm:w-36 sm:h-36 rounded-[1.9rem] p-4'
                : 'w-28 h-28 sm:w-32 sm:h-32 rounded-[1.65rem] p-3.5',
            ].join(' ')}
          >
            {!logoError ? (
              <img
                src={RSUD_LOGO_URL}
                alt="Logo RSUD Rengasdengklok"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="w-full h-full object-contain"
              />
            ) : (
              <span
                className={[
                  'font-extrabold tracking-tight text-[#0D3B34]',
                  isFull ? 'text-4xl' : 'text-3xl',
                ].join(' ')}
              >
                RS
              </span>
            )}
          </div>
        </div>

        <h2
          className={[
            'font-bold tracking-wide text-white text-balance',
            isFull ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl',
          ].join(' ')}
        >
          {title}
        </h2>
        {message && (
          <p
            className={[
              'mt-2.5 max-w-md font-medium text-[#CBE4DC]/85 tracking-[0.01em]',
              isFull ? 'text-sm sm:text-[15px]' : 'text-xs sm:text-sm',
            ].join(' ')}
          >
            {message}
          </p>
        )}
      </div>

      {/* Bottom Institutional Footer */}
      <p
        className={[
          'font-medium uppercase text-[#CBE4DC]/75 tracking-[0.24em] text-center',
          isFull ? 'text-xs sm:text-[13px]' : 'text-[11px] sm:text-xs',
        ].join(' ')}
      >
        {footer}
      </p>
    </div>
  );
}
