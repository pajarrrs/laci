import {
  Briefcase,
  CreditCard,
  FileText,
  Folder,
  Globe,
  Heart,
  Home,
  KeyRound,
  Landmark,
  Mail,
  Shield,
  Smartphone,
  User,
  Wallet,
  Wifi,
} from 'lucide-react-native';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { getCategoryPalette } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import type { CategoryColorKey, CategoryIconName } from '../types/vault';

export const CATEGORY_ICON_OPTIONS: { name: CategoryIconName; label: string }[] = [
  { name: 'landmark', label: 'Bank' },
  { name: 'mail', label: 'Email' },
  { name: 'user', label: 'Akun' },
  { name: 'file-text', label: 'Catatan' },
  { name: 'credit-card', label: 'Kartu' },
  { name: 'wallet', label: 'Dompet' },
  { name: 'shield', label: 'Keamanan' },
  { name: 'key', label: 'Kunci' },
  { name: 'briefcase', label: 'Kerja' },
  { name: 'globe', label: 'Web' },
  { name: 'wifi', label: 'Wi-Fi' },
  { name: 'smartphone', label: 'Perangkat' },
  { name: 'home', label: 'Rumah' },
  { name: 'heart', label: 'Pribadi' },
  { name: 'folder', label: 'Umum' },
];

export function renderCategoryGlyph(
  name: CategoryIconName,
  color: string,
  size: number = 18
): React.ReactNode {
  const props = { color, size, strokeWidth: 1.9 };
  switch (name) {
    case 'landmark':
      return <Landmark {...props} />;
    case 'mail':
      return <Mail {...props} />;
    case 'user':
      return <User {...props} />;
    case 'file-text':
      return <FileText {...props} />;
    case 'credit-card':
      return <CreditCard {...props} />;
    case 'shield':
      return <Shield {...props} />;
    case 'wallet':
      return <Wallet {...props} />;
    case 'briefcase':
      return <Briefcase {...props} />;
    case 'wifi':
      return <Wifi {...props} />;
    case 'globe':
      return <Globe {...props} />;
    case 'home':
      return <Home {...props} />;
    case 'key':
      return <KeyRound {...props} />;
    case 'smartphone':
      return <Smartphone {...props} />;
    case 'heart':
      return <Heart {...props} />;
    case 'folder':
    default:
      return <Folder {...props} />;
  }
}

export function CategoryBadge({
  icon,
  color,
  size = 38,
}: {
  icon: CategoryIconName;
  color: CategoryColorKey;
  size?: number;
}) {
  const theme = useTheme();
  const palette = getCategoryPalette(color, theme.isDark);
  const glyphSize = Math.round(size * 0.48);

  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.28),
          backgroundColor: palette.bg,
        },
      ]}
    >
      {renderCategoryGlyph(icon, palette.fg, glyphSize)}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
