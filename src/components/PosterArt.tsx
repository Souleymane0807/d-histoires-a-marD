import React from 'react';
import { Series } from '../types';

interface PosterArtProps {
  series: Series;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showBadgeText?: string;
}

export const PosterArt: React.FC<PosterArtProps> = ({
  series,
  className = '',
  size = 'md',
  showBadgeText,
}) => {
  const [c1, c2] = series.c;

  const renderMotif = () => {
    switch (series.motif) {
      case 'curtain':
        return (
          <svg
            viewBox="0 0 240 360"
            className="absolute inset-0 h-full w-full opacity-35 mix-blend-screen pointer-events-none"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M0 0 H72 C62 120, 44 240, 56 360 H0 Z"
              fill="rgba(255,255,255,0.22)"
            />
            <path
              d="M240 0 H168 C178 120, 196 240, 184 360 H240 Z"
              fill="rgba(255,255,255,0.16)"
            />
            <circle cx="120" cy="140" r="64" fill="none" stroke="rgba(255,255,255,0.26)" strokeWidth="1.5" />
            <line x1="120" y1="36" x2="120" y2="244" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
          </svg>
        );
      case 'ring':
        return (
          <svg
            viewBox="0 0 240 360"
            className="absolute inset-0 h-full w-full opacity-35 mix-blend-screen pointer-events-none"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <circle cx="104" cy="144" r="56" fill="none" stroke="rgba(255,255,255,0.34)" strokeWidth="2" />
            <circle cx="136" cy="160" r="56" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" />
            <path d="M24 280 Q120 220 216 280" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
          </svg>
        );
      case 'prism':
        return (
          <svg
            viewBox="0 0 240 360"
            className="absolute inset-0 h-full w-full opacity-35 mix-blend-screen pointer-events-none"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <polygon points="120,42 204,210 36,210" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" />
            <polygon points="120,86 176,204 64,204" fill="rgba(255,255,255,0.08)" />
            <line x1="20" y1="240" x2="220" y2="110" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
          </svg>
        );
      case 'silhouette':
      default:
        return (
          <svg
            viewBox="0 0 240 360"
            className="absolute inset-0 h-full w-full opacity-35 mix-blend-screen pointer-events-none"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <rect x="48" y="54" width="144" height="210" rx="72" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />
            <rect x="72" y="84" width="96" height="150" rx="48" fill="rgba(255,255,255,0.09)" />
          </svg>
        );
    }
  };

  const titleClasses =
    size === 'lg'
      ? 'text-2xl sm:text-3xl leading-[1.12]'
      : size === 'sm'
      ? 'text-lg leading-[1.15]'
      : 'text-xl leading-[1.15]';

  return (
    <div
      className={`relative aspect-[9/14] w-full overflow-hidden rounded-2xl select-none transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform hover:scale-[1.03] active:scale-[0.98] group-hover:scale-[1.03] group-focus-visible:scale-[1.03] group-active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none ${className}`}
      style={{
        background: `linear-gradient(162deg, ${c1} 0%, ${c2} 100%)`,
      }}
    >
      <div className="poster-grain absolute inset-0 opacity-60 pointer-events-none" aria-hidden="true" />
      <div
        className="absolute -top-12 -right-12 h-44 w-44 rounded-full blur-2xl opacity-35 pointer-events-none"
        style={{ backgroundColor: c1 }}
        aria-hidden="true"
      />
      {renderMotif()}
      {/* Measured contrast scrim */}
      <div
        className="absolute inset-0 bg-gradient-to-t from-[#14102b]/95 via-[#14102b]/35 to-transparent pointer-events-none"
        aria-hidden="true"
      />
      <div className="relative z-10 flex h-full flex-col justify-between p-4">
        <div className="flex items-center justify-between text-[11px] font-medium tracking-wide text-[#f6f2ff]/80">
          <span>{series.location}</span>
          {showBadgeText ? (
            <span className="font-mono text-[#ffb020]">{showBadgeText}</span>
          ) : null}
        </div>
        <div>
          <p className="mb-1 text-xs font-medium text-[#f6f2ff]/75">
            {series.cat} · <span className="tabular-nums">{series.eps} ép.</span>
          </p>
          <h3 className={`font-serif font-bold text-[#f6f2ff] text-balance ${titleClasses}`}>
            {series.t}
          </h3>
        </div>
      </div>
    </div>
  );
};
