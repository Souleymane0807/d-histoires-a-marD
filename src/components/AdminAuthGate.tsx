import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { AdminAuthMode } from '../hooks/useAdminAuth';

interface AdminAuthGateProps {
  mode: AdminAuthMode;
  onClaim: (passcode: string) => Promise<{ ok: boolean; error?: string }>;
  onLogin: (passcode: string) => Promise<{ ok: boolean; error?: string }>;
  onBackToCatalog: () => void;
}

export const AdminAuthGate: React.FC<AdminAuthGateProps> = ({
  mode,
  onClaim,
  onLogin,
  onBackToCatalog,
}) => {
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isSetup = mode === 'setup';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (isSetup) {
      if (passcode.length < 8) {
        setErrorMsg('Choisissez un mot de passe d’au moins 8 caractères.');
        return;
      }
      if (passcode !== confirmPasscode) {
        setErrorMsg('Les deux mots de passe ne correspondent pas.');
        return;
      }
      setIsSubmitting(true);
      const res = await onClaim(passcode);
      setIsSubmitting(false);
      if (!res.ok) {
        setErrorMsg(res.error || 'Échec de l’initialisation.');
      } else {
        setPasscode('');
        setConfirmPasscode('');
      }
      return;
    }

    if (!passcode.trim()) {
      setErrorMsg('Veuillez saisir le mot de passe administrateur.');
      return;
    }

    setIsSubmitting(true);
    const res = await onLogin(passcode);
    setIsSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Accès refusé.');
    } else {
      setPasscode('');
    }
  };

  return (
    <section
      aria-label="Authentification administrateur"
      className="mx-auto max-w-md py-8 sm:py-12"
    >
      <button
        type="button"
        onClick={onBackToCatalog}
        className="mb-6 inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-[var(--rideau-muted)] transition-colors hover:text-[var(--rideau-text)]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Retour au catalogue</span>
      </button>

      <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--rideau-surface-2)] text-[#ffb020]">
            {isSetup ? (
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            )}
          </div>
          <h1 className="font-serif text-2xl font-bold text-[var(--rideau-text)]">
            {mode === 'loading'
              ? 'Vérification de l’accès...'
              : isSetup
              ? 'Configurer l’accès administrateur'
              : 'Espace d’administration protégé'}
          </h1>
          <p className="text-sm leading-relaxed text-[var(--rideau-muted)]">
            {mode === 'loading'
              ? 'Connexion au serveur de sécurité en cours.'
              : isSetup
              ? 'Aucun mot de passe administrateur n’est encore défini. Définissez le vôtre maintenant pour verrouiller le Panel Admin et le Studio.'
              : 'Saisissez votre mot de passe administrateur pour gérer les séries, vidéos, tarifs et codes d’accès.'}
          </p>
        </div>

        {mode !== 'loading' && (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div>
              <label
                htmlFor="admin-passcode"
                className="block text-xs font-semibold text-[var(--rideau-muted)]"
              >
                {isSetup ? 'Nouveau mot de passe (8 caractères min.)' : 'Mot de passe administrateur'}
              </label>
              <div className="relative mt-1.5">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--rideau-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="admin-passcode"
                  type={showPasscode ? 'text' : 'password'}
                  autoComplete={isSetup ? 'new-password' : 'current-password'}
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="••••••••"
                  className="min-h-[46px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] pl-10 pr-11 text-sm text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode((v) => !v)}
                  aria-label={showPasscode ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--rideau-muted)] hover:text-[var(--rideau-text)]"
                >
                  {showPasscode ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {isSetup && (
              <div>
                <label
                  htmlFor="admin-passcode-confirm"
                  className="block text-xs font-semibold text-[var(--rideau-muted)]"
                >
                  Confirmer le mot de passe
                </label>
                <input
                  id="admin-passcode-confirm"
                  type={showPasscode ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 text-sm text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                />
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-[#ff4d6d]/35 bg-[#ff4d6d]/10 px-3.5 py-2.5 text-xs font-medium text-[#ff4d6d]"
              >
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[46px] w-full rounded-full bg-[#ffb020] px-6 py-2.5 text-sm font-bold text-[#2a1a00] transition-colors hover:bg-[#ffc048] disabled:opacity-60"
            >
              {isSubmitting
                ? 'Vérification...'
                : isSetup
                ? 'Enregistrer et ouvrir l’administration'
                : 'Déverrouiller l’administration'}
            </button>

            <p className="text-[11px] leading-relaxed text-[var(--rideau-muted)]">
              Vérifié côté serveur par empreinte scrypt et session temporaire en mémoire.
            </p>
          </form>
        )}
      </div>
    </section>
  );
};
