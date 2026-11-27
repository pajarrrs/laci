import type { CategoryColorKey } from '../types/vault';

export interface AppTheme {
  isDark: boolean;
  background: string;
  surface: string;
  surfaceElevated: string;
  surfacePressed: string;
  searchBg: string;
  separator: string;
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  accent: string;
  accentSoft: string;
  destructive: string;
  destructiveSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  keypadBg: string;
  keypadPressed: string;
  backdrop: string;
  chipInactiveBg: string;
  toastBg: string;
  toastText: string;
}

export const LIGHT_THEME: AppTheme = {
  isDark: false,
  background: '#F2F2F7',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfacePressed: '#ECECF1',
  searchBg: 'rgba(118, 118, 128, 0.12)',
  separator: 'rgba(60, 60, 67, 0.12)',
  textPrimary: '#1C1C1E',
  textSecondary: '#6C6C70',
  textTertiary: '#8E8E93',
  accent: '#007AFF',
  accentSoft: 'rgba(0, 122, 255, 0.11)',
  destructive: '#FF3B30',
  destructiveSoft: 'rgba(255, 59, 48, 0.11)',
  success: '#248A3D',
  successSoft: 'rgba(52, 199, 89, 0.14)',
  warning: '#B25000',
  warningSoft: 'rgba(255, 149, 0, 0.14)',
  keypadBg: '#FFFFFF',
  keypadPressed: '#E5E5EA',
  backdrop: 'rgba(0, 0, 0, 0.34)',
  chipInactiveBg: '#E5E5EA',
  toastBg: '#1C1C1E',
  toastText: '#FFFFFF',
};

export const DARK_THEME: AppTheme = {
  isDark: true,
  background: '#000000',
  surface: '#1C1C1E',
  surfaceElevated: '#2C2C2E',
  surfacePressed: '#2C2C2E',
  searchBg: 'rgba(118, 118, 128, 0.24)',
  separator: 'rgba(255, 255, 255, 0.11)',
  textPrimary: '#F5F5F7',
  textSecondary: '#98989D',
  textTertiary: '#636366',
  accent: '#0A84FF',
  accentSoft: 'rgba(10, 132, 255, 0.18)',
  destructive: '#FF453A',
  destructiveSoft: 'rgba(255, 69, 58, 0.18)',
  success: '#30D158',
  successSoft: 'rgba(48, 209, 88, 0.16)',
  warning: '#FF9F0A',
  warningSoft: 'rgba(255, 159, 10, 0.18)',
  keypadBg: '#1C1C1E',
  keypadPressed: '#3A3A3C',
  backdrop: 'rgba(0, 0, 0, 0.62)',
  chipInactiveBg: '#1C1C1E',
  toastBg: '#2C2C2E',
  toastText: '#F5F5F7',
};

export interface CategoryColorSpec {
  fgLight: string;
  bgLight: string;
  fgDark: string;
  bgDark: string;
  label: string;
}

export const CATEGORY_COLORS: Record<CategoryColorKey, CategoryColorSpec> = {
  blue: {
    fgLight: '#007AFF',
    bgLight: 'rgba(0, 122, 255, 0.12)',
    fgDark: '#409CFF',
    bgDark: 'rgba(10, 132, 255, 0.20)',
    label: 'Biru',
  },
  red: {
    fgLight: '#D93829',
    bgLight: 'rgba(255, 59, 48, 0.11)',
    fgDark: '#FF6961',
    bgDark: 'rgba(255, 69, 58, 0.20)',
    label: 'Merah',
  },
  indigo: {
    fgLight: '#5856D6',
    bgLight: 'rgba(88, 86, 214, 0.12)',
    fgDark: '#8E8CFF',
    bgDark: 'rgba(94, 92, 230, 0.22)',
    label: 'Indigo',
  },
  amber: {
    fgLight: '#C26E00',
    bgLight: 'rgba(255, 149, 0, 0.13)',
    fgDark: '#FFB340',
    bgDark: 'rgba(255, 159, 10, 0.20)',
    label: 'Kuning',
  },
  emerald: {
    fgLight: '#1E8E3E',
    bgLight: 'rgba(52, 199, 89, 0.13)',
    fgDark: '#30D158',
    bgDark: 'rgba(48, 209, 88, 0.20)',
    label: 'Hijau',
  },
  teal: {
    fgLight: '#0E7C86',
    bgLight: 'rgba(48, 176, 199, 0.14)',
    fgDark: '#5AC8FA',
    bgDark: 'rgba(100, 210, 255, 0.20)',
    label: 'Teal',
  },
  rose: {
    fgLight: '#C92A6D',
    bgLight: 'rgba(255, 45, 85, 0.11)',
    fgDark: '#FF6482',
    bgDark: 'rgba(255, 55, 95, 0.20)',
    label: 'Mawar',
  },
  slate: {
    fgLight: '#5C6470',
    bgLight: 'rgba(100, 116, 139, 0.13)',
    fgDark: '#A1AAB8',
    bgDark: 'rgba(148, 163, 184, 0.20)',
    label: 'Abu',
  },
};

export const CATEGORY_COLOR_KEYS: CategoryColorKey[] = [
  'blue',
  'red',
  'indigo',
  'amber',
  'emerald',
  'teal',
  'rose',
  'slate',
];

export function getCategoryPalette(color: CategoryColorKey, isDark: boolean): { fg: string; bg: string } {
  const spec = CATEGORY_COLORS[color] ?? CATEGORY_COLORS.slate;
  return isDark ? { fg: spec.fgDark, bg: spec.bgDark } : { fg: spec.fgLight, bg: spec.bgLight };
}
