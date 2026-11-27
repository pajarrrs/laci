import React, { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import type { ThemeMode } from '../types/vault';
import { DARK_THEME, LIGHT_THEME, type AppTheme } from './colors';

interface ThemeContextValue {
  theme: AppTheme;
  themeMode: ThemeMode;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: LIGHT_THEME,
  themeMode: 'system',
});

export function ThemeProvider({
  themeMode,
  children,
}: {
  themeMode: ThemeMode;
  children: React.ReactNode;
}) {
  const systemScheme = useColorScheme();
  const value = useMemo<ThemeContextValue>(() => {
    const isDark =
      themeMode === 'dark' || (themeMode === 'system' && systemScheme === 'dark');
    return {
      theme: isDark ? DARK_THEME : LIGHT_THEME,
      themeMode,
    };
  }, [themeMode, systemScheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): AppTheme {
  return useContext(ThemeContext).theme;
}
