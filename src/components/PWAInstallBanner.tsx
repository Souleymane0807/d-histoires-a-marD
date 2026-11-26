import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Laptop,
  Share,
  Smartphone,
  Tablet,
  X,
} from 'lucide-react';
import { InstallPlatform, usePWAInstall } from '../hooks/usePWAInstall';

type GuideTab = 'android' | 'ios' | 'desktop';

const getDefaultTab = (platform: InstallPlatform): GuideTab => {
  if (platform === 'ios') return 'ios';
  if (platform === 'android') return 'android';
  return 'desktop';
};

const getDeviceBannerCopy = (platform: InstallPlatform): string => {
  if (platform === 'ios') return 'Installe Rideau sur ton iPhone ou iPad.';
  if (platform === 'android') return 'Installe Rideau sur ton Android.';
  if (platform === 'windows' || platform === 'macos' || platform === 'linux') {
    return 'Installe Rideau sur ton ordinateur.';
  }
  return 'Installe Rideau sur ton appareil.';
};

export const PWAInstallButton: React.FC<{
  className?: string;
  label?: string;
  variant?: 'default' | 'hero' | 'outline';
}> = ({ className = '', label = 'Installer l’application', variant = 'default' }) => {
  const { isInstallable, isInstalled, platform, browser, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [activeTab, setActiveTab] = useState<GuideTab>(() => getDefaultTab(platform));
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setActiveTab(getDefaultTab(platform));
  }, [platform]);

  useEffect(() => {
    if (!showGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGuide]);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setActiveTab(getDefaultTab(platform));
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Ignore clipboard permission denial
    }
  };

  const variantClasses =
    variant === 'hero'
      ? 'inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[var(--rideau-tpl-frame)] px-4 py-2.5 text-sm font-semibold text-[var(--rideau-tpl-light-text)] transition-opacity hover:opacity-85 whitespace-nowrap shrink-0'
      : variant === 'outline'
      ? 'inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--rideau-border)] px-4 py-2 text-xs font-semibold text-[var(--rideau-text)] transition-colors hover:bg-[var(--rideau-surface-2)] whitespace-nowrap shrink-0'
      : 'inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--rideau-surface-2)] px-5 py-2.5 text-sm font-semibold text-[var(--rideau-text)] transition-colors hover:bg-[var(--rideau-surface-3)] whitespace-nowrap shrink-0';

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '/';

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={`${variantClasses} ${className}`}
      >
        <Download
          className={`h-4 w-4 ${variant === 'hero' ? '' : 'text-[#ffb020]'}`}
          style={variant === 'hero' ? { color: 'var(--rideau-tpl-accent-text)' } : undefined}
          aria-hidden="true"
        />
        <span>{label}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--rideau-overlay)] p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Installer Rideau sur tous les appareils"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src="/assets/aistudio/file_00000000ea488211895050f9dbf59b5f_c4bc2fc7.png"
                  alt=""
                  className="h-11 w-11 shrink-0 rounded-xl object-cover shadow-sm"
                />
                <div>
                  <h3 className="font-serif text-xl font-bold text-[var(--rideau-text)]">
                    Installer Rideau
                  </h3>
                  <p className="text-xs text-[var(--rideau-muted)]">
                    Android · iPhone & iPad · Windows, Mac & Linux
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Fermer"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--rideau-surface-2)] text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isInstallable && (
              <button
                type="button"
                onClick={async () => {
                  const ok = await install();
                  if (ok) setShowGuide(false);
                }}
                className="mt-5 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#ffb020] px-5 py-2.5 text-sm font-bold text-[#2a1a00] transition-colors hover:bg-[#ffc048]"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Installer maintenant sur cet appareil</span>
              </button>
            )}

            {isInIframe && (
              <div className="mt-4 rounded-xl border border-[#ffb020]/30 bg-[var(--rideau-bg)] p-3.5 text-xs leading-relaxed text-[var(--rideau-muted)]">
                <p className="font-semibold text-[var(--rideau-text)]">
                  Aperçu intégré détecté
                </p>
                <p className="mt-1">
                  Pour déclencher l’installation native sur votre appareil, ouvrez d’abord Rideau dans un onglet indépendant du navigateur.
                </p>
                <a
                  href={currentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2.5 inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#ffb020] px-4 py-1.5 text-xs font-bold text-[#2a1a00] hover:bg-[#ffc048]"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ouvrir dans le navigateur</span>
                </a>
              </div>
            )}

            {/* Platform Switcher Tabs */}
            <div
              className="mt-5 grid grid-cols-3 gap-1 rounded-xl bg-[var(--rideau-bg)] p-1"
              role="tablist"
              aria-label="Choisir votre appareil"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'android'}
                onClick={() => setActiveTab('android')}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'android'
                    ? 'bg-[var(--rideau-surface-2)] text-[var(--rideau-text)]'
                    : 'text-[var(--rideau-muted)] hover:text-[var(--rideau-text)]'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5 text-[#ffb020]" aria-hidden="true" />
                <span>Android</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'ios'}
                onClick={() => setActiveTab('ios')}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'ios'
                    ? 'bg-[var(--rideau-surface-2)] text-[var(--rideau-text)]'
                    : 'text-[var(--rideau-muted)] hover:text-[var(--rideau-text)]'
                }`}
              >
                <Tablet className="h-3.5 w-3.5 text-[#ffb020]" aria-hidden="true" />
                <span>iPhone / iPad</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'desktop'}
                onClick={() => setActiveTab('desktop')}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'desktop'
                    ? 'bg-[var(--rideau-surface-2)] text-[var(--rideau-text)]'
                    : 'text-[var(--rideau-muted)] hover:text-[var(--rideau-text)]'
                }`}
              >
                <Laptop className="h-3.5 w-3.5 text-[#ffb020]" aria-hidden="true" />
                <span>Ordinateur</span>
              </button>
            </div>

            {/* Platform Instructions */}
            <div className="mt-4 space-y-3 rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] p-4 text-sm leading-relaxed text-[var(--rideau-muted)]">
              {activeTab === 'android' && (
                <ol className="list-decimal space-y-2 pl-4">
                  <li>
                    Ouvrez Rideau dans <strong className="text-[var(--rideau-text)]">Chrome</strong>,{' '}
                    <strong className="text-[var(--rideau-text)]">Edge</strong>,{' '}
                    <strong className="text-[var(--rideau-text)]">Samsung Internet</strong> ou{' '}
                    <strong className="text-[var(--rideau-text)]">Firefox</strong>.
                  </li>
                  <li>
                    Touchez le menu <strong className="text-[var(--rideau-text)]">⋮</strong> (ou le bouton d’installation s’il s’affiche).
                  </li>
                  <li>
                    Sélectionnez <strong className="text-[var(--rideau-text)]">« Installer l’application »</strong> ou{' '}
                    <strong className="text-[var(--rideau-text)]">« Ajouter à l’écran d’accueil »</strong>.
                  </li>
                </ol>
              )}

              {activeTab === 'ios' && (
                <ol className="list-decimal space-y-2 pl-4">
                  <li>
                    {browser !== 'safari' ? (
                      <>
                        Ouvrez ce lien dans <strong className="text-[var(--rideau-text)]">Safari</strong> (ou Chrome/Edge sur iOS 16.4+).
                      </>
                    ) : (
                      <>
                        Dans <strong className="text-[var(--rideau-text)]">Safari</strong>, touchez le bouton{' '}
                        <strong className="inline-flex items-center gap-1 text-[var(--rideau-text)]">
                          <Share className="h-3.5 w-3.5" aria-hidden="true" /> Partager
                        </strong>{' '}
                        en bas ou en haut de l’écran.
                      </>
                    )}
                  </li>
                  {browser !== 'safari' && (
                    <li>
                      Touchez{' '}
                      <strong className="inline-flex items-center gap-1 text-[var(--rideau-text)]">
                        <Share className="h-3.5 w-3.5" aria-hidden="true" /> Partager
                      </strong>{' '}
                      dans la barre du navigateur.
                    </li>
                  )}
                  <li>
                    Faites défiler et touchez <strong className="text-[var(--rideau-text)]">« Sur l’écran d’accueil »</strong>, puis validez{' '}
                    <strong className="text-[var(--rideau-text)]">« Ajouter »</strong>.
                  </li>
                </ol>
              )}

              {activeTab === 'desktop' && (
                <ol className="list-decimal space-y-2 pl-4">
                  <li>
                    <strong className="text-[var(--rideau-text)]">Windows, Mac & Linux (Chrome / Edge / Brave) :</strong>{' '}
                    cliquez sur l’icône d’installation à droite de la barre d’adresse ou ouvrez le menu{' '}
                    <strong className="text-[var(--rideau-text)]">⋮ → Enregistrer et partager → Installer Rideau</strong>.
                  </li>
                  <li>
                    <strong className="text-[var(--rideau-text)]">Mac (Safari) :</strong> cliquez sur{' '}
                    <strong className="text-[var(--rideau-text)]">Fichier → Ajouter au Dock</strong> (ou l’icône Partager).
                  </li>
                  <li>
                    <strong className="text-[var(--rideau-text)]">Chromebook :</strong> cliquez sur l’icône{' '}
                    <strong className="text-[var(--rideau-text)]">Installer</strong> dans la barre d’adresse pour l’épingler au lanceur.
                  </li>
                </ol>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full border border-[var(--rideau-border)] bg-[var(--rideau-surface-2)] px-4 py-2 text-xs font-semibold text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)]"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#5be3a0]" aria-hidden="true" />
                    <span className="text-[#5be3a0]">Lien copié</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-[#ffb020]" aria-hidden="true" />
                    <span>Copier le lien pour un autre appareil</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[44px] rounded-full bg-[#ffb020] px-5 py-2 text-xs font-bold text-[#2a1a00] hover:bg-[#ffc048]"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const PWAInstallBanner: React.FC = () => {
  const { isInstallable, isInstalled, platform, isInIframe, install } = usePWAInstall();
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [guideText, setGuideText] = useState<string | null>(null);

  useEffect(() => {
    if (isInstalled || dismissed) return;
    const timer = window.setTimeout(() => {
      setVisible(true);
    }, 12000);
    return () => window.clearTimeout(timer);
  }, [isInstalled, dismissed]);

  if (isInstalled || dismissed || !visible) return null;

  const handleInstall = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        setDismissed(true);
      }
      return;
    }

    if (isInIframe) {
      setGuideText('Ouvrez Rideau dans votre navigateur puis touchez « Installer ».');
      return;
    }

    if (platform === 'ios') {
      setGuideText('Touchez Partager puis « Sur l’écran d’accueil ».');
    } else if (platform === 'macos') {
      setGuideText('Dans Safari : Fichier → Ajouter au Dock (ou icône Installer dans Chrome).');
    } else if (platform === 'windows' || platform === 'linux') {
      setGuideText('Cliquez sur l’icône Installer dans la barre d’adresse de Chrome ou Edge.');
    } else {
      setGuideText('Ouvrez le menu ⋮ du navigateur, puis « Installer l’application ».');
    }
  };

  return (
    <div className="fixed bottom-18 left-3 right-3 z-20 mx-auto max-w-lg rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface-alt)] p-3 shadow-2xl backdrop-blur-md md:bottom-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <img
            src="/assets/aistudio/file_00000000ea488211895050f9dbf59b5f_c4bc2fc7.png"
            alt=""
            className="h-10 w-10 shrink-0 rounded-xl object-cover shadow-sm"
          />
          <p className="text-sm font-medium text-[var(--rideau-text)] leading-snug">
            {guideText || getDeviceBannerCopy(platform)}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {!guideText && (
            <button
              type="button"
              onClick={() => void handleInstall()}
              className="min-h-[40px] rounded-full bg-[#ffb020] px-4 py-1.5 text-xs font-bold text-[#2a1a00] hover:bg-[#ffc048] whitespace-nowrap"
            >
              Installer
            </button>
          )}
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Fermer la bannière d’installation"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--rideau-surface-2)] text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
