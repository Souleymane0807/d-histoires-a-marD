import React, { useState } from 'react';
import { ArrowDown, Play } from 'lucide-react';
import { countFreeEpisodes, formatFCFA } from '../data/catalog';
import { RideauConfig, Series } from '../types';
import { PosterArt } from './PosterArt';
import { PWAInstallButton } from './PWAInstallBanner';

interface LandingHeroProps {
  seriesList: Series[];
  config: RideauConfig;
  onExploreCatalog: () => void;
  onOpenSeries: (seriesId: string) => void;
  onPlayEpisode: (seriesId: string, episodeNum: number) => void;
  onOpenAdmin?: () => void;
}

const DOT_GRID_4X4 = Array.from({ length: 16 }, (_, i) => i);
const DOT_GRID_2X4 = Array.from({ length: 8 }, (_, i) => i);

export const LandingHero: React.FC<LandingHeroProps> = ({
  seriesList,
  config,
  onExploreCatalog,
  onOpenSeries,
  onPlayEpisode,
  onOpenAdmin,
}) => {
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const spotlight = seriesList[spotlightIndex] || seriesList[0];

  if (!spotlight) {
    return (
      <section aria-label="Présentation de Rideau" className="space-y-6">
        <div
          className="rounded-[28px] p-2.5 sm:p-4 shadow-2xl"
          style={{ backgroundColor: 'var(--rideau-tpl-frame)' }}
        >
          <div
            className="relative overflow-hidden rounded-[20px] shadow-xl"
            style={{ backgroundColor: 'var(--rideau-tpl-light)' }}
          >
            <div className="relative z-20 grid min-h-[420px] lg:grid-cols-[0.95fr_1.05fr]">
              <div className="flex flex-col justify-between gap-8 bg-[var(--rideau-tpl-navy)] p-6 sm:p-9 lg:p-11 text-white">
                <div className="flex items-center gap-3">
                  <img
                    src="/assets/aistudio/file_00000000ea488211895050f9dbf59b5f_c4bc2fc7.png"
                    alt={`Logo ${config.nom}`}
                    className="h-12 w-12 shrink-0 rounded-2xl object-cover shadow-md ring-1 ring-white/15"
                  />
                  <span className="font-serif text-2xl font-bold tracking-tight text-white">
                    {config.nom}
                    <span className="text-[#ff4d6d]">.</span>
                  </span>
                </div>

                <div className="space-y-3 max-w-sm">
                  <p className="text-xs font-medium tracking-wide text-white/75">
                    Cinéma vertical 9:16
                  </p>
                  <h1 className="font-serif text-[clamp(2.1rem,3.6vw,3.1rem)] font-bold leading-[1.08] tracking-tight text-white text-balance">
                    Séries courtes{' '}
                    <span className="block" style={{ color: 'var(--rideau-tpl-mint)' }}>
                      Drames & Passions
                    </span>
                  </h1>
                </div>

                <div className="pb-2">
                  <p
                    className="text-lg font-bold leading-snug"
                    style={{ color: 'var(--rideau-tpl-mint)' }}
                  >
                    Plateforme prête à diffuser
                  </p>
                  <p className="mt-1 text-xs text-white/75">
                    Catalogue vierge géré depuis le Panel Admin
                  </p>
                </div>
              </div>

              <div
                className="flex flex-col justify-center gap-6 p-6 sm:p-9 lg:p-11"
                style={{ color: 'var(--rideau-tpl-light-text)' }}
              >
                <div className="space-y-3">
                  <p
                    className="text-xs font-semibold"
                    style={{ color: 'var(--rideau-tpl-accent-text)' }}
                  >
                    Première mise en ligne
                  </p>
                  <h2 className="font-serif text-2xl font-bold sm:text-3xl">
                    Aucune série ni épisode publié pour le moment
                  </h2>
                  <p
                    className="max-w-lg text-sm sm:text-base leading-relaxed"
                    style={{ color: 'var(--rideau-tpl-light-muted)' }}
                  >
                    Ajoutez votre première série, configurez le nombre d’épisodes gratuits et liez vos vidéos directement depuis l’espace d’administration sécurisé.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {onOpenAdmin && (
                    <button
                      type="button"
                      onClick={onOpenAdmin}
                      className="inline-flex min-h-[46px] items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-white transition-transform duration-150 hover:opacity-95 active:scale-[0.98] whitespace-nowrap"
                      style={{ backgroundColor: 'var(--rideau-tpl-navy)' }}
                    >
                      <span>Ouvrir l’administration</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onExploreCatalog}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors hover:opacity-85 whitespace-nowrap"
                    style={{
                      borderColor: 'var(--rideau-tpl-frame)',
                      color: 'var(--rideau-tpl-light-text)',
                    }}
                  >
                    <span>Voir le catalogue</span>
                    <ArrowDown
                      className="h-4 w-4"
                      style={{ color: 'var(--rideau-tpl-accent-text)' }}
                      aria-hidden="true"
                    />
                  </button>
                  <PWAInstallButton variant="hero" label="Installer l’app" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const totalEpisodes = seriesList.reduce((acc, s) => acc + s.eps, 0);
  const spotlightFreeCount = countFreeEpisodes(spotlight);
  const freePercent = Math.round((spotlightFreeCount / Math.max(1, spotlight.eps)) * 100);

  return (
    <section aria-label="Présentation de Rideau" className="space-y-6">
      {/* Teal-framed organic split hero inspired by the provided landing template */}
      <div
        className="rounded-[28px] p-2.5 sm:p-4 shadow-2xl"
        style={{ backgroundColor: 'var(--rideau-tpl-frame)' }}
      >
        <div
          className="relative overflow-hidden rounded-[20px] shadow-xl"
          style={{ backgroundColor: 'var(--rideau-tpl-light)' }}
        >
          {/* Left-to-right organic curved navy backdrop on desktop */}
          <svg
            viewBox="0 0 1200 660"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
            aria-hidden="true"
          >
            {/* Dark petrol navy organic left shape */}
            <path
              d="M0 0 H555 C525 130, 505 225, 475 300 C445 375, 390 410, 355 480 C320 550, 290 615, 215 620 L0 620 Z"
              fill="var(--rideau-tpl-navy)"
            />
            {/* Mint-teal organic S-ribbon wrapping the bottom-right media frame */}
            <path
              d="M310 660 C350 565, 435 515, 535 510 C630 505, 680 465, 725 405 C770 345, 830 320, 920 320 L1200 320 L1200 660 Z"
              fill="var(--rideau-tpl-mint)"
            />
            {/* Crisp light mask carving out the rounded-top-left media container */}
            <path
              d="M575 660 C605 570, 665 535, 745 510 C795 495, 815 445, 840 400 C865 355, 905 348, 975 348 L1200 348 L1200 660 Z"
              fill="var(--rideau-tpl-light)"
            />
          </svg>

          {/* Decorative geometric dot grids matching the template */}
          <div
            className="pointer-events-none absolute left-5 bottom-12 z-10 hidden grid-cols-2 gap-2 opacity-90 lg:grid"
            aria-hidden="true"
          >
            {DOT_GRID_2X4.map((idx) => (
              <span key={idx} className="h-2 w-2 rounded-full bg-white" />
            ))}
          </div>

          <div
            className="pointer-events-none absolute left-[32%] top-[44%] z-10 hidden grid-cols-4 gap-2 opacity-90 lg:grid"
            aria-hidden="true"
          >
            {DOT_GRID_4X4.map((idx) => (
              <span key={idx} className="h-2 w-2 rounded-full bg-white" />
            ))}
          </div>

          {/* Concentric mint semi-circle arches at bottom center-left */}
          <svg
            viewBox="0 0 210 56"
            className="pointer-events-none absolute bottom-0 left-[23%] z-10 hidden h-12 w-48 lg:block"
            aria-hidden="true"
          >
            {[35, 105, 175].map((cx) => (
              <g key={cx}>
                <circle
                  cx={cx}
                  cy="56"
                  r="26"
                  fill="none"
                  stroke="var(--rideau-tpl-mint)"
                  strokeWidth="6"
                />
                <circle
                  cx={cx}
                  cy="56"
                  r="13"
                  fill="none"
                  stroke="var(--rideau-tpl-mint)"
                  strokeWidth="6"
                />
              </g>
            ))}
          </svg>

          {/* Main 2-column content grid */}
          <div className="relative z-20 grid min-h-[540px] lg:grid-cols-[0.95fr_1.05fr]">
            {/* LEFT DARK PETROL PANEL */}
            <div className="flex flex-col justify-between gap-8 bg-[var(--rideau-tpl-navy)] lg:bg-transparent p-6 sm:p-9 lg:p-11 text-white">
              {/* Official Rideau Logo */}
              <div className="flex items-center gap-3">
                <img
                  src="/assets/aistudio/file_00000000ea488211895050f9dbf59b5f_c4bc2fc7.png"
                  alt={`Logo ${config.nom}`}
                  className="h-12 w-12 shrink-0 rounded-2xl object-cover shadow-md ring-1 ring-white/15"
                />
                <span className="font-serif text-2xl font-bold tracking-tight text-white">
                  {config.nom}
                  <span className="text-[#ff4d6d]">.</span>
                </span>
              </div>

              {/* Main Display Title */}
              <div className="space-y-3 max-w-sm">
                <p className="text-xs font-medium tracking-wide text-white/75">
                  Cinéma vertical 9:16 · Abidjan
                </p>
                <h1 className="font-serif text-[clamp(2.1rem,3.6vw,3.1rem)] font-bold leading-[1.08] tracking-tight text-white text-balance">
                  Séries courtes{' '}
                  <span className="block" style={{ color: 'var(--rideau-tpl-mint)' }}>
                    Drames & Passions
                  </span>
                </h1>
              </div>

              {/* Bold Offer Callout matching "30% Discount" slot */}
              <div className="pb-2 lg:pb-8">
                <p className="font-mono text-4xl sm:text-5xl font-bold tracking-tight text-white tabular-nums leading-none">
                  {freePercent}%
                </p>
                <p
                  className="mt-1.5 text-lg font-bold leading-snug"
                  style={{ color: 'var(--rideau-tpl-mint)' }}
                >
                  Gratuits dès le début
                </p>
                <p className="mt-1 text-xs text-white/75 tabular-nums">
                  {spotlightFreeCount} épisodes offerts sur {spotlight.eps} par série
                </p>
              </div>
            </div>

            {/* RIGHT CONTRAST PANEL */}
            <div
              className="flex flex-col justify-between gap-6 p-6 sm:p-9 lg:p-11"
              style={{ color: 'var(--rideau-tpl-light-text)' }}
            >
              {/* Top interactive series tabs echoing the top-right nav pill strip */}
              <div className="flex flex-wrap items-center justify-start lg:justify-end gap-1.5">
                {seriesList.slice(0, 4).map((s, idx) => {
                  const active = idx === spotlightIndex;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSpotlightIndex(idx)}
                      aria-pressed={active}
                      className="min-h-[36px] rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--rideau-tpl-navy)',
                              color: '#ffffff',
                            }
                          : {
                              color: 'var(--rideau-tpl-light-text)',
                            }
                      }
                    >
                      {s.t}
                    </button>
                  );
                })}
              </div>

              {/* Editorial Value Copy + Primary Actions */}
              <div className="space-y-4 lg:pl-8">
                <div className="space-y-2">
                  <p
                    className="text-xs font-semibold"
                    style={{ color: 'var(--rideau-tpl-accent-text)' }}
                  >
                    À l’affiche · {spotlight.cat} · {spotlight.location}
                  </p>
                  <p
                    className="max-w-lg text-sm sm:text-base leading-relaxed"
                    style={{ color: 'var(--rideau-tpl-light-muted)' }}
                  >
                    {spotlight.syn}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onPlayEpisode(spotlight.id, 1)}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-white transition-transform duration-150 hover:opacity-95 active:scale-[0.98] whitespace-nowrap"
                    style={{ backgroundColor: 'var(--rideau-tpl-navy)' }}
                  >
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>Regarder l’épisode 1 gratuit</span>
                  </button>

                  <button
                    type="button"
                    onClick={onExploreCatalog}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors hover:opacity-85 whitespace-nowrap"
                    style={{
                      borderColor: 'var(--rideau-tpl-frame)',
                      color: 'var(--rideau-tpl-light-text)',
                    }}
                  >
                    <span>Parcourir le catalogue</span>
                    <ArrowDown
                      className="h-4 w-4"
                      style={{ color: 'var(--rideau-tpl-accent-text)' }}
                      aria-hidden="true"
                    />
                  </button>
                  <PWAInstallButton variant="hero" label="Installer l’app" />
                </div>
              </div>

              {/* Bottom-Right Framed Media Card cradling interactive spotlight series */}
              <div className="relative pt-2 lg:pl-14">
                {/* Dark petrol dot grid overlay matching top-right of template photo */}
                <div
                  className="pointer-events-none absolute right-2 top-5 z-20 hidden grid-cols-4 gap-1.5 sm:grid"
                  aria-hidden="true"
                >
                  {DOT_GRID_4X4.map((idx) => (
                    <span
                      key={idx}
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: 'var(--rideau-tpl-navy)' }}
                    />
                  ))}
                </div>

                <div
                  className="relative overflow-hidden rounded-tl-[48px] rounded-tr-2xl rounded-b-2xl border p-4 shadow-lg"
                  style={{
                    borderColor: 'rgba(14, 53, 77, 0.14)',
                    backgroundColor: 'var(--rideau-surface)',
                  }}
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <button
                      type="button"
                      onClick={() => onOpenSeries(spotlight.id)}
                      aria-label={`Découvrir la série ${spotlight.t}`}
                      className="group w-28 shrink-0 touch-manipulation text-left focus-visible:outline-2 focus-visible:outline-[#ffb020] rounded-2xl"
                    >
                      <PosterArt
                        series={spotlight}
                        size="sm"
                        showBadgeText={`${spotlightFreeCount} gratuits`}
                        className="shadow-xl"
                      />
                    </button>

                    <div className="min-w-0 flex-1 space-y-2">
                      <p className="text-xs font-medium text-[#5ed6b9] tabular-nums">
                        {spotlight.eps} épisodes · {spotlight.durationPerEp}/ép.
                      </p>
                      <h2 className="font-serif text-xl font-bold text-[#f6f2ff] truncate">
                        {spotlight.t}
                      </h2>
                      <p className="text-xs leading-relaxed text-[#b0a6d6] line-clamp-2">
                        {spotlight.episodeTeasers?.[0] || spotlight.syn}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => onOpenSeries(spotlight.id)}
                          className="text-xs font-semibold text-[#ffb020] hover:underline underline-offset-4 whitespace-nowrap"
                        >
                          Voir les {spotlight.eps} épisodes
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Full-width 4-Column Quantitative Strip below Hero Split */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-4 sm:p-5">
          <p className="font-serif text-2xl font-bold text-[var(--rideau-text)] tabular-nums">
            {seriesList.length} séries
          </p>
          <p className="mt-1 text-xs text-[var(--rideau-muted)]">
            Productions originales locales
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-4 sm:p-5">
          <p className="font-serif text-2xl font-bold text-[var(--rideau-text)] tabular-nums">
            {totalEpisodes} épisodes
          </p>
          <p className="mt-1 text-xs text-[var(--rideau-muted)]">
            Formats courts de 2 à 3 min
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-4 sm:p-5">
          <p className="font-serif text-2xl font-bold text-[#5ed6b9] tabular-nums">
            {spotlightFreeCount} gratuits
          </p>
          <p className="mt-1 text-xs text-[var(--rideau-muted)]">
            Offerts au début de chaque série
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-4 sm:p-5">
          <p className="font-serif text-2xl font-bold text-[var(--rideau-text)] tabular-nums">
            {formatFCFA(config.prixSerie)}
          </p>
          <p className="mt-1 text-xs text-[var(--rideau-muted)]">
            Ou Pass 30 jours à {formatFCFA(config.prixTout)}
          </p>
        </div>
      </div>
    </section>
  );
};
