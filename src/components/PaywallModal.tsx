import React, { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Handshake,
  KeyRound,
  LockOpen,
  Smartphone,
  X,
} from 'lucide-react';
import { formatFCFA } from '../data/catalog';
import { StoredReferral } from '../hooks/useRideauStore';
import { PaymentMethod, RideauConfig, Series } from '../types';

interface PaywallModalProps {
  series: Series | null; // null means global 30-day pass or code redemption
  config: RideauConfig;
  activeReferral: StoredReferral | null;
  onApplyReferralCode: (
    code: string
  ) => Promise<{ ok: boolean; referral?: StoredReferral; message: string }>;
  onClose: () => void;
  onRedeemCode: (
    code: string,
    refCodeOverride?: string
  ) => Promise<{ ok: boolean; target?: string; message: string }>;
  onUnlockedSuccess: (targetSeriesId?: string) => void;
}

const PAYMENT_METHODS: PaymentMethod[] = ['Orange Money', 'MTN MoMo', 'Wave'];

export const PaywallModal: React.FC<PaywallModalProps> = ({
  series,
  config,
  activeReferral,
  onApplyReferralCode,
  onClose,
  onRedeemCode,
  onUnlockedSuccess,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<'series' | 'all'>(series ? 'series' : 'all');
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [refInput, setRefInput] = useState(activeReferral?.code || '');
  const [refStatus, setRefStatus] = useState<{ ok: boolean; text: string } | null>(
    activeReferral
      ? { ok: true, text: `Parrainage actif : ${activeReferral.name} (${activeReferral.code})` }
      : null
  );
  const [isCheckingRef, setIsCheckingRef] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const amount = selectedPlan === 'series' && series ? config.prixSerie : config.prixTout;
  const planLabel =
    selectedPlan === 'series' && series
      ? `« ${series.t} » (${formatFCFA(amount)})`
      : `Pass Toutes les séries 30 jours (${formatFCFA(amount)})`;

  const effectiveRefCode = activeReferral?.code || refInput.trim().toUpperCase();

  const buildWhatsAppMessage = (method: PaymentMethod) => {
    const refPart = effectiveRefCode ? ` [Parrain : ${effectiveRefCode}]` : '';
    return `Bonjour, je veux débloquer ${planLabel} avec ${method}.${refPart}`;
  };

  const buildWhatsAppHref = (method: PaymentMethod) => {
    const cleanPhone = config.wa.replace(/[^0-9]/g, '');
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(buildWhatsAppMessage(method))}`;
  };

  const handleCopyMessage = async () => {
    if (!selectedMethod) return;
    try {
      await navigator.clipboard.writeText(buildWhatsAppMessage(selectedMethod));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleValidateReferral = async () => {
    if (isCheckingRef) return;
    setIsCheckingRef(true);
    try {
      const res = await onApplyReferralCode(refInput);
      setRefStatus({ ok: res.ok, text: res.message });
    } finally {
      setIsCheckingRef(false);
    }
  };

  const handleSubmitCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim() || isChecking) return;
    setIsChecking(true);
    try {
      const res = await onRedeemCode(codeInput, effectiveRefCode || undefined);
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        window.setTimeout(() => {
          onUnlockedSuccess(series?.id);
        }, 650);
      }
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--rideau-overlay)] p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Débloquer la suite"
    >
      <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="font-serif text-2xl font-bold text-[var(--rideau-text)] text-balance">
              {series ? `Débloque la suite de « ${series.t} »` : 'Débloque toutes les séries'}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--rideau-muted)]">
              <span className="tabular-nums">{formatFCFA(config.prixSerie)}</span> pour une série, ou{' '}
              <span className="tabular-nums">{formatFCFA(config.prixTout)}</span> pour toutes les séries pendant 30 jours.
            </p>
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

        {/* Plan selector */}
        {series && (
          <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-[var(--rideau-bg)] p-1">
            <button
              type="button"
              onClick={() => setSelectedPlan('series')}
              className={`min-h-[44px] rounded-lg px-3 py-2 text-xs font-semibold transition-colors tabular-nums ${
                selectedPlan === 'series'
                  ? 'bg-[var(--rideau-surface-2)] text-[var(--rideau-text)]'
                  : 'text-[var(--rideau-muted)] hover:text-[var(--rideau-text)]'
              }`}
            >
              Cette série · {formatFCFA(config.prixSerie)}
            </button>
            <button
              type="button"
              onClick={() => setSelectedPlan('all')}
              className={`min-h-[44px] rounded-lg px-3 py-2 text-xs font-semibold transition-colors tabular-nums ${
                selectedPlan === 'all'
                  ? 'bg-[var(--rideau-surface-2)] text-[#ffb020]'
                  : 'text-[var(--rideau-muted)] hover:text-[var(--rideau-text)]'
              }`}
            >
              Tout 30j · {formatFCFA(config.prixTout)}
            </button>
          </div>
        )}

        {/* Optional Creator Affiliate Referral Code */}
        <div className="mt-4 rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] p-3.5 space-y-2">
          <label
            htmlFor="rideau-ref-code"
            className="flex items-center gap-1.5 text-xs font-semibold text-[var(--rideau-muted)]"
          >
            <Handshake className="h-3.5 w-3.5 text-[#ffb020]" aria-hidden="true" />
            <span>Code créateur / parrain (optionnel)</span>
          </label>
          <div className="flex gap-2">
            <input
              id="rideau-ref-code"
              type="text"
              value={refInput}
              onChange={(e) => setRefInput(e.target.value.toUpperCase())}
              placeholder="Ex : AYA-20"
              className="min-h-[38px] min-w-0 flex-1 rounded-lg border border-[var(--rideau-border)] bg-[var(--rideau-surface)] px-3 font-mono text-xs uppercase text-[var(--rideau-text)] placeholder:text-[var(--rideau-muted)]/50 focus:border-[#ffb020] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void handleValidateReferral()}
              disabled={isCheckingRef}
              className="min-h-[38px] rounded-full bg-[var(--rideau-surface-2)] px-3.5 py-1.5 text-xs font-semibold text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)] whitespace-nowrap"
            >
              {isCheckingRef ? '...' : 'Appliquer'}
            </button>
          </div>
          {refStatus && (
            <p className={`text-[11px] font-medium ${refStatus.ok ? 'text-[#5be3a0]' : 'text-[#ff4d6d]'}`}>
              {refStatus.text}
            </p>
          )}
        </div>

        {/* Mobile Money payment options */}
        <div className="mt-5 space-y-2">
          <p className="text-xs font-semibold text-[var(--rideau-muted)]">
            1. Choisis ton moyen de paiement Mobile Money
          </p>
          <div className="grid gap-2">
            {PAYMENT_METHODS.map((method) => {
              const active = selectedMethod === method;
              return (
                <button
                  key={method}
                  type="button"
                  onClick={() => setSelectedMethod(method)}
                  className={`flex min-h-[54px] w-full items-center justify-between rounded-xl border px-4 py-3 text-left transition-colors ${
                    active
                      ? 'border-[#ffb020] bg-[var(--rideau-surface-2)] text-[var(--rideau-text)]'
                      : 'border-[var(--rideau-border)] bg-[var(--rideau-surface-alt)] text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-2)]'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold">{method}</div>
                    <div className="text-xs text-[var(--rideau-muted)]">
                      Paie, puis reçois ton code sur WhatsApp
                    </div>
                  </div>
                  <Smartphone
                    className={`h-4 w-4 ${active ? 'text-[#ffb020]' : 'text-[var(--rideau-muted)]'}`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Direct WhatsApp action link */}
        {selectedMethod && (
          <div className="mt-4 space-y-2.5 rounded-xl border border-[rgba(255,176,32,0.3)] bg-[var(--rideau-bg)] p-4">
            <p className="text-xs leading-relaxed text-[var(--rideau-text)]">
              Message prêt pour <strong className="text-[#ffb020]">{selectedMethod}</strong> :{' '}
              <span className="text-[var(--rideau-muted)]">« {buildWhatsAppMessage(selectedMethod)} »</span>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={buildWhatsAppHref(selectedMethod)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-2 text-xs font-bold text-[#052410] transition-opacity hover:opacity-95 whitespace-nowrap"
              >
                <span>Envoyer sur WhatsApp</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={handleCopyMessage}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full bg-[var(--rideau-surface-2)] px-4 py-2 text-xs font-semibold text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)] whitespace-nowrap"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#5be3a0]" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copié' : 'Copier'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Access code redemption */}
        <form onSubmit={handleSubmitCode} className="mt-6 space-y-2.5 border-t border-[var(--rideau-border)] pt-5">
          <label htmlFor="rideau-access-code" className="flex items-center gap-1.5 text-xs font-semibold text-[var(--rideau-muted)]">
            <KeyRound className="h-3.5 w-3.5 text-[#ffb020]" aria-hidden="true" />
            <span>2. Tu as déjà un code ?</span>
          </label>
          <div className="flex gap-2">
            <input
              id="rideau-access-code"
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="Ex : XXXX-XXXX"
              autoComplete="off"
              className="min-w-0 flex-1 rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2.5 font-mono text-sm uppercase text-[var(--rideau-text)] placeholder:text-[var(--rideau-muted)]/50 focus:border-[#ffb020] focus:outline-none"
            />
            <button
              type="submit"
              disabled={isChecking}
              className="min-h-[44px] rounded-full bg-[#ffb020] px-5 py-2 text-sm font-bold text-[#2a1a00] transition-colors hover:bg-[#ffc048] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {isChecking ? 'Vérification...' : 'Valider'}
            </button>
          </div>

          <div
            role="status"
            aria-live="polite"
            className={`min-h-[1.25rem] text-xs font-medium ${
              feedback ? (feedback.ok ? 'text-[#5be3a0]' : 'text-[#ff4d6d]') : 'text-[var(--rideau-muted)]'
            }`}
          >
            {feedback ? (
              <span className="inline-flex items-center gap-1.5">
                {feedback.ok && <LockOpen className="h-3.5 w-3.5" aria-hidden="true" />}
                {feedback.text}
              </span>
            ) : (
              'Entre le code reçu par WhatsApp après validation de ton paiement.'
            )}
          </div>
        </form>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full min-h-[44px] rounded-full bg-[var(--rideau-surface-2)] py-2.5 text-sm font-medium text-[var(--rideau-text)] transition-colors hover:bg-[var(--rideau-surface-3)]"
        >
          Plus tard
        </button>
      </div>
    </div>
  );
};
