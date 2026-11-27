import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  ArrowLeft,
  Check,
  ClipboardCheck,
  Download,
  EyeOff,
  FileSpreadsheet,
  Fingerprint,
  Folder,
  KeyRound,
  Lock,
  SunMoon,
  Timer,
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet } from '../components/BottomSheet';
import {
  GroupedCard,
  GroupedRow,
  HairlineDivider,
  SectionFooter,
  SectionHeader,
} from '../components/GroupedCard';
import { useVault } from '../context/VaultContext';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme/ThemeContext';
import type { AutoLockSeconds, ThemeMode } from '../types/vault';
import { hapticLight, hapticSelection } from '../utils/haptics';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

const AUTO_LOCK_OPTIONS: { value: AutoLockSeconds; label: string }[] = [
  { value: 0, label: 'Langsung saat keluar' },
  { value: 30, label: '30 detik' },
  { value: 60, label: '1 menit' },
  { value: 300, label: '5 menit' },
];

const CLIPBOARD_OPTIONS: { value: 0 | 30 | 60; label: string }[] = [
  { value: 30, label: '30 detik' },
  { value: 60, label: '1 menit' },
  { value: 0, label: 'Tidak otomatis' },
];

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: 'Otomatis (Sistem)' },
  { value: 'light', label: 'Terang' },
  { value: 'dark', label: 'Gelap' },
];

function SettingIcon({
  bg,
  children,
}: {
  bg: string;
  children: React.ReactNode;
}) {
  return <View style={[styles.settingIcon, { backgroundColor: bg }]}>{children}</View>;
}

export function SettingsScreen({ navigation }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const {
    categories,
    settings,
    biometricCapability,
    updateSettings,
    setBiometricEnabled,
    lockVault,
    showToast,
  } = useVault();

  const [pickerType, setPickerType] = useState<'autoLock' | 'clipboard' | 'theme' | null>(
    null
  );

  const autoLockLabel =
    AUTO_LOCK_OPTIONS.find((o) => o.value === settings.autoLockSeconds)?.label ??
    '30 detik';
  const clipboardLabel =
    CLIPBOARD_OPTIONS.find((o) => o.value === settings.clearClipboardSeconds)?.label ??
    '30 detik';
  const themeLabel =
    THEME_OPTIONS.find((o) => o.value === settings.themeMode)?.label ?? 'Otomatis';

  const handleToggleBiometric = async (next: boolean) => {
    hapticSelection();
    const res = await setBiometricEnabled(next);
    if (!res.ok && res.message) {
      Alert.alert('Biometrik', res.message);
    } else if (res.ok) {
      showToast(next ? `${biometricCapability.label} diaktifkan` : 'Biometrik dimatikan');
    }
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <View style={styles.navBar}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn} hitSlop={8}>
          <ArrowLeft size={21} color={theme.accent} strokeWidth={2.1} />
          <Text style={[styles.backText, { color: theme.accent }]}>Laci</Text>
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 32 }}
      >
        <Text style={[styles.largeTitle, { color: theme.textPrimary }]}>Pengaturan</Text>

        <SectionHeader title="Organisasi & Cadangan" />
        <GroupedCard>
          <GroupedRow
            title="Kelola Kategori"
            value={`${categories.length}`}
            left={
              <SettingIcon bg="rgba(0, 122, 255, 0.12)">
                <Folder size={17} color={theme.accent} strokeWidth={2} />
              </SettingIcon>
            }
            showChevron
            showDivider
            dividerInset={60}
            onPress={() => {
              hapticLight();
              navigation.navigate('Categories');
            }}
          />
          <GroupedRow
            title="Impor CSV & Template"
            subtitle="Unggah data dari spreadsheet atau unduh template"
            left={
              <SettingIcon bg="rgba(48, 176, 199, 0.15)">
                <FileSpreadsheet size={17} color="#0E7C86" strokeWidth={2} />
              </SettingIcon>
            }
            showChevron
            showDivider
            dividerInset={60}
            onPress={() => {
              hapticLight();
              navigation.navigate('CsvImport');
            }}
          />
          <GroupedRow
            title="Cadangan & Pulihkan"
            subtitle="Ekspor atau impor file .laci terenkripsi"
            left={
              <SettingIcon bg={theme.successSoft}>
                <Download size={17} color={theme.success} strokeWidth={2} />
              </SettingIcon>
            }
            showChevron
            onPress={() => {
              hapticLight();
              navigation.navigate('Backup');
            }}
          />
        </GroupedCard>

        <SectionHeader title="Keamanan" />
        <GroupedCard>
          <GroupedRow
            title="Ubah PIN Utama"
            left={
              <SettingIcon bg="rgba(88, 86, 214, 0.14)">
                <KeyRound size={17} color="#5856D6" strokeWidth={2} />
              </SettingIcon>
            }
            showChevron
            showDivider
            dividerInset={60}
            onPress={() => {
              hapticLight();
              navigation.navigate('ChangePin');
            }}
          />

          <GroupedRow
            title={`Buka dengan ${biometricCapability.label}`}
            subtitle={
              biometricCapability.available
                ? undefined
                : 'Belum aktif di pengaturan perangkat'
            }
            left={
              <SettingIcon bg={theme.accentSoft}>
                <Fingerprint size={17} color={theme.accent} strokeWidth={2} />
              </SettingIcon>
            }
            right={
              <Switch
                value={settings.biometricEnabled && biometricCapability.available}
                disabled={!biometricCapability.available}
                onValueChange={handleToggleBiometric}
                trackColor={{ false: theme.separator, true: theme.accent }}
                thumbColor="#FFFFFF"
              />
            }
            showDivider
            dividerInset={60}
          />

          <GroupedRow
            title="Kunci Otomatis"
            value={autoLockLabel}
            left={
              <SettingIcon bg={theme.warningSoft}>
                <Timer size={17} color={theme.warning} strokeWidth={2} />
              </SettingIcon>
            }
            showChevron
            showDivider
            dividerInset={60}
            onPress={() => {
              hapticLight();
              setPickerType('autoLock');
            }}
          />

          <GroupedRow
            title="Blokir Screenshot"
            subtitle="Sembunyikan layar di Recent Apps"
            left={
              <SettingIcon bg={theme.destructiveSoft}>
                <EyeOff size={17} color={theme.destructive} strokeWidth={2} />
              </SettingIcon>
            }
            right={
              <Switch
                value={settings.preventScreenshots}
                onValueChange={(v) => {
                  hapticSelection();
                  updateSettings({ preventScreenshots: v });
                }}
                trackColor={{ false: theme.separator, true: theme.accent }}
                thumbColor="#FFFFFF"
              />
            }
            showDivider
            dividerInset={60}
          />

          <GroupedRow
            title="Bersihkan Clipboard"
            value={clipboardLabel}
            left={
              <SettingIcon bg="rgba(48, 176, 199, 0.15)">
                <ClipboardCheck size={17} color="#0E7C86" strokeWidth={2} />
              </SettingIcon>
            }
            showChevron
            onPress={() => {
              hapticLight();
              setPickerType('clipboard');
            }}
          />
        </GroupedCard>
        <SectionFooter text="Semua data dienkripsi di perangkat menggunakan AES-256-GCM dan tidak pernah dikirim ke server mana pun." />

        <SectionHeader title="Tampilan" />
        <GroupedCard>
          <GroupedRow
            title="Tema Aplikasi"
            value={themeLabel}
            left={
              <SettingIcon bg="rgba(100, 116, 139, 0.15)">
                <SunMoon size={17} color={theme.textSecondary} strokeWidth={2} />
              </SettingIcon>
            }
            showChevron
            onPress={() => {
              hapticLight();
              setPickerType('theme');
            }}
          />
        </GroupedCard>

        <GroupedCard style={styles.lockCard}>
          <Pressable
            onPress={() => {
              hapticLight();
              lockVault();
            }}
            style={({ pressed }) => [
              styles.lockRow,
              pressed && { backgroundColor: theme.surfacePressed },
            ]}
          >
            <Lock size={16} color={theme.accent} strokeWidth={2.1} />
            <Text style={[styles.lockText, { color: theme.accent }]}>
              Kunci Laci Sekarang
            </Text>
          </Pressable>
        </GroupedCard>

        <Text style={[styles.versionFooter, { color: theme.textTertiary }]}>
          Laci 1.0.0  ·  Dibuat dengan ❤️ oleh Pajar
        </Text>
      </ScrollView>

      <BottomSheet
        visible={pickerType === 'autoLock'}
        title="Kunci Otomatis"
        onClose={() => setPickerType(null)}
        rightAction={
          <Pressable onPress={() => setPickerType(null)} hitSlop={8}>
            <Text style={[styles.doneText, { color: theme.accent }]}>Selesai</Text>
          </Pressable>
        }
      >
        <View style={styles.sheetBody}>
          <GroupedCard>
            {AUTO_LOCK_OPTIONS.map((opt, idx) => (
              <View key={opt.value}>
                <Pressable
                  onPress={() => {
                    hapticSelection();
                    updateSettings({ autoLockSeconds: opt.value });
                    setPickerType(null);
                  }}
                  style={({ pressed }) => [
                    styles.optionRow,
                    pressed && { backgroundColor: theme.surfacePressed },
                  ]}
                >
                  <Text style={[styles.optionLabel, { color: theme.textPrimary }]}>
                    {opt.label}
                  </Text>
                  {settings.autoLockSeconds === opt.value ? (
                    <Check size={19} color={theme.accent} strokeWidth={2.4} />
                  ) : null}
                </Pressable>
                {idx < AUTO_LOCK_OPTIONS.length - 1 ? <HairlineDivider /> : null}
              </View>
            ))}
          </GroupedCard>
        </View>
      </BottomSheet>

      <BottomSheet
        visible={pickerType === 'clipboard'}
        title="Bersihkan Clipboard"
        onClose={() => setPickerType(null)}
        rightAction={
          <Pressable onPress={() => setPickerType(null)} hitSlop={8}>
            <Text style={[styles.doneText, { color: theme.accent }]}>Selesai</Text>
          </Pressable>
        }
      >
        <View style={styles.sheetBody}>
          <GroupedCard>
            {CLIPBOARD_OPTIONS.map((opt, idx) => (
              <View key={opt.value}>
                <Pressable
                  onPress={() => {
                    hapticSelection();
                    updateSettings({ clearClipboardSeconds: opt.value });
                    setPickerType(null);
                  }}
                  style={({ pressed }) => [
                    styles.optionRow,
                    pressed && { backgroundColor: theme.surfacePressed },
                  ]}
                >
                  <Text style={[styles.optionLabel, { color: theme.textPrimary }]}>
                    {opt.label}
                  </Text>
                  {settings.clearClipboardSeconds === opt.value ? (
                    <Check size={19} color={theme.accent} strokeWidth={2.4} />
                  ) : null}
                </Pressable>
                {idx < CLIPBOARD_OPTIONS.length - 1 ? <HairlineDivider /> : null}
              </View>
            ))}
          </GroupedCard>
        </View>
      </BottomSheet>

      <BottomSheet
        visible={pickerType === 'theme'}
        title="Tema Aplikasi"
        onClose={() => setPickerType(null)}
        rightAction={
          <Pressable onPress={() => setPickerType(null)} hitSlop={8}>
            <Text style={[styles.doneText, { color: theme.accent }]}>Selesai</Text>
          </Pressable>
        }
      >
        <View style={styles.sheetBody}>
          <GroupedCard>
            {THEME_OPTIONS.map((opt, idx) => (
              <View key={opt.value}>
                <Pressable
                  onPress={() => {
                    hapticSelection();
                    updateSettings({ themeMode: opt.value });
                    setPickerType(null);
                  }}
                  style={({ pressed }) => [
                    styles.optionRow,
                    pressed && { backgroundColor: theme.surfacePressed },
                  ]}
                >
                  <Text style={[styles.optionLabel, { color: theme.textPrimary }]}>
                    {opt.label}
                  </Text>
                  {settings.themeMode === opt.value ? (
                    <Check size={19} color={theme.accent} strokeWidth={2.4} />
                  ) : null}
                </Pressable>
                {idx < THEME_OPTIONS.length - 1 ? <HairlineDivider /> : null}
              </View>
            ))}
          </GroupedCard>
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  backText: {
    fontSize: 16.5,
    fontWeight: '500',
  },
  largeTitle: {
    fontSize: 31,
    fontWeight: '700',
    letterSpacing: -0.6,
    paddingHorizontal: 18,
    paddingTop: 2,
    paddingBottom: 4,
  },
  settingIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockCard: {
    marginTop: 26,
  },
  lockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  lockText: {
    fontSize: 16,
    fontWeight: '600',
  },
  versionFooter: {
    textAlign: 'center',
    fontSize: 12.5,
    marginTop: 22,
  },
  doneText: {
    fontSize: 16,
    fontWeight: '600',
  },
  sheetBody: {
    paddingTop: 16,
    paddingBottom: 12,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  optionLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
});
