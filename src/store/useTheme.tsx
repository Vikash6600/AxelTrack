import React, { createContext, useContext, useEffect, useState } from 'react';

export type ThemeScheme = 'dark' | 'light';

interface ThemeContextValue {
  scheme: ThemeScheme;
  toggleScheme: () => void;
  setScheme: (scheme: ThemeScheme) => void;
}

const THEME_STORAGE_KEY = 'axle_pulse_theme_v1';

const ThemeContext = createContext<ThemeContextValue | null>(null);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [scheme, setSchemeState] = useState<ThemeScheme>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // Ignore storage error
    }
    return 'dark';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', scheme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, scheme);
    } catch {
      // Ignore storage error
    }
  }, [scheme]);

  const toggleScheme = () =>
    setSchemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));

  return (
    <ThemeContext.Provider
      value={{ scheme, toggleScheme, setScheme: setSchemeState }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export function useAppTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useAppTheme must be used inside ThemeProvider');
  }
  return ctx;
}
