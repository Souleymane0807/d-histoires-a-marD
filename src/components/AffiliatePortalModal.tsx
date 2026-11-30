import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Handshake,
  Percent,
  Search,
  Send,
  Wallet,
  X,
} from 'lucide-react';
import { formatFCFA } from '../data/catalog';
import { PublicAffiliateSummary, RideauConfig } from '../types';

interface AffiliatePortalModalProps {
  config: RideauConfig;
  initialTab?: 'join' | 'dashboard';
  initialCode?: string;
  onClose: () => void;
}

export const AffiliatePortalModal: React.FC<AffiliatePortalModalProps> = ({
  config,
  initialTab = 'join',
  initialCode = '',
  onClose,
}) => {
  const [tab, setTab] = useState<'join' | 'dashboard'>(initialTab);

  // Application form state
  const [appName, setAppName] = useState('');
  const [appContact, setAppContact] = useState('');
  const [appChannel, setAppChannel] = useState('');
  const [appSubmitting, setAppSubmitting] = useState(false);
  const [appFeedback, setAppFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Creator lookup state
  const [lookupCode, setLookupCode] = useState(initialCode);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [summary, setSummary] = useState<PublicAffiliateSummary | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const defaultRate = config.defaultAffiliateRate || 20;
  const exampleSeriesGain = Math.round((config.prixSerie * defaultRate) / 100);
  const examplePassGain = Math.round((config.prixTout * defaultRate) / 100);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const fetchCreatorStats = async (codeToCheck: string) => {
    const cleaned = codeToCheck.trim().toUpperCase();
    if (!cleaned) return;
    setLookupLoading(true);
    setLookupError(null);
    try {
      const res = await fetch(`/api/public/affiliate-check?code=${encodeURIComponent(cleaned)}`);
      const data = (await res.json()) as PublicAffiliateSummary;
      if (!res.ok || !data || !data.code) {
        setSummary(null);
        setLookupError('Aucun compte créateur trouvé pour ce code.');
        return;
      }
      setSummary(data);
    } catch {
      setLookupError('Impossible de vérifier ce code pour le moment.');
    } finally {
      setLookupLoading(false);
    }
  };

  useEffect(() => {
    if (initialTab === 'dashboard' && initialCode.trim()) {
      void fetchCreatorStats(initialCode);
    }
  }, [initialTab, initialCode]);

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (appSubmitting) return;
    setAppSubmitting(true);
    setAppFeedback(null);
    try {
      const res = await fetch('/api/public/affiliate-apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: appName,
          contact: appContact,
          channel: appChannel,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setAppFeedback({
          ok: false,
          text: data.error || 'Veuillez vérifier les informations saisies.',
        });
        return;
      }
      setAppName('');
      setAppContact('');
      setAppChannel('');
      setAppFeedback({
        ok: true,
        text:
          data.message ||
          'Votre demande a été envoyée. L’administration activera votre code créateur très vite.',
      });
    } catch {
      setAppFeedback({
        ok: false,
        text: 'Connexion au serveur impossible pour le moment.',
      });
    } finally {
      setAppSubmitting(false);
    }
  };

  const referralUrl =
    summary && typeof window !== 'undefined'
      ? `${window.location.origin}/?ref=${encodeURIComponent(summary.code)}`
      : '';

  const handleCopyLink = async () => {
    if (!referralUrl) return;
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--rideau-overlay)] p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Programme d’affiliation créateurs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--rideau-surface-2)] text-[#ffb020]">
              <Handshake className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-serif text-xl font-bold text-[var(--rideau-text)]">
                Affiliation Créateurs · {config.nom}
              </h3>
              <p className="text-xs text-[var(--rideau-muted)] tabular-nums">
                Taux d’intérêt de base : {defaultRate}% sur chaque déblocage parrainé
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--rideau-surface-2)] text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Interactive Mode Switcher */}
        <div
          className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-[var(--rideau-bg)] p-1"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'join'}
            onClick={() => setTab('join')}
            className={`min-h-[42px] rounded-lg px-3 text-xs font-semibold transition-colors ${
              tab === 'join'
                ? 'bg-[var(--rideau-surface-2)] text-[var(--rideau-text)]'
                : 'text-[var(--rideau-muted)] hover:text-[var(--rideau-text)]'
            }`}
          >
            Devenir créateur affilié
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'dashboard'}
            onClick={() => setTab('dashboard')}
            className={`min-h-[42px] rounded-lg px-3 text-xs font-semibold transition-colors ${
              tab === 'dashboard'
                ? 'bg-[var(--rideau-surface-2)] text-[var(--rideau-text)]'
                : 'text-[var(--rideau-muted)] hover:text-[var(--rideau-text)]'
            }`}
          >
            Suivre mes gains
          </button>
        </div>

        {tab === 'join' ? (
          <div className="mt-5 space-y-5">
            <div className="grid grid-cols-3 gap-2.5 rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] p-3.5 text-center">
              <div>
                <p className="font-mono text-lg font-bold text-[#ffb020] tabular-nums">
                  {defaultRate}%
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--rideau-muted)]">Taux d’intérêt</p>
              </div>
              <div className="border-x border-[var(--rideau-border)] px-1">
                <p className="font-mono text-sm font-bold text-[var(--rideau-text)] tabular-nums">
                  +{formatFCFA(exampleSeriesGain)}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--rideau-muted)]">Par série vendue</p>
              </div>
              <div>
                <p className="font-mono text-sm font-bold text-[#5be3a0] tabular-nums">
                  +{formatFCFA(examplePassGain)}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--rideau-muted)]">Par Pass 30j</p>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-[var(--rideau-muted)]">
              Partagez votre lien personnalisé ou votre code créateur avec votre audience. À chaque série ou Pass 30 jours débloqué, votre commission est calculée automatiquement et versée par Mobile Money.
            </p>

            <form onSubmit={handleSubmitApplication} className="space-y-3">
              <div>
                <label
                  htmlFor="aff-apply-name"
                  className="block text-xs font-medium text-[var(--rideau-muted)]"
                >
                  Nom ou pseudo créateur
                </label>
                <input
                  id="aff-apply-name"
                  type="text"
                  required
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  placeholder="Ex : Aya Drama TV"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2 text-sm text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="aff-apply-contact"
                  className="block text-xs font-medium text-[var(--rideau-muted)]"
                >
                  Numéro WhatsApp / Mobile Money ou e-mail
                </label>
                <input
                  id="aff-apply-contact"
                  type="text"
                  required
                  value={appContact}
                  onChange={(e) => setAppContact(e.target.value)}
                  placeholder="Ex : 2250700000000 ou createur@exemple.com"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2 text-sm text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="aff-apply-channel"
                  className="block text-xs font-medium text-[var(--rideau-muted)]"
                >
                  Réseau principal (TikTok, Instagram, YouTube, WhatsApp)
                </label>
                <input
                  id="aff-apply-channel"
                  type="text"
                  value={appChannel}
                  onChange={(e) => setAppChannel(e.target.value)}
                  placeholder="Ex : TikTok @ayadrama · 25k abonnés"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2 text-sm text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={appSubmitting}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#ffb020] px-5 py-2.5 text-sm font-bold text-[#2a1a00] hover:bg-[#ffc048] disabled:opacity-60"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>{appSubmitting ? 'Envoi en cours...' : 'Envoyer ma demande d’affiliation'}</span>
              </button>

              {appFeedback && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                    appFeedback.ok
                      ? 'border-[#5be3a0]/35 bg-[#5be3a0]/10 text-[#5be3a0]'
                      : 'border-[#ff4d6d]/35 bg-[#ff4d6d]/10 text-[#ff4d6d]'
                  }`}
                >
                  {appFeedback.ok && <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
                  <span>{appFeedback.text}</span>
                </div>
              )}
            </form>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void fetchCreatorStats(lookupCode);
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--rideau-muted)]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={lookupCode}
                  onChange={(e) => setLookupCode(e.target.value.toUpperCase())}
                  placeholder="Entrez votre code (ex : AYA-20)"
                  className="min-h-[44px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] pl-10 pr-3 font-mono text-sm uppercase text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={lookupLoading}
                className="min-h-[44px] rounded-full bg-[#ffb020] px-5 py-2 text-xs font-bold text-[#2a1a00] hover:bg-[#ffc048] disabled:opacity-60 whitespace-nowrap"
              >
                {lookupLoading ? 'Recherche...' : 'Consulter'}
              </button>
            </form>

            {lookupError && (
              <p className="rounded-xl border border-[#ff4d6d]/35 bg-[#ff4d6d]/10 px-4 py-3 text-xs font-medium text-[#ff4d6d]">
                {lookupError}
              </p>
            )}

            {summary ? (
              <div className="space-y-4 rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rideau-border)] pb-3">
                  <div>
                    <h4 className="font-serif text-lg font-bold text-[var(--rideau-text)]">
                      {summary.name}
                    </h4>
                    <p className="text-xs text-[var(--rideau-muted)] tabular-nums">
                      Code <span className="font-mono font-semibold text-[#ffb020]">{summary.code}</span>
                      {' · '}
                      <span className={summary.active ? 'text-[#5be3a0]' : 'text-[#ff4d6d]'}>
                        {summary.active ? 'Programme actif' : 'Programme en pause'}
                      </span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="inline-flex items-center gap-1 font-mono text-lg font-bold text-[#ffb020] tabular-nums">
                      <Percent className="h-4 w-4" aria-hidden="true" />
                      <span>{summary.commissionRate}%</span>
                    </p>
                    <p className="text-[11px] text-[var(--rideau-muted)]">Votre taux d’intérêt</p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-lg border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-3">
                    <p className="font-mono text-base font-bold text-[var(--rideau-text)] tabular-nums">
                      {summary.salesCount ?? 0}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--rideau-muted)]">Ventes</p>
                  </div>
                  <div className="rounded-lg border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-3">
                    <p className="font-mono text-sm font-bold text-[#ffb020] tabular-nums">
                      {formatFCFA(summary.pendingEarnings ?? 0)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--rideau-muted)]">À percevoir</p>
                  </div>
                  <div className="rounded-lg border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-3">
                    <p className="font-mono text-sm font-bold text-[#5be3a0] tabular-nums">
                      {formatFCFA(summary.paidEarnings ?? 0)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--rideau-muted)]">Déjà versé</p>
                  </div>
                </div>

                {referralUrl && (
                  <div className="space-y-2 pt-1">
                    <p className="text-xs font-medium text-[var(--rideau-muted)]">
                      Votre lien de parrainage personnel
                    </p>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={referralUrl}
                        aria-label="Lien d’affiliation personnel"
                        className="min-h-[40px] min-w-0 flex-1 rounded-lg border border-[var(--rideau-border)] bg-[var(--rideau-surface)] px-3 font-mono text-xs text-[var(--rideau-text)]"
                      />
                      <button
                        type="button"
                        onClick={() => void handleCopyLink()}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--rideau-surface-2)] px-4 py-2 text-xs font-semibold text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)] whitespace-nowrap"
                      >
                        {copiedLink ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#5be3a0]" />
                            <span className="text-[#5be3a0]">Copié</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5 text-[#ffb020]" />
                            <span>Copier</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              !lookupError && (
                <div className="rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] p-6 text-center space-y-2">
                  <Wallet className="mx-auto h-6 w-6 text-[#ffb020]" aria-hidden="true" />
                  <p className="text-xs text-[var(--rideau-muted)]">
                    Saisissez votre code créateur pour afficher votre lien d’affiliation, votre taux et vos gains en FCFA.
                  </p>
                </div>
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
};
