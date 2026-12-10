import React, { createContext, useContext, useEffect, useState } from 'react';
import { dispatchMutationRemote } from '../api/fleetApi';

export type ThemeScheme = 'dark' | 'light';
export type ThemePreference = 'system' | 'light' | 'dark';

interface ThemeContextValue {
  scheme: ThemeScheme;
  preference: ThemePreference;
  toggleScheme: () => void;
  setScheme: (scheme: ThemeScheme) => void;
  setPreference: (pref: ThemePreference) => void;
}

const THEME_STORAGE_KEY = 'axle_pulse_theme_v2';

const ThemeContext = createContext<ThemeContextValue | null>(null);

function resolveSystemScheme(): ThemeScheme {
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }
  return 'light';
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [preference, setPreferenceState] = useState<ThemePreference>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        return saved;
      }
    } catch {
      // Ignore storage error
    }
    return 'light';
  });

  const [systemScheme, setSystemScheme] = useState<ThemeScheme>(
    resolveSystemScheme
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSystemScheme(mq.matches ? 'dark' : 'light');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const scheme: ThemeScheme =
    preference === 'system' ? systemScheme : preference;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', scheme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, preference);
    } catch {
      // Ignore storage error
    }
  }, [scheme, preference]);

  const setPreference = (pref: ThemePreference) => {
    setPreferenceState(pref);
    void dispatchMutationRemote('UPDATE_PREFERENCES', { theme_mode: pref });
  };
  const setScheme = (next: ThemeScheme) => setPreference(next);
  const toggleScheme = () =>
    setPreference(scheme === 'dark' ? 'light' : 'dark');

  return (
    <ThemeContext.Provider
      value={{ scheme, preference, toggleScheme, setScheme, setPreference }}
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
