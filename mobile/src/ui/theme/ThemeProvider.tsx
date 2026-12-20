import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Appearance, useColorScheme } from 'react-native';
import { dispatchMutationRemote } from '../../api/fleetApi';
import {
  darkColors,
  lightColors,
  makeType,
  type AppType,
  type Palette,
  type Scheme,
} from './theme';

export type ThemePreference = 'system' | 'light' | 'dark';
const THEME_KEY = 'axlepulse_mobile_theme_v2';

interface ThemeContextValue {
  scheme: Scheme;
  preference: ThemePreference;
  colors: Palette;
  type: AppType;
  toggleScheme: () => void;
  setScheme: (s: Scheme) => void;
  setPreference: (p: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const systemScheme = useColorScheme();
  // Default to the approved Glacier Cyan Light mode, with Obsidian Dark & System supported
  const [preference, setPreferenceState] = useState<ThemePreference>('light');

  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY)
      .then((val) => {
        if (val === 'light' || val === 'dark' || val === 'system') {
          setPreferenceState(val);
        }
      })
      .catch(() => {});
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    if (typeof Appearance.setColorScheme === 'function') {
      Appearance.setColorScheme(next === 'system' ? 'unspecified' : next);
    }
    AsyncStorage.setItem(THEME_KEY, next).catch(() => {});
    void dispatchMutationRemote('UPDATE_PREFERENCES', { theme_mode: next });
  }, []);

  const setScheme = useCallback(
    (next: Scheme) => setPreference(next),
    [setPreference]
  );

  const scheme: Scheme =
    preference === 'system'
      ? systemScheme === 'dark'
        ? 'dark'
        : 'light'
      : preference;

  const toggleScheme = useCallback(() => {
    setPreference(scheme === 'dark' ? 'light' : 'dark');
  }, [scheme, setPreference]);

  const value = useMemo<ThemeContextValue>(() => {
    const colors = scheme === 'dark' ? darkColors : lightColors;
    const type = makeType(colors);
    return {
      scheme,
      preference,
      colors,
      type,
      toggleScheme,
      setScheme,
      setPreference,
    };
  }, [scheme, preference, toggleScheme, setScheme, setPreference]);

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
};

export function useAppTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useAppTheme must be used inside ThemeProvider');
  }
  return ctx;
}
