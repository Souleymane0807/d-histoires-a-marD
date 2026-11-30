import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, Crown, Handshake, KeyRound, Smartphone } from 'lucide-react';
import { formatFCFA } from '../data/catalog';
import { PushAlertRecord, PushPreferences } from '../hooks/usePushNotifications';
import { RideauConfig } from '../types';
import { PushPreferencesCard } from './PushNotificationsPanel';

interface LandingSectionsProps {
  config: RideauConfig;
  hasAllAccess: boolean;
  pushPermission: NotificationPermission | 'unsupported';
  pushPreferences: PushPreferences;
  pushStatusMessage: string | null;
  pushHistory: PushAlertRecord[];
  onEnablePush: () => void;
  onDisablePush: () => void;
  onTogglePushCategory: (key: 'newSeries' | 'newEpisodes') => void;
  onTestPush: () => void;
  onOpenAlert: (alert: PushAlertRecord) => void;
  onClearPushHistory: () => void;
  onOpenPaywall: () => void;
  onOpenAffiliatePortal?: (tab?: 'join' | 'dashboard') => void;
}

const MECHANISMS = [
  {
    num: '01',
    title: 'Format vertical 9:16 conçu pour le mobile',
    desc: 'Chaque scène est cadrée en plein écran vertical pour une prise en main à une main, sans avoir à tourner le téléphone.',
    span: 'md:col-span-2',
  },
  {
    num: '02',
    title: 'Premiers épisodes sans compte ni carte',
    desc: 'Lancez l’épisode 1 en un clic. Aucun formulaire d’inscription obligatoire pour découvrir nos histoires.',
    span: 'md:col-span-1',
  },
  {
    num: '03',
    title: 'Paiement Mobile Money & code WhatsApp',
    desc: 'Réglez par Orange Money, MTN MoMo ou Wave et recevez immédiatement votre code de déblocage personnel.',
    span: 'md:col-span-1',
  },
  {
    num: '04',
    title: 'Installation sur tous vos appareils',
    desc: 'Installez Rideau sur Android, iPhone, iPad, Windows, Mac ou Linux comme une application native pour reprendre vos épisodes à tout moment.',
    span: 'md:col-span-2',
  },
];

const TESTIMONIALS = [
  {
    quote:
      'J’ai regardé les 4 premiers épisodes dans le wôrô-wôrô, puis j’ai débloqué toute la saison par Wave en moins de deux minutes.',
    author: 'Mariam Koné',
    role: 'Spectatrice, Cocody · Abidjan',
  },
  {
    quote:
      'Le lecteur vertical et la validation par code WhatsApp suppriment toute barrière technique pour nos spectateurs qui n’ont pas de carte bancaire.',
    author: 'Jean-Luc Kouadio',
    role: 'Réalisateur indépendant, Marcory',
  },
];

const FAQS = [
  {
    q: 'Comment fonctionne le déblocage après paiement Mobile Money ?',
    a: 'Choisissez Orange Money, MTN MoMo ou Wave dans la fenêtre de déblocage. Un message pré-rempli s’ouvre sur WhatsApp pour confirmer votre règlement et recevoir votre code personnel (ex. XXXX-XXXX).',
  },
  {
    q: 'Quelle est la différence entre une série à l’unité et le Pass 30 jours ?',
    a: 'Le tarif à la série débloque définitivement les 8 épisodes de la série choisie sur votre appareil. Le Pass 30 jours ouvre l’ensemble du catalogue actuel et toutes les nouveautés pendant un mois complet.',
  },
  {
    q: 'Comment sont gérées les séries, vidéos et tarifs sur la plateforme ?',
    a: 'La gestion du catalogue, le Studio vidéo, les tarifs Mobile Money et les codes d’accès sont centralisés dans le Panel Admin réservé à l’administration.',
  },
];

export const LandingSections: React.FC<LandingSectionsProps> = ({
  config,
  hasAllAccess,
  pushPermission,
  pushPreferences,
  pushStatusMessage,
  pushHistory,
  onEnablePush,
  onDisablePush,
  onTogglePushCategory,
  onTestPush,
  onOpenAlert,
  onClearPushHistory,
  onOpenPaywall,
  onOpenAffiliatePortal,
}) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [contactInput, setContactInput] = useState('');
  const [isSubmittingAlert, setIsSubmittingAlert] = useState(false);
  const [alertFeedback, setAlertFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const handleAlertSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingAlert) return;
    const val = contactInput.trim();
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
    const digits = val.replace(/[^0-9]/g, '');
    const isPhone = digits.length >= 8 && digits.length <= 15;

    if (!isEmail && !isPhone) {
      setAlertFeedback({
        ok: false,
        msg: 'Saisissez une adresse e-mail valide ou un numéro WhatsApp d’au moins 8 chiffres.',
      });
      return;
    }

    setIsSubmittingAlert(true);
    try {
      const res = await fetch('/api/public/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contact: val }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setAlertFeedback({
          ok: false,
          msg: data.error || 'Impossible d’enregistrer votre contact pour le moment.',
        });
        return;
      }

      setContactInput('');
      setAlertFeedback({
        ok: true,
        msg: 'Inscription confirmée. Vous recevrez une alerte dès la sortie du prochain épisode.',
      });
    } catch {
      setAlertFeedback({
        ok: false,
        msg: 'Serveur inaccessible pour le moment. Veuillez réessayer.',
      });
    } finally {
      setIsSubmittingAlert(false);
    }
  };

  return (
    <div className="space-y-16 pt-6">
      {/* 1. Mechanism / Capabilities Bento Grid */}
      <section aria-label="Comment fonctionne Rideau" className="space-y-6">
        <div className="max-w-2xl space-y-2">
          <h2 className="font-serif text-3xl font-bold text-[var(--rideau-text)] text-balance">
            Une expérience pensée pour la tension dramatique et la simplicité d’accès
          </h2>
          <p className="text-sm leading-relaxed text-[var(--rideau-muted)]">
            Du premier épisode gratuit au déblocage par Mobile Money, chaque étape est conçue pour la mobilité.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {MECHANISMS.map((item) => (
            <div
              key={item.num}
              className={`rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6 space-y-2.5 ${item.span}`}
            >
              <p className="font-mono text-xs font-semibold text-[#ffb020] tabular-nums">
                {item.num}.
              </p>
              <h3 className="font-serif text-xl font-bold text-[var(--rideau-text)]">
                {item.title}
              </h3>
              <p className="text-sm leading-relaxed text-[var(--rideau-muted)]">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Transparent Pricing + Proof / Testimonials */}
      <section aria-label="Tarifs et avis des spectateurs" className="space-y-6">
        <div className="max-w-2xl space-y-2">
          <h2 className="font-serif text-3xl font-bold text-[var(--rideau-text)] text-balance">
            Des tarifs clairs en FCFA, sans prélèvement caché
          </h2>
          <p className="text-sm leading-relaxed text-[var(--rideau-muted)]">
            Payez uniquement ce que vous regardez via Orange Money, MTN MoMo ou Wave.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Pricing Cards */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col justify-between rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6">
              <div className="space-y-3">
                <p className="text-xs font-semibold text-[var(--rideau-muted)]">À la carte</p>
                <h3 className="font-serif text-2xl font-bold text-[var(--rideau-text)]">
                  Une série complète
                </h3>
                <p className="font-mono text-3xl font-bold text-[var(--rideau-text)] tabular-nums">
                  {formatFCFA(config.prixSerie)}
                </p>
                <p className="text-sm leading-relaxed text-[var(--rideau-muted)]">
                  Débloque les 8 épisodes de votre série préférée sans limite de durée.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenPaywall}
                className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[var(--rideau-surface-2)] px-4 py-2.5 text-sm font-semibold text-[var(--rideau-text)] transition-colors hover:bg-[var(--rideau-surface-3)]"
              >
                <KeyRound className="h-4 w-4 text-[#ffb020]" aria-hidden="true" />
                <span>Débloquer une série</span>
              </button>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-[#ffb020]/40 bg-[var(--rideau-surface-alt)] p-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#ffb020]">Recommandé</p>
                  <Crown className="h-4 w-4 text-[#ffb020]" aria-hidden="true" />
                </div>
                <h3 className="font-serif text-2xl font-bold text-[var(--rideau-text)]">
                  Pass 30 jours
                </h3>
                <p className="font-mono text-3xl font-bold text-[#ffb020] tabular-nums">
                  {formatFCFA(config.prixTout)}
                </p>
                <p className="text-sm leading-relaxed text-[var(--rideau-text)]/85">
                  Accès illimité à toutes les séries du catalogue et aux nouveaux épisodes pendant 30 jours.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenPaywall}
                className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#ffb020] px-4 py-2.5 text-sm font-bold text-[#2a1a00] transition-colors hover:bg-[#ffc048]"
              >
                <Smartphone className="h-4 w-4" aria-hidden="true" />
                <span>{hasAllAccess ? 'Pass actif' : 'Prendre le Pass 30j'}</span>
              </button>
            </div>
          </div>

          {/* Adjacent Testimonials */}
          <div className="grid gap-4">
            {TESTIMONIALS.map((t) => (
              <blockquote
                key={t.author}
                className="flex flex-col justify-between rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6"
              >
                <p className="text-sm leading-relaxed text-[var(--rideau-text)]/90">
                  « {t.quote} »
                </p>
                <footer className="mt-4 text-xs">
                  <span className="font-semibold text-[var(--rideau-text)]">{t.author}</span>
                  <span aria-hidden="true" className="text-[var(--rideau-muted)]"> · </span>
                  <span className="text-[var(--rideau-muted)]">{t.role}</span>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>

        {/* Creator Affiliate Program Banner */}
        {onOpenAffiliatePortal && (
          <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6 sm:p-7">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#ffb020]">
                  <Handshake className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Programme d’affiliation créateurs</span>
                </div>
                <h3 className="font-serif text-2xl font-bold text-[var(--rideau-text)] text-balance">
                  Partagez nos séries et percevez{' '}
                  <span className="font-mono text-[#ffb020] tabular-nums">
                    {config.defaultAffiliateRate || 20}%
                  </span>{' '}
                  d’intérêt sur chaque déblocage
                </h3>
                <p className="text-sm leading-relaxed text-[var(--rideau-muted)]">
                  Obtenez un lien personnel, suivez vos conversions et encaissez vos commissions par Mobile Money dès qu’un spectateur utilise votre code parrain.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenAffiliatePortal('join')}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#ffb020] px-5 py-2.5 text-sm font-bold text-[#2a1a00] transition-colors hover:bg-[#ffc048]"
                >
                  <span>Devenir créateur affilié</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAffiliatePortal('dashboard')}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-5 py-2.5 text-sm font-semibold text-[var(--rideau-text)] transition-colors hover:bg-[var(--rideau-surface-2)]"
                >
                  <span>Suivre mes gains</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 3. FAQ + Interactive Episode Alert Capture */}
      <section aria-label="Questions fréquentes et alertes" className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
        {/* FAQ Accordion */}
        <div className="space-y-4">
          <h2 className="font-serif text-2xl font-bold text-[var(--rideau-text)]">
            Questions fréquentes
          </h2>
          <div className="divide-y divide-[var(--rideau-border)] rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)]">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="px-5">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex min-h-[56px] w-full items-center justify-between gap-4 py-4 text-left text-sm font-semibold text-[var(--rideau-text)] hover:text-[#ffb020]"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[var(--rideau-muted)] transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#ffb020]' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <p className="pb-4 text-sm leading-relaxed text-[var(--rideau-muted)]">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Lead Capture Form + Creator CTA */}
        <div className="flex flex-col justify-between gap-6 rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6">
          <div className="space-y-3">
            <h2 className="font-serif text-2xl font-bold text-[var(--rideau-text)]">
              Ne ratez aucun nouvel épisode
            </h2>
            <p className="text-sm leading-relaxed text-[var(--rideau-muted)]">
              Laissez votre numéro WhatsApp ou votre e-mail pour recevoir l’annonce des prochaines saisons publiées sur Rideau.
            </p>

            <form onSubmit={handleAlertSubmit} className="space-y-3 pt-2" noValidate>
              <div>
                <label htmlFor="rideau-alert-contact" className="sr-only">
                  Numéro WhatsApp ou adresse e-mail
                </label>
                <input
                  id="rideau-alert-contact"
                  type="text"
                  value={contactInput}
                  onChange={(e) => setContactInput(e.target.value)}
                  placeholder="Ex : 07 00 00 00 00 ou nom@exemple.com"
                  className="min-h-[44px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-4 py-2.5 text-sm text-[var(--rideau-text)] placeholder:text-[var(--rideau-muted)]/60 focus:border-[#ffb020] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={isSubmittingAlert}
                className="min-h-[44px] w-full rounded-full bg-[#ffb020] px-5 py-2.5 text-sm font-bold text-[#2a1a00] transition-colors hover:bg-[#ffc048] disabled:opacity-60"
              >
                {isSubmittingAlert ? 'Enregistrement...' : 'Recevoir les alertes d’épisodes'}
              </button>

              {alertFeedback && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`flex items-start gap-2 text-xs font-medium ${
                    alertFeedback.ok ? 'text-[#5be3a0]' : 'text-[#ff4d6d]'
                  }`}
                >
                  {alertFeedback.ok && <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                  <span>{alertFeedback.msg}</span>
                </div>
              )}
            </form>

            <div className="border-t border-[var(--rideau-border)] pt-5">
              <PushPreferencesCard
                compact
                permission={pushPermission}
                preferences={pushPreferences}
                statusMessage={pushStatusMessage}
                history={pushHistory}
                onEnable={onEnablePush}
                onDisable={onDisablePush}
                onToggleCategory={onTogglePushCategory}
                onTestPush={onTestPush}
                onOpenAlert={onOpenAlert}
                onClearHistory={onClearPushHistory}
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
