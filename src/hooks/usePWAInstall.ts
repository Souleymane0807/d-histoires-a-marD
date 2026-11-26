import { useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type InstallPlatform = 'android' | 'ios' | 'macos' | 'windows' | 'linux' | 'other';
export type InstallBrowser = 'safari' | 'chrome' | 'edge' | 'firefox' | 'samsung' | 'other';

let globalDeferredPrompt: BeforeInstallPromptEvent | null = null;
let globalInstalled = false;
const listeners = new Set<() => void>();

const notifyListeners = () => {
  listeners.forEach((fn) => fn());
};

const checkStandalone = (): boolean => {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
};

if (typeof window !== 'undefined') {
  globalInstalled = checkStandalone();

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    globalDeferredPrompt = e as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    globalInstalled = true;
    globalDeferredPrompt = null;
    notifyListeners();
  });
}

const detectPlatformAndBrowser = (): {
  platform: InstallPlatform;
  browser: InstallBrowser;
  isIOS: boolean;
  isInIframe: boolean;
} => {
  if (typeof window === 'undefined') {
    return { platform: 'other', browser: 'other', isIOS: false, isInIframe: false };
  }

  const ua = window.navigator.userAgent.toLowerCase();
  const maxTouch = window.navigator.maxTouchPoints || 0;
  const isIPadOSDesktopUA = /macintosh/.test(ua) && maxTouch > 1;
  const isIOS = /iphone|ipad|ipod/.test(ua) || isIPadOSDesktopUA;

  let platform: InstallPlatform = 'other';
  if (isIOS) {
    platform = 'ios';
  } else if (/android/.test(ua)) {
    platform = 'android';
  } else if (/win/.test(ua)) {
    platform = 'windows';
  } else if (/mac/.test(ua)) {
    platform = 'macos';
  } else if (/linux|cros/.test(ua)) {
    platform = 'linux';
  }

  let browser: InstallBrowser = 'other';
  if (/samsungbrowser/.test(ua)) {
    browser = 'samsung';
  } else if (/edg|edga|edgios/.test(ua)) {
    browser = 'edge';
  } else if (/firefox|fxios/.test(ua)) {
    browser = 'firefox';
  } else if (/chrome|crios|chromium/.test(ua)) {
    browser = 'chrome';
  } else if (/safari/.test(ua)) {
    browser = 'safari';
  }

  let isInIframe = false;
  try {
    isInIframe = window.self !== window.top;
  } catch {
    isInIframe = true;
  }

  return { platform, browser, isIOS, isInIframe };
};

export function usePWAInstall() {
  const [, setTick] = useState(0);
  const [env] = useState(detectPlatformAndBrowser);

  useEffect(() => {
    const sync = () => setTick((n) => n + 1);
    listeners.add(sync);

    const mql = window.matchMedia('(display-mode: standalone)');
    const onDisplayModeChange = () => {
      globalInstalled = checkStandalone();
      sync();
    };
    mql.addEventListener?.('change', onDisplayModeChange);

    return () => {
      listeners.delete(sync);
      mql.removeEventListener?.('change', onDisplayModeChange);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    if (!globalDeferredPrompt) return false;
    try {
      await globalDeferredPrompt.prompt();
      const { outcome } = await globalDeferredPrompt.userChoice;
      if (outcome === 'accepted') {
        globalInstalled = true;
        globalDeferredPrompt = null;
        notifyListeners();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  return {
    isInstallable: !!globalDeferredPrompt,
    isInstalled: globalInstalled,
    isIOS: env.isIOS,
    platform: env.platform,
    browser: env.browser,
    isInIframe: env.isInIframe,
    install,
  };
}
