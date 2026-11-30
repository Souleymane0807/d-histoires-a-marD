import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpDown, Bookmark, CheckCircle2, ChevronDown, Crown, Handshake, KeyRound, LockOpen, Moon, Play, Search, Settings, Smartphone, X } from 'lucide-react';
import {
  countFreeEpisodes,
  formatFCFA,
  isEpisodeUnlocked,
  isSeriesUnlocked,
} from './data/catalog';
import { useAdminAuth } from './hooks/useAdminAuth';
import { buildOfflineEpisodeKey, useOfflineEpisodes } from './hooks/useOfflineEpisodes';
import { PushAlertRecord, usePushNotifications } from './hooks/usePushNotifications';
import { useRideauStore } from './hooks/useRideauStore';
import { useThemeMode } from './hooks/useThemeMode';
import { AppSection, Series } from './types';
import { AdminAuthGate } from './components/AdminAuthGate';
import { AffiliatePortalModal } from './components/AffiliatePortalModal';
import { MobileTabBar } from './components/MobileTabBar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OfflineLibraryCard } from './components/OfflineLibraryCard';
import { PaywallModal } from './components/PaywallModal';
import { PlayerOverlay } from './components/PlayerOverlay';
import { PosterArt } from './components/PosterArt';
import { PosterSkeletonGrid } from './components/PosterSkeleton';
import { PushPreferencesCard, PushToastBanner } from './components/PushNotificationsPanel';
import { LandingHero } from './components/LandingHero';
import { LandingSections } from './components/LandingSections';
import { PWAInstallBanner, PWAInstallButton } from './components/PWAInstallBanner';
import { SeriesDetailView } from './components/SeriesDetailView';
import { SettingsModal } from './components/SettingsModal';
import { StudioModal } from './components/StudioModal';
import { TopBar } from './components/TopBar';
import { AdminPanel } from './components/AdminPanel';

type CatalogSort = 'recent' | 'rating' | 'alpha';

export default function App() {
  const adminAuth = useAdminAuth();

  const {
    config,
    seriesList,
    videos,
    leads,
    affiliates,
    affiliateSales,
    affiliateApplications,
    activeReferral,
    unlocks,
    passExpiry,
    progress,
    favorites,
    userRatings,
    activeSeriesId,
    navigateToSeries,
    applyReferralCode,
    redeemCode,
    markEpisodeWatched,
    toggleFavorite,
    rateSeries,
    updateConfig,
    updateEpisodeVideo,
    uploadEpisodeVideo,
    addSeries,
    updateSeries,
    deleteSeries,
    updateEpisodeTitle,
    updateEpisodeRestriction,
    deleteLead,
    createAffiliate,
    updateAffiliate,
    deleteAffiliate,
    recordAffiliateSale,
    toggleAffiliateSaleStatus,
    deleteAffiliateSale,
    payoutAffiliate,
    approveAffiliateApplication,
    dismissAffiliateApplication,
    resetAllData,
    clearUnlocksOnly,
  } = useRideauStore(adminAuth.token, adminAuth.invalidateSession);

  const {
    isSupported: pushSupported,
    permission: pushPermission,
    preferences: pushPreferences,
    history: pushHistory,
    activeToast: pushToast,
    statusMessage: pushStatusMessage,
    enableNotifications,
    disableNotifications,
    toggleCategory: togglePushCategory,
    dispatchNotification,
    dismissToast,
    clearHistory: clearPushHistory,
  } = usePushNotifications();

  const { theme, setTheme } = useThemeMode();

  const [selectedCategory, setSelectedCategory] = useState<string>('Tout');
  const [sortBy, setSortBy] = useState<CatalogSort>('recent');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeSection, setActiveSection] = useState<AppSection>('catalogue');
  const [isCatalogLoading, setIsCatalogLoading] = useState<boolean>(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const loadingTimerRef = useRef<number | null>(null);
  const catalogRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    loadingTimerRef.current = window.setTimeout(() => {
      setIsCatalogLoading(false);
    }, 600);
    return () => {
      if (loadingTimerRef.current !== null) {
        window.clearTimeout(loadingTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isSettingsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsSettingsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSettingsOpen]);

  const handleSelectCategory = (cat: string) => {
    if (cat === selectedCategory) return;
    setSelectedCategory(cat);
    setIsCatalogLoading(true);
    if (loadingTimerRef.current !== null) {
      window.clearTimeout(loadingTimerRef.current);
    }
    loadingTimerRef.current = window.setTimeout(() => {
      setIsCatalogLoading(false);
    }, 260);
  };

  // Player state
  const [playing, setPlaying] = useState<{ seriesId: string; episodeNum: number } | null>(null);

  // Paywall state: undefined = closed, null = global pass/code modal, string = seriesId
  const [paywallSeriesId, setPaywallSeriesId] = useState<string | null | undefined>(undefined);

  // Studio modal state
  const [studioState, setStudioState] = useState<{
    open: boolean;
    seriesId?: string;
    episodeNum?: number;
  }>({ open: false });

  // Creator affiliate portal modal state
  const [affiliatePortal, setAffiliatePortal] = useState<{
    open: boolean;
    tab: 'join' | 'dashboard';
  }>({ open: false, tab: 'join' });

  const isAdmin = adminAuth.isAuthenticated;
  const hasAllAccess = Boolean(unlocks['*']);
  const effectiveUnlocks = useMemo(
    () => (isAdmin ? { ...unlocks, '*': true } : unlocks),
    [isAdmin, unlocks]
  );

  const {
    cachedEpisodes,
    offlineList,
    downloading: downloadingEpisodes,
    totalCachedBytes,
    storageEstimate,
    cacheEpisode,
    cacheAllUnlockedForSeries,
    removeCachedEpisode,
    clearAllOfflineEpisodes,
  } = useOfflineEpisodes(seriesList, videos, effectiveUnlocks, passExpiry, isAdmin);

  const categories = useMemo(
    () => ['Tout', ...Array.from(new Set(seriesList.map((s) => s.cat)))],
    [seriesList]
  );

  const activeSeries: Series | undefined = useMemo(
    () => (activeSeriesId ? seriesList.find((s) => s.id === activeSeriesId) : undefined),
    [activeSeriesId, seriesList]
  );

  const featuredSeries = seriesList[0];

  const filteredSeries = useMemo(() => {
    const normalize = (str: string) =>
      str
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

    const q = normalize(searchQuery.trim());

    const matching = seriesList.filter((s) => {
      const matchesCategory = selectedCategory === 'Tout' || s.cat === selectedCategory;
      if (!matchesCategory) return false;
      if (!q) return true;
      const haystack = normalize(`${s.t} ${s.syn} ${s.cat} ${s.location}`);
      return haystack.includes(q);
    });

    return [...matching].sort((a, b) => {
      if (sortBy === 'alpha') {
        return a.t.localeCompare(b.t, 'fr', { sensitivity: 'base' });
      }
      if (sortBy === 'rating') {
        const ratingDiff = (b.rating ?? 0) - (a.rating ?? 0);
        if (ratingDiff !== 0) return ratingDiff;
        return (b.addedAt ?? 0) - (a.addedAt ?? 0);
      }
      const dateDiff = (b.addedAt ?? 0) - (a.addedAt ?? 0);
      if (dateDiff !== 0) return dateDiff;
      return a.t.localeCompare(b.t, 'fr', { sensitivity: 'base' });
    });
  }, [searchQuery, selectedCategory, seriesList, sortBy]);

  const favoriteSeries = useMemo(
    () => seriesList.filter((s) => favorites.includes(s.id)),
    [favorites, seriesList]
  );

  const resumeItems = useMemo(() => {
    return Object.entries(progress)
      .map(([seriesId, epProg]) => ({
        series: seriesList.find((s) => s.id === seriesId),
        progress: epProg,
      }))
      .filter((item): item is { series: Series; progress: NonNullable<typeof item.progress> } =>
        Boolean(item.series)
      )
      .sort((a, b) => b.progress.updatedAt - a.progress.updatedAt);
  }, [progress, seriesList]);

  const handlePlayEpisode = (seriesId: string, episodeNum: number) => {
    const s = seriesList.find((x) => x.id === seriesId);
    if (!s) return;
    if (!isEpisodeUnlocked(s, episodeNum, effectiveUnlocks, isAdmin)) {
      setPaywallSeriesId(seriesId);
      return;
    }
    markEpisodeWatched(seriesId, episodeNum);
    setPlaying({ seriesId, episodeNum });
  };

  const handleSelectSection = (section: AppSection) => {
    setActiveSection(section);
    if (activeSeriesId) {
      navigateToSeries(null);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoHome = () => {
    setActiveSection('catalogue');
    navigateToSeries(null);
  };

  const playingSeries = playing
    ? seriesList.find((s) => s.id === playing.seriesId)
    : undefined;

  const paywallSeries =
    typeof paywallSeriesId === 'string'
      ? seriesList.find((s) => s.id === paywallSeriesId) || null
      : null;

  const formatExpiry = (ts: number | null) => {
    if (!ts) return 'Actif pendant 30 jours';
    return `Valable jusqu’au ${new Date(ts).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
    })}`;
  };

  const handleOpenAlert = (alert: PushAlertRecord) => {
    if (!alert.seriesId) return;
    navigateToSeries(alert.seriesId);
    if (alert.episodeNum) {
      handlePlayEpisode(alert.seriesId, alert.episodeNum);
    }
  };

  useEffect(() => {
    if (!pushSupported || !('serviceWorker' in navigator)) return;
    const onSwMessage = (event: MessageEvent) => {
      const data = event.data as
        | { type?: string; seriesId?: string; episodeNum?: number }
        | undefined;
      if (data?.type === 'RIDEAU_OPEN_URL' && data.seriesId) {
        navigateToSeries(data.seriesId);
        if (data.episodeNum) {
          handlePlayEpisode(data.seriesId, data.episodeNum);
        }
      }
    };
    navigator.serviceWorker.addEventListener('message', onSwMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onSwMessage);
  });

  const handleTestPush = () => {
    const sampleSeries = seriesList[0];
    void dispatchNotification(
      {
        kind: 'new_episode',
        title: sampleSeries
          ? `Nouvel épisode · ${sampleSeries.t}`
          : `Nouveauté · ${config.nom}`,
        body: sampleSeries
          ? `L’épisode 1 de « ${sampleSeries.t} » est prêt à regarder en format vertical.`
          : 'Les prochaines séries verticales arriveront bientôt sur Rideau.',
        seriesId: sampleSeries?.id,
        episodeNum: sampleSeries ? 1 : undefined,
      },
      { force: true }
    );
  };

  const handleStudioUpdateVideo = (seriesId: string, episodeNum: number, value: string) => {
    const prevVal = (videos[seriesId] || [])[episodeNum - 1] || '';
    updateEpisodeVideo(seriesId, episodeNum, value);
    if (!prevVal.trim() && value.trim()) {
      const targetSeries = seriesList.find((s) => s.id === seriesId);
      if (targetSeries) {
        void dispatchNotification({
          kind: 'new_episode',
          title: `Nouvel épisode · ${targetSeries.t}`,
          body: `L’épisode ${episodeNum} de « ${targetSeries.t} » vient d’être mis en ligne.`,
          seriesId: targetSeries.id,
          episodeNum,
        });
      }
    }
  };

  const handleStudioUploadVideo = async (
    seriesId: string,
    episodeNum: number,
    file: File,
    onProgress?: (percent: number) => void
  ) => {
    const prevVal = (videos[seriesId] || [])[episodeNum - 1] || '';
    const res = await uploadEpisodeVideo(seriesId, episodeNum, file, onProgress);
    if (res.ok && !prevVal.trim()) {
      const targetSeries = seriesList.find((s) => s.id === seriesId);
      if (targetSeries) {
        void dispatchNotification({
          kind: 'new_episode',
          title: `Nouvel épisode · ${targetSeries.t}`,
          body: `L’épisode ${episodeNum} de « ${targetSeries.t} » vient d’être mis en ligne.`,
          seriesId: targetSeries.id,
          episodeNum,
        });
      }
    }
    return res;
  };

  const handleStudioAddSeries = (newSeries: Series) => {
    addSeries(newSeries);
    void dispatchNotification({
      kind: 'new_series',
      title: `Nouvelle série sur ${config.nom}`,
      body: `« ${newSeries.t} » (${newSeries.cat}) est disponible avec ${newSeries.free} épisodes gratuits.`,
      seriesId: newSeries.id,
      episodeNum: 1,
    });
  };

  const handleStudioNotifyEpisode = (targetSeries: Series, episodeNum: number) => {
    void dispatchNotification(
      {
        kind: 'new_episode',
        title: `Nouvel épisode · ${targetSeries.t}`,
        body: `L’épisode ${episodeNum} de « ${targetSeries.t} » est maintenant disponible.`,
        seriesId: targetSeries.id,
        episodeNum,
      },
      { force: true }
    );
  };

  return (
    <div className="min-h-dvh bg-[var(--rideau-bg)] text-[var(--rideau-text)] pb-24 md:pb-12 transition-colors duration-200">
      <OfflineIndicator offlineCount={offlineList.length} />
      <PushToastBanner
        toast={pushToast}
        onOpenAlert={handleOpenAlert}
        onDismiss={dismissToast}
      />

      <TopBar
        brandName={config.nom}
        activeSection={activeSection}
        hasAllAccess={hasAllAccess}
        favoritesCount={favorites.length}
        onGoHome={handleGoHome}
        onSelectSection={handleSelectSection}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenCodeModal={() => setPaywallSeriesId(null)}
      />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {/* Series Detail Route (#heritage, etc.) */}
        {activeSeries ? (
          <SeriesDetailView
            series={activeSeries}
            config={config}
            unlocks={effectiveUnlocks}
            progress={progress[activeSeries.id]}
            isFavorite={favorites.includes(activeSeries.id)}
            isAdmin={isAdmin}
            userRating={userRatings[activeSeries.id]}
            seriesVideos={videos[activeSeries.id] || []}
            cachedEpisodes={cachedEpisodes}
            downloadingEpisodes={downloadingEpisodes}
            onCacheEpisode={(targetSeries, ep) => cacheEpisode(targetSeries, ep)}
            onCacheAllUnlocked={(targetSeries) => cacheAllUnlockedForSeries(targetSeries)}
            onRemoveCachedEpisode={removeCachedEpisode}
            onBack={handleGoHome}
            onPlayEpisode={handlePlayEpisode}
            onOpenPaywall={(id) => setPaywallSeriesId(id)}
            onToggleFavorite={toggleFavorite}
            onRateSeries={rateSeries}
          />
        ) : activeSection === 'liste' ? (
          /* Favorites / Watchlist Section */
          <section className="space-y-8 pt-2">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--rideau-border)] pb-5">
              <div>
                <h1 className="font-serif text-3xl font-bold text-[var(--rideau-text)]">Ma liste</h1>
                <p className="mt-1 text-sm text-[var(--rideau-muted)]">
                  Tes séries enregistrées pour regarder en format vertical à tout moment.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGoHome}
                className="min-h-[40px] text-sm font-medium text-[#ffb020] hover:underline underline-offset-4"
              >
                Parcourir le catalogue
              </button>
            </div>

            {favoriteSeries.length === 0 ? (
              <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-8 text-center">
                <Bookmark className="mx-auto h-8 w-8 text-[var(--rideau-muted)]" aria-hidden="true" />
                <h2 className="mt-3 font-serif text-xl font-bold text-[var(--rideau-text)]">
                  Aucune série enregistrée pour l’instant
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-[var(--rideau-muted)]">
                  Ouvre la fiche d’une série et touche « Ajouter à ma liste » pour la retrouver ici instantanément.
                </p>
                <button
                  type="button"
                  onClick={handleGoHome}
                  className="mt-5 min-h-[44px] rounded-full bg-[#ffb020] px-6 py-2.5 text-sm font-bold text-[#2a1a00] hover:bg-[#ffc048]"
                >
                  Découvrir les séries
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-6">
                {favoriteSeries.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => navigateToSeries(s.id)}
                    className="group touch-manipulation text-left focus-visible:outline-2 focus-visible:outline-[#ffb020] focus-visible:outline-offset-4 rounded-2xl"
                  >
                    <PosterArt
                      series={s}
                      showBadgeText={isSeriesUnlocked(s.id, unlocks) ? 'Débloquée' : undefined}
                    />
                    <p className="mt-2.5 text-xs font-medium text-[var(--rideau-muted)]">
                      {s.cat} · <span className="tabular-nums">{s.eps} épisodes</span>
                    </p>
                  </button>
                ))}
              </div>
            )}

            <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6">
              <OfflineLibraryCard
                offlineList={offlineList}
                totalCachedBytes={totalCachedBytes}
                storageEstimate={storageEstimate}
                onPlayEpisode={handlePlayEpisode}
                onRemoveEpisode={(seriesId, episodeNum) => {
                  void removeCachedEpisode(seriesId, episodeNum);
                }}
                onClearAll={() => {
                  void clearAllOfflineEpisodes();
                }}
              />
            </div>
          </section>
        ) : activeSection === 'pass' ? (
          /* Pass 30 jours & Code Section */
          <section className="space-y-8 pt-2">
            <div className="border-b border-[var(--rideau-border)] pb-5">
              <h1 className="font-serif text-3xl font-bold text-[var(--rideau-text)]">
                Pass Rideau & Codes d’accès
              </h1>
              <p className="mt-1 text-sm text-[var(--rideau-muted)]">
                Regarde les {featuredSeries?.free ?? 4} premiers épisodes gratuitement, puis débloque la suite par Mobile Money.
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-2xl font-bold text-[var(--rideau-text)]">
                    Pass Toutes Séries · 30 jours
                  </h2>
                  <Crown className="h-5 w-5 text-[#ffb020]" aria-hidden="true" />
                </div>
                <p className="font-mono text-2xl font-bold text-[#ffb020] tabular-nums">
                  {formatFCFA(config.prixTout)}
                </p>
                <p className="text-sm leading-relaxed text-[var(--rideau-muted)]">
                  Accès illimité à tous les épisodes de toutes les séries du catalogue pendant 30 jours, ou{' '}
                  <span className="text-[var(--rideau-text)] tabular-nums">{formatFCFA(config.prixSerie)}</span> pour une seule série.
                </p>

                {hasAllAccess ? (
                  <div className="flex items-center gap-2 rounded-xl bg-[var(--rideau-bg)] px-4 py-3 text-sm font-medium text-[#5be3a0]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Pass illimité actif · {formatExpiry(passExpiry)}</span>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setPaywallSeriesId(null)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#ffb020] px-5 py-2.5 text-sm font-bold text-[#2a1a00] hover:bg-[#ffc048]"
                    >
                      <Smartphone className="h-4 w-4" aria-hidden="true" />
                      <span>Payer par Mobile Money</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaywallSeriesId(null)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--rideau-surface-2)] px-5 py-2.5 text-sm font-semibold text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)]"
                    >
                      <KeyRound className="h-4 w-4 text-[#ffb020]" aria-hidden="true" />
                      <span>Entrer un code</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6 space-y-4">
                <h2 className="font-serif text-2xl font-bold text-[var(--rideau-text)]">
                  Tes séries débloquées
                </h2>
                <div className="divide-y divide-[var(--rideau-border)]">
                  {seriesList.length === 0 ? (
                    <p className="py-4 text-sm text-[var(--rideau-muted)]">
                      Aucune série publiée pour l’instant.
                    </p>
                  ) : (
                    seriesList.map((s) => {
                      const ok = isSeriesUnlocked(s.id, effectiveUnlocks);
                      const freeCount = countFreeEpisodes(s);
                      return (
                        <div key={s.id} className="flex items-center justify-between py-3">
                          <div>
                            <button
                              type="button"
                              onClick={() => navigateToSeries(s.id)}
                              className="text-sm font-semibold text-[var(--rideau-text)] hover:text-[#ffb020]"
                            >
                              {s.t}
                            </button>
                            <p className="text-xs text-[var(--rideau-muted)] tabular-nums">
                              {ok ? `${s.eps}/${s.eps} épisodes disponibles` : `${freeCount}/${s.eps} gratuits`}
                            </p>
                          </div>
                          {ok ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#5be3a0]">
                              <LockOpen className="h-3.5 w-3.5" aria-hidden="true" />
                              Débloquée
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPaywallSeriesId(s.id)}
                              className="min-h-[36px] rounded-full bg-[var(--rideau-surface-2)] px-4 py-1.5 text-xs font-semibold text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)]"
                            >
                              Débloquer
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Theme / OLED Mode Nuit & App Preferences */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6">
              <div>
                <h3 className="font-serif text-lg font-bold text-[var(--rideau-text)]">
                  Mode Nuit (OLED) & paramètres
                </h3>
                <p className="mt-1 text-sm text-[var(--rideau-muted)]">
                  Thème actuel :{' '}
                  <span className="font-medium text-[var(--rideau-text)]">
                    {theme === 'oled' ? 'Mode Nuit OLED (noir pur)' : 'Prune nocturne'}
                  </span>
                  . Active le noir pur pour économiser la batterie sur écran OLED.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setTheme(theme === 'oled' ? 'nocturne' : 'oled')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--rideau-surface-2)] px-4 py-2 text-xs font-semibold text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)]"
                >
                  <Moon className="h-4 w-4 text-[#ffb020]" aria-hidden="true" />
                  <span>{theme === 'oled' ? 'Revenir en Prune nocturne' : 'Activer le Mode Nuit OLED'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(true)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--rideau-border)] px-4 py-2 text-xs font-semibold text-[var(--rideau-muted)] hover:text-[var(--rideau-text)]"
                >
                  <Settings className="h-4 w-4" aria-hidden="true" />
                  <span>Paramètres</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6">
              <div>
                <h3 className="font-serif text-lg font-bold text-[var(--rideau-text)]">
                  Installer sur tous vos appareils
                </h3>
                <p className="mt-1 text-sm text-[var(--rideau-muted)]">
                  Compatible Android, iPhone, iPad, Windows, Mac et Linux pour regarder sans barre de navigateur et accéder plus vite à vos séries.
                </p>
              </div>
              <PWAInstallButton label="Installer sur cet appareil" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6">
              <div>
                <h3 className="font-serif text-lg font-bold text-[var(--rideau-text)]">
                  Programme d’affiliation créateurs ({config.defaultAffiliateRate || 20}%)
                </h3>
                <p className="mt-1 text-sm text-[var(--rideau-muted)]">
                  Partagez votre lien créateur et percevez un pourcentage sur chaque série ou Pass 30 jours débloqué via votre code.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setAffiliatePortal({ open: true, tab: 'join' })}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#ffb020] px-5 py-2 text-xs font-bold text-[#2a1a00] hover:bg-[#ffc048]"
                >
                  <Handshake className="h-4 w-4" aria-hidden="true" />
                  <span>Devenir créateur affilié</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAffiliatePortal({ open: true, tab: 'dashboard' })}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--rideau-border)] px-4 py-2 text-xs font-semibold text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-2)]"
                >
                  <span>Suivre mes gains</span>
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6">
              <PushPreferencesCard
                permission={pushPermission}
                preferences={pushPreferences}
                statusMessage={pushStatusMessage}
                history={pushHistory}
                onEnable={() => void enableNotifications()}
                onDisable={() => void disableNotifications()}
                onToggleCategory={togglePushCategory}
                onTestPush={handleTestPush}
                onOpenAlert={handleOpenAlert}
                onClearHistory={clearPushHistory}
              />
            </div>
          </section>
        ) : activeSection === 'admin' ? (
          adminAuth.isAuthenticated ? (
            <AdminPanel
              config={config}
              seriesList={seriesList}
              videos={videos}
              leads={leads}
              affiliates={affiliates}
              affiliateSales={affiliateSales}
              affiliateApplications={affiliateApplications}
              unlocks={unlocks}
              passExpiry={passExpiry}
              progress={progress}
              pushPermission={pushPermission}
              pushPreferences={pushPreferences}
              pushStatusMessage={pushStatusMessage}
              pushHistory={pushHistory}
              onBackToCatalog={handleGoHome}
              onLogoutAdmin={() => {
                setStudioState({ open: false });
                void adminAuth.logoutAdmin();
              }}
              onOpenSeries={(id) => navigateToSeries(id)}
              onPlayEpisode={handlePlayEpisode}
              onUpdateConfig={updateConfig}
              onAddSeries={handleStudioAddSeries}
              onUpdateSeries={updateSeries}
              onDeleteSeries={deleteSeries}
              onUpdateEpisodeTitle={updateEpisodeTitle}
              onUpdateEpisodeVideo={handleStudioUpdateVideo}
              onUpdateEpisodeRestriction={updateEpisodeRestriction}
              onUploadEpisodeVideo={handleStudioUploadVideo}
              onNotifyEpisode={handleStudioNotifyEpisode}
              onBroadcastNotification={(payload) => {
                void dispatchNotification(payload, { force: true });
              }}
              onEnablePush={() => void enableNotifications()}
              onDisablePush={() => void disableNotifications()}
              onTogglePushCategory={togglePushCategory}
              onTestPush={handleTestPush}
              onOpenAlert={handleOpenAlert}
              onClearPushHistory={clearPushHistory}
              onDeleteLead={deleteLead}
              onCreateAffiliate={createAffiliate}
              onUpdateAffiliate={updateAffiliate}
              onDeleteAffiliate={deleteAffiliate}
              onRecordAffiliateSale={recordAffiliateSale}
              onToggleAffiliateSaleStatus={toggleAffiliateSaleStatus}
              onDeleteAffiliateSale={deleteAffiliateSale}
              onPayoutAffiliate={payoutAffiliate}
              onApproveAffiliateApplication={approveAffiliateApplication}
              onDismissAffiliateApplication={dismissAffiliateApplication}
              onClearUnlocks={clearUnlocksOnly}
              onResetAll={resetAllData}
              onOpenStudio={(seriesId, episodeNum) =>
                setStudioState({ open: true, seriesId, episodeNum })
              }
            />
          ) : (
            <AdminAuthGate
              mode={adminAuth.mode}
              onClaim={adminAuth.claimAdmin}
              onLogin={adminAuth.loginAdmin}
              onBackToCatalog={handleGoHome}
            />
          )
        ) : (
          /* Professional Home Landing + Interactive Catalogue View */
          <div className="space-y-12">
            <LandingHero
              seriesList={seriesList}
              config={config}
              onExploreCatalog={() => {
                catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              onOpenSeries={(id) => navigateToSeries(id)}
              onPlayEpisode={handlePlayEpisode}
              onOpenAdmin={() => handleSelectSection('admin')}
            />

            {/* Continue Watching Shelf */}
            {resumeItems.length > 0 && (
              <section aria-label="Reprendre le visionnage" className="space-y-4">
                <h2 className="font-serif text-2xl font-bold text-[var(--rideau-text)]">
                  Reprendre le visionnage
                </h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {resumeItems.slice(0, 3).map(({ series, progress: epProg }) => (
                    <div
                      key={series.id}
                      className="flex items-center justify-between gap-4 rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-4"
                    >
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => navigateToSeries(series.id)}
                          className="truncate text-left font-serif text-lg font-bold text-[var(--rideau-text)] hover:text-[#ffb020]"
                        >
                          {series.t}
                        </button>
                        <p className="mt-0.5 text-xs text-[var(--rideau-muted)] tabular-nums">
                          Épisode {epProg.lastEpisode}/{series.eps} · {epProg.watched.length} vus
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handlePlayEpisode(series.id, epProg.lastEpisode)}
                        aria-label={`Reprendre ${series.t} à l’épisode ${epProg.lastEpisode}`}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#ffb020] text-[#2a1a00] transition-transform hover:bg-[#ffc048] active:scale-[0.96]"
                      >
                        <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Category Filter + Quick Search + Sort + Grid */}
            <section ref={catalogRef} id="catalogue" aria-label="Catalogue des séries" className="space-y-5 scroll-mt-6">
              <div className="space-y-4">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex items-baseline gap-3">
                    <h2 className="font-serif text-2xl font-bold text-[var(--rideau-text)]">
                      Toutes les séries
                    </h2>
                    <span className="text-xs font-medium text-[var(--rideau-muted)] tabular-nums">
                      {filteredSeries.length} {filteredSeries.length > 1 ? 'séries' : 'série'}
                    </span>
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    {/* Quick Search Input */}
                    <div className="relative w-full sm:w-64">
                      <label htmlFor="catalog-search" className="sr-only">
                        Rechercher une série par titre ou mot-clé du synopsis
                      </label>
                      <Search
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--rideau-muted)]"
                        aria-hidden="true"
                      />
                      <input
                        id="catalog-search"
                        type="text"
                        inputMode="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Titre ou mot-clé (ex: Cocody, dot)..."
                        className="min-h-[44px] w-full rounded-full border border-[var(--rideau-border)] bg-[var(--rideau-surface)] pl-10 pr-10 text-sm text-[var(--rideau-text)] placeholder:text-[var(--rideau-muted)]/70 transition-colors focus:border-[#ffb020] focus:outline-none"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label="Effacer la recherche"
                          className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[var(--rideau-muted)] transition-colors hover:bg-[var(--rideau-surface-2)] hover:text-[var(--rideau-text)]"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    {/* Sort Dropdown */}
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor="catalog-sort"
                        className="text-xs font-medium text-[var(--rideau-muted)] whitespace-nowrap shrink-0"
                      >
                        Trier par
                      </label>
                      <div className="relative flex-1 sm:flex-initial">
                        <ArrowUpDown
                          className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#ffb020]"
                          aria-hidden="true"
                        />
                        <select
                          id="catalog-sort"
                          value={sortBy}
                          onChange={(e) => setSortBy(e.target.value as CatalogSort)}
                          className="min-h-[44px] w-full appearance-none rounded-full border border-[var(--rideau-border)] bg-[var(--rideau-surface)] pl-9 pr-9 text-xs font-semibold text-[var(--rideau-text)] transition-colors hover:bg-[var(--rideau-surface-2)] focus:border-[#ffb020] focus:outline-none whitespace-nowrap"
                        >
                          <option value="recent">Plus récentes</option>
                          <option value="rating">Les mieux notées</option>
                          <option value="alpha">Alphabétique</option>
                        </select>
                        <ChevronDown
                          className="pointer-events-none absolute right-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--rideau-muted)]"
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Category Filter Tabs */}
                <div
                  className="no-scrollbar inline-flex max-w-full items-center gap-1.5 overflow-x-auto rounded-full bg-[var(--rideau-surface)] p-1"
                  role="group"
                  aria-label="Catégories"
                >
                  {categories.map((cat) => {
                    const active = cat === selectedCategory;
                    return (
                      <button
                        key={cat}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleSelectCategory(cat)}
                        className={`min-h-[38px] rounded-full px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[var(--rideau-text)] text-[var(--rideau-bg)]'
                            : 'text-[var(--rideau-muted)] hover:text-[var(--rideau-text)]'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              {isCatalogLoading ? (
                <PosterSkeletonGrid count={filteredSeries.length || 4} />
              ) : seriesList.length === 0 ? (
                <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-10 text-center space-y-4">
                  <h3 className="font-serif text-2xl font-bold text-[var(--rideau-text)]">
                    Aucune série publiée pour l’instant
                  </h3>
                  <p className="mx-auto max-w-md text-sm text-[var(--rideau-muted)]">
                    Le catalogue est vierge. Les séries et leurs épisodes seront ajoutés directement depuis le Panel d’administration.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleSelectSection('admin')}
                    className="min-h-[44px] rounded-full bg-[#ffb020] px-6 py-2.5 text-sm font-bold text-[#2a1a00] hover:bg-[#ffc048]"
                  >
                    Ouvrir le Panel Admin
                  </button>
                </div>
              ) : filteredSeries.length === 0 ? (
                <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-8 text-center">
                  <Search className="mx-auto h-7 w-7 text-[var(--rideau-muted)]" aria-hidden="true" />
                  <h3 className="mt-3 font-serif text-xl font-bold text-[var(--rideau-text)]">
                    Aucune série ne correspond à « {searchQuery.trim()} »
                  </h3>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--rideau-muted)]">
                    Essayez un autre mot-clé du synopsis ou réinitialisez les filtres de catégorie.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('Tout');
                    }}
                    className="mt-5 min-h-[44px] rounded-full bg-[#ffb020] px-6 py-2.5 text-sm font-bold text-[#2a1a00] hover:bg-[#ffc048]"
                  >
                    Réinitialiser les filtres
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-6">
                  {filteredSeries.map((s) => {
                    const unlocked = isSeriesUnlocked(s.id, effectiveUnlocks);
                    const freeCount = countFreeEpisodes(s);
                    const watchedCount = progress[s.id]?.watched.length || 0;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => navigateToSeries(s.id)}
                        className="group touch-manipulation text-left focus-visible:outline-2 focus-visible:outline-[#ffb020] focus-visible:outline-offset-4 rounded-2xl"
                      >
                        <PosterArt
                          series={s}
                          showBadgeText={
                            isAdmin
                              ? 'Accès Admin'
                              : unlocked
                              ? 'Débloquée'
                              : `${freeCount} gratuits`
                          }
                        />
                        <div className="mt-2.5 space-y-0.5 px-0.5">
                          <p className="text-xs font-medium text-[var(--rideau-muted)] tabular-nums">
                            <span>{s.cat}</span>
                            <span aria-hidden="true"> · </span>
                            <span>{s.eps} épisodes</span>
                            {typeof s.rating === 'number' && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span>★ {s.rating.toFixed(1).replace('.', ',')}</span>
                              </>
                            )}
                            {watchedCount > 0 && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span className="text-[#ffb020]">{watchedCount} vus</span>
                              </>
                            )}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            <LandingSections
              config={config}
              hasAllAccess={hasAllAccess}
              pushPermission={pushPermission}
              pushPreferences={pushPreferences}
              pushStatusMessage={pushStatusMessage}
              pushHistory={pushHistory}
              onEnablePush={() => void enableNotifications()}
              onDisablePush={() => void disableNotifications()}
              onTogglePushCategory={togglePushCategory}
              onTestPush={handleTestPush}
              onOpenAlert={handleOpenAlert}
              onClearPushHistory={clearPushHistory}
              onOpenPaywall={() => setPaywallSeriesId(null)}
              onOpenAffiliatePortal={(tab = 'join') =>
                setAffiliatePortal({ open: true, tab })
              }
            />
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="mx-auto mt-10 max-w-6xl border-t border-[var(--rideau-border)] px-4 pt-8 pb-6 sm:px-6">
        <div className="flex flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
          <div className="space-y-1">
            <p className="text-sm font-medium text-[var(--rideau-text)]">
              {config.nom} · Séries dramatiques à regarder en vertical
            </p>
            <p className="text-xs text-[var(--rideau-muted)]">
              Nouveaux épisodes chaque jour · Paiement Orange Money, MTN MoMo et Wave
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setAffiliatePortal({ open: true, tab: 'join' })}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--rideau-border)] px-4 py-2 text-xs font-medium text-[var(--rideau-text)] transition-colors hover:bg-[var(--rideau-surface-2)]"
            >
              <Handshake className="h-3.5 w-3.5 text-[#ffb020]" aria-hidden="true" />
              <span>Affiliation créateurs</span>
            </button>
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--rideau-border)] px-4 py-2 text-xs font-medium text-[var(--rideau-muted)] transition-colors hover:text-[var(--rideau-text)]"
            >
              <Settings className="h-3.5 w-3.5 text-[#ffb020]" aria-hidden="true" />
              <span>Paramètres & Mode Nuit</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectSection('admin')}
              className="min-h-[44px] rounded-full border border-[var(--rideau-border)] px-4 py-2 text-xs font-medium text-[var(--rideau-text)] transition-colors hover:bg-[var(--rideau-surface-2)]"
            >
              Panel Admin
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar */}
      <MobileTabBar
        activeSection={activeSection}
        hasAllAccess={hasAllAccess}
        onSelectSection={handleSelectSection}
        onGoHome={handleGoHome}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      {/* Ambient PWA Install Banner (appears after 12s dwell if installable) */}
      <PWAInstallBanner />

      {/* Fullscreen 9:16 Vertical Video Player */}
      {playing && playingSeries && (() => {
        const playingKey = buildOfflineEpisodeKey(playingSeries.id, playing.episodeNum);
        const cachedRecord = cachedEpisodes[playingKey];
        const isCachedOffline = Boolean(cachedRecord && cachedRecord.expiresAt > Date.now());
        return (
          <PlayerOverlay
            series={playingSeries}
            episodeNum={playing.episodeNum}
            videos={videos}
            unlocks={effectiveUnlocks}
            watchedEpisodes={progress[playingSeries.id]?.watched || []}
            isCachedOffline={isCachedOffline}
            downloadProgress={downloadingEpisodes[playingKey]}
            onCacheEpisode={() => cacheEpisode(playingSeries, playing.episodeNum)}
            onRemoveCachedEpisode={() =>
              removeCachedEpisode(playingSeries.id, playing.episodeNum)
            }
            onClose={() => setPlaying(null)}
            onSelectEpisode={(ep) => handlePlayEpisode(playingSeries.id, ep)}
            onRequestUnlock={(id) => {
              setPlaying(null);
              setPaywallSeriesId(id);
            }}
          />
        );
      })()}

      {/* Mobile Money Paywall & Code Redemption Modal */}
      {paywallSeriesId !== undefined && (
        <PaywallModal
          series={paywallSeries}
          config={config}
          activeReferral={activeReferral}
          onApplyReferralCode={applyReferralCode}
          onClose={() => setPaywallSeriesId(undefined)}
          onRedeemCode={redeemCode}
          onUnlockedSuccess={(targetId) => {
            setPaywallSeriesId(undefined);
            if (targetId) {
              const targetSeries = seriesList.find((s) => s.id === targetId);
              if (targetSeries) {
                const nextEp = Math.min(targetSeries.free + 1, targetSeries.eps);
                handlePlayEpisode(targetSeries.id, nextEp);
              }
            }
          }}
        />
      )}

      {/* Creator Affiliate Portal Modal */}
      {affiliatePortal.open && (
        <AffiliatePortalModal
          config={config}
          initialTab={affiliatePortal.tab}
          initialCode={activeReferral?.code || ''}
          onClose={() => setAffiliatePortal((prev) => ({ ...prev, open: false }))}
        />
      )}

      {/* Settings & OLED Night Mode Modal */}
      {isSettingsOpen && (
        <SettingsModal
          theme={theme}
          onChangeTheme={setTheme}
          pushPermission={pushPermission}
          pushPreferences={pushPreferences}
          pushStatusMessage={pushStatusMessage}
          pushHistory={pushHistory}
          offlineList={offlineList}
          totalCachedBytes={totalCachedBytes}
          storageEstimate={storageEstimate}
          onPlayOfflineEpisode={handlePlayEpisode}
          onRemoveOfflineEpisode={(seriesId, episodeNum) => {
            void removeCachedEpisode(seriesId, episodeNum);
          }}
          onClearOfflineEpisodes={() => {
            void clearAllOfflineEpisodes();
          }}
          onEnablePush={() => void enableNotifications()}
          onDisablePush={() => void disableNotifications()}
          onTogglePushCategory={togglePushCategory}
          onTestPush={handleTestPush}
          onOpenAlert={handleOpenAlert}
          onClearPushHistory={clearPushHistory}
          onOpenAdmin={() => handleSelectSection('admin')}
          onClose={() => setIsSettingsOpen(false)}
        />
      )}

      {/* Administration Studio Configurator Modal */}
      {studioState.open && activeSection === 'admin' && adminAuth.isAuthenticated && (
        <StudioModal
          config={config}
          seriesList={seriesList}
          videos={videos}
          initialSeriesId={studioState.seriesId}
          initialEpisodeNum={studioState.episodeNum}
          onClose={() => setStudioState({ open: false })}
          onUpdateConfig={updateConfig}
          onUpdateEpisodeVideo={handleStudioUpdateVideo}
          onUpdateEpisodeRestriction={updateEpisodeRestriction}
          onUploadEpisodeVideo={handleStudioUploadVideo}
          onNotifyEpisode={handleStudioNotifyEpisode}
          onAddSeries={handleStudioAddSeries}
          onTestPlay={(seriesId, episodeNum) => handlePlayEpisode(seriesId, episodeNum)}
          onClearUnlocks={clearUnlocksOnly}
          onResetAll={resetAllData}
        />
      )}
    </div>
  );
}
