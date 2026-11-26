import { useCallback, useEffect, useState } from 'react';

export type AdminAuthMode = 'loading' | 'setup' | 'env' | 'claimed';

interface AuthResult {
  ok: boolean;
  error?: string;
}

export function useAdminAuth() {
  // Token stays strictly in React memory (never persisted to localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [mode, setMode] = useState<AdminAuthMode>('loading');

  const refreshStatus = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const res = await fetch('/api/admin/status', { headers });
      if (!res.ok) {
        setMode('setup');
        return;
      }
      const data = (await res.json()) as {
        configured?: boolean;
        mode?: 'env' | 'claimed' | 'setup';
        authenticated?: boolean;
      };
      setMode(data.mode || (data.configured ? 'claimed' : 'setup'));
      if (token && data.authenticated === false) {
        setToken(null);
        setExpiresAt(null);
      }
    } catch {
      setMode((prev) => (prev === 'loading' ? 'claimed' : prev));
    }
  }, [token]);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  useEffect(() => {
    if (!expiresAt) return;
    const msLeft = expiresAt - Date.now();
    if (msLeft <= 0) {
      setToken(null);
      setExpiresAt(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setToken(null);
      setExpiresAt(null);
    }, msLeft);
    return () => window.clearTimeout(timer);
  }, [expiresAt]);

  const claimAdmin = useCallback(async (passcode: string): Promise<AuthResult> => {
    try {
      const res = await fetch('/api/admin/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        expiresAt?: number;
        mode?: 'claimed';
        error?: string;
      };
      if (!res.ok || !data.token) {
        return {
          ok: false,
          error: data.error || 'Impossible d’enregistrer le mot de passe administrateur.',
        };
      }
      setToken(data.token);
      setExpiresAt(data.expiresAt ?? null);
      setMode(data.mode || 'claimed');
      return { ok: true };
    } catch {
      return { ok: false, error: 'Serveur inaccessible. Réessayez.' };
    }
  }, []);

  const loginAdmin = useCallback(async (passcode: string): Promise<AuthResult> => {
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        expiresAt?: number;
        mode?: 'env' | 'claimed';
        error?: string;
      };
      if (!res.ok || !data.token) {
        return {
          ok: false,
          error: data.error || 'Mot de passe administrateur incorrect.',
        };
      }
      setToken(data.token);
      setExpiresAt(data.expiresAt ?? null);
      if (data.mode) setMode(data.mode);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Serveur inaccessible. Réessayez.' };
    }
  }, []);

  const logoutAdmin = useCallback(async () => {
    const activeToken = token;
    setToken(null);
    setExpiresAt(null);
    if (!activeToken) return;
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${activeToken}` },
      });
    } catch {
      // Ignore network errors on logout
    }
  }, [token]);

  const invalidateSession = useCallback(() => {
    setToken(null);
    setExpiresAt(null);
  }, []);

  return {
    token,
    isAuthenticated: Boolean(token),
    mode,
    expiresAt,
    refreshStatus,
    claimAdmin,
    loginAdmin,
    logoutAdmin,
    invalidateSession,
  };
}
