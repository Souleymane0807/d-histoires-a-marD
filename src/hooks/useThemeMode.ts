import { useCallback, useEffect, useState } from 'react';

export type RideauTheme = 'nocturne' | 'oled';

const THEME_KEY = 'rideau_theme';

export function useThemeMode() {
  const [theme, setThemeState] = useState<RideauTheme>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      return saved === 'oled' ? 'oled' : 'nocturne';
    } catch {
      return 'nocturne';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'oled') {
      root.setAttribute('data-theme', 'oled');
    } else {
      root.removeAttribute('data-theme');
    }

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'oled' ? '#000000' : '#14102b');
    }

    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const setTheme = useCallback((next: RideauTheme) => {
    setThemeState(next);
  }, []);

  return { theme, setTheme };
}
