import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  ArrowLeft,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  ShieldCheck,
  Upload,
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  GroupedCard,
  HairlineDivider,
  SectionFooter,
  SectionHeader,
} from '../components/GroupedCard';
import { useVault } from '../context/VaultContext';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme/ThemeContext';
import type { BackupEnvelope, BackupPlaintextPayload } from '../types/vault';
import { formatDateShort } from '../utils/format';
import { hapticError, hapticLight, hapticSuccess } from '../utils/haptics';

type Props = NativeStackScreenProps<RootStackParamList, 'Backup'>;

export function BackupScreen({ navigation }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const {
    categories,
    items,
    exportBackup,
    pickAndValidateBackup,
    decryptBackupPreview,
    restoreBackupData,
    showToast,
  } = useVault();

  // Export state
  const [exportSecret, setExportSecret] = useState('');
  const [exportConfirm, setExportConfirm] = useState('');
  const [showExportSecret, setShowExportSecret] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  // Import state
  const [pickedFile, setPickedFile] = useState<{
    name: string;
    envelope: BackupEnvelope;
  } | null>(null);
  const [importSecret, setImportSecret] = useState('');
  const [showImportSecret, setShowImportSecret] = useState(false);
  const [decryptedPreview, setDecryptedPreview] = useState<BackupPlaintextPayload | null>(
    null
  );
  const [importBusy, setImportBusy] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const handleExport = async () => {
    setExportError(null);
    if (exportSecret.length < 6) {
      setExportError('Sandi cadangan minimal 6 karakter (bisa gunakan PIN 6 digit).');
      return;
    }
    if (exportSecret !== exportConfirm) {
      setExportError('Konfirmasi sandi cadangan tidak cocok.');
      return;
    }

    setExporting(true);
    try {
      await exportBackup(exportSecret);
      hapticSuccess();
      setExportSecret('');
      setExportConfirm('');
      showToast('File cadangan siap disimpan');
    } catch (err) {
      hapticError();
      setExportError(
        err instanceof Error ? err.message : 'Gagal membuat file cadangan.'
      );
    } finally {
      setExporting(false);
    }
  };

  const handlePickFile = async () => {
    setImportError(null);
    setDecryptedPreview(null);
    setImportSecret('');
    try {
      const picked = await pickAndValidateBackup();
      if (picked) {
        hapticLight();
        setPickedFile(picked);
      }
    } catch (err) {
      hapticError();
      setImportError(err instanceof Error ? err.message : 'File tidak valid.');
    }
  };

  const handleDecryptPreview = async () => {
    if (!pickedFile) return;
    if (!importSecret) {
      setImportError('Masukkan sandi atau PIN cadangan.');
      return;
    }
    setImportBusy(true);
    setImportError(null);
    try {
      const payload = await decryptBackupPreview(pickedFile.envelope, importSecret);
      hapticSuccess();
      setDecryptedPreview(payload);
    } catch (err) {
      hapticError();
      setImportError(err instanceof Error ? err.message : 'Sandi cadangan salah.');
    } finally {
      setImportBusy(false);
    }
  };

  const executeRestore = async (mode: 'merge' | 'replace') => {
    if (!decryptedPreview) return;
    setImportBusy(true);
    try {
      const stats = await restoreBackupData(decryptedPreview, mode);
      hapticSuccess();
      setPickedFile(null);
      setDecryptedPreview(null);
      setImportSecret('');
      showToast(`${stats.importedItems} data dipulihkan`);
    } catch {
      hapticError();
      setImportError('Gagal memulihkan data.');
    } finally {
      setImportBusy(false);
    }
  };

  const confirmReplace = () => {
    Alert.alert(
      'Timpa Semua Data?',
      'Seluruh kategori dan data yang saat ini ada di Laci akan diganti dengan isi file cadangan ini.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Timpa Semua',
          style: 'destructive',
          onPress: () => executeRestore('replace'),
        },
      ]
    );
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <View style={styles.navBar}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn} hitSlop={8}>
          <ArrowLeft size={21} color={theme.accent} strokeWidth={2.1} />
          <Text style={[styles.backText, { color: theme.accent }]}>Pengaturan</Text>
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 40 }}
        >
          <Text style={[styles.largeTitle, { color: theme.textPrimary }]}>
            Cadangan & Pulihkan
          </Text>

          <SectionHeader title="Ekspor File Terenkripsi (.laci)" />
          <GroupedCard>
            <View style={styles.summaryRow}>
              <View style={[styles.summaryIcon, { backgroundColor: theme.successSoft }]}>
                <ShieldCheck size={19} color={theme.success} strokeWidth={2} />
              </View>
              <View style={styles.summaryTextWrap}>
                <Text style={[styles.summaryTitle, { color: theme.textPrimary }]}>
                  {items.length} data  ·  {categories.length} kategori
                </Text>
                <Text style={[styles.summarySub, { color: theme.textSecondary }]}>
                  Dienkripsi AES-256-GCM — aman disimpan di penyimpanan lokal atau cloud.
                </Text>
              </View>
            </View>

            <HairlineDivider />

            <View style={styles.inputGroup}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                Sandi / PIN Cadangan
              </Text>
              <View style={styles.secretRow}>
                <TextInput
                  value={exportSecret}
                  onChangeText={(t) => {
                    setExportSecret(t);
                    if (exportError) setExportError(null);
                  }}
                  placeholder="Minimal 6 karakter (bisa pakai PIN Anda)"
                  placeholderTextColor={theme.textTertiary}
                  secureTextEntry={!showExportSecret}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[styles.input, styles.flex, { color: theme.textPrimary }]}
                />
                <Pressable
                  onPress={() => setShowExportSecret((s) => !s)}
                  hitSlop={8}
                  style={styles.eyeBtn}
                >
                  {showExportSecret ? (
                    <EyeOff size={18} color={theme.textSecondary} strokeWidth={1.9} />
                  ) : (
                    <Eye size={18} color={theme.textSecondary} strokeWidth={1.9} />
                  )}
                </Pressable>
              </View>
            </View>

            <HairlineDivider />

            <View style={styles.inputGroup}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                Konfirmasi Sandi Cadangan
              </Text>
              <TextInput
                value={exportConfirm}
                onChangeText={(t) => {
                  setExportConfirm(t);
                  if (exportError) setExportError(null);
                }}
                placeholder="Ulangi sandi cadangan"
                placeholderTextColor={theme.textTertiary}
                secureTextEntry={!showExportSecret}
                autoCapitalize="none"
                autoCorrect={false}
                style={[styles.input, { color: theme.textPrimary }]}
              />
            </View>

            <HairlineDivider />

            <Pressable
              onPress={handleExport}
              disabled={exporting}
              style={({ pressed }) => [
                styles.actionRow,
                pressed && { backgroundColor: theme.surfacePressed },
              ]}
            >
              {exporting ? (
                <ActivityIndicator size="small" color={theme.accent} />
              ) : (
                <>
                  <Download size={18} color={theme.accent} strokeWidth={2.1} />
                  <Text style={[styles.actionRowText, { color: theme.accent }]}>
                    Buat & Bagikan File .laci
                  </Text>
                </>
              )}
            </Pressable>
          </GroupedCard>

          {exportError ? (
            <Text style={[styles.errorText, { color: theme.destructive }]}>
              {exportError}
            </Text>
          ) : (
            <SectionFooter text="Ingat sandi cadangan yang Anda buat — sandi tersebut dibutuhkan untuk membuka file .laci di perangkat baru." />
          )}

          <SectionHeader title="Pulihkan dari File .laci" />
          <GroupedCard>
            <Pressable
              onPress={handlePickFile}
              disabled={importBusy}
              style={({ pressed }) => [
                styles.actionRow,
                pressed && { backgroundColor: theme.surfacePressed },
              ]}
            >
              <Upload size={18} color={theme.accent} strokeWidth={2.1} />
              <Text style={[styles.actionRowText, { color: theme.accent }]}>
                {pickedFile ? 'Ganti File Cadangan' : 'Pilih File Cadangan (.laci)'}
              </Text>
            </Pressable>

            {pickedFile ? (
              <>
                <HairlineDivider />
                <View style={styles.summaryRow}>
                  <View style={[styles.summaryIcon, { backgroundColor: theme.accentSoft }]}>
                    <FileCheck2 size={19} color={theme.accent} strokeWidth={2} />
                  </View>
                  <View style={styles.summaryTextWrap}>
                    <Text
                      numberOfLines={1}
                      style={[styles.summaryTitle, { color: theme.textPrimary }]}
                    >
                      {pickedFile.name}
                    </Text>
                    <Text style={[styles.summarySub, { color: theme.textSecondary }]}>
                      Dibuat {formatDateShort(Date.parse(pickedFile.envelope.exportedAt) || Date.now())}
                    </Text>
                  </View>
                </View>

                {!decryptedPreview ? (
                  <>
                    <HairlineDivider />
                    <View style={styles.inputGroup}>
                      <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                        Sandi / PIN Cadangan
                      </Text>
                      <View style={styles.secretRow}>
                        <TextInput
                          value={importSecret}
                          onChangeText={(t) => {
                            setImportSecret(t);
                            if (importError) setImportError(null);
                          }}
                          placeholder="Masukkan sandi untuk membuka file"
                          placeholderTextColor={theme.textTertiary}
                          secureTextEntry={!showImportSecret}
                          autoCapitalize="none"
                          autoCorrect={false}
                          style={[styles.input, styles.flex, { color: theme.textPrimary }]}
                        />
                        <Pressable
                          onPress={() => setShowImportSecret((s) => !s)}
                          hitSlop={8}
                          style={styles.eyeBtn}
                        >
                          {showImportSecret ? (
                            <EyeOff size={18} color={theme.textSecondary} strokeWidth={1.9} />
                          ) : (
                            <Eye size={18} color={theme.textSecondary} strokeWidth={1.9} />
                          )}
                        </Pressable>
                      </View>
                    </View>

                    <HairlineDivider />

                    <Pressable
                      onPress={handleDecryptPreview}
                      disabled={importBusy}
                      style={({ pressed }) => [
                        styles.actionRow,
                        pressed && { backgroundColor: theme.surfacePressed },
                      ]}
                    >
                      {importBusy ? (
                        <ActivityIndicator size="small" color={theme.accent} />
                      ) : (
                        <Text style={[styles.actionRowText, { color: theme.accent }]}>
                          Buka & Periksa Isi Cadangan
                        </Text>
                      )}
                    </Pressable>
                  </>
                ) : (
                  <>
                    <HairlineDivider />
                    <View style={styles.previewBox}>
                      <Text style={[styles.previewTitle, { color: theme.success }]}>
                        Cadangan berhasil dibuka
                      </Text>
                      <Text style={[styles.previewMeta, { color: theme.textPrimary }]}>
                        {decryptedPreview.items.length} data  ·  {decryptedPreview.categories.length} kategori
                      </Text>
                    </View>

                    <HairlineDivider />

                    <Pressable
                      onPress={() => executeRestore('merge')}
                      disabled={importBusy}
                      style={({ pressed }) => [
                        styles.actionRow,
                        pressed && { backgroundColor: theme.surfacePressed },
                      ]}
                    >
                      {importBusy ? (
                        <ActivityIndicator size="small" color={theme.accent} />
                      ) : (
                        <Text style={[styles.actionRowText, { color: theme.accent }]}>
                          Gabungkan ke Data Saat Ini
                        </Text>
                      )}
                    </Pressable>

                    <HairlineDivider />

                    <Pressable
                      onPress={confirmReplace}
                      disabled={importBusy}
                      style={({ pressed }) => [
                        styles.actionRow,
                        pressed && { backgroundColor: theme.surfacePressed },
                      ]}
                    >
                      <Text style={[styles.actionRowText, { color: theme.destructive }]}>
                        Timpa Semua Data Saat Ini
                      </Text>
                    </Pressable>
                  </>
                )}
              </>
            ) : null}
          </GroupedCard>

          {importError ? (
            <Text style={[styles.errorText, { color: theme.destructive }]}>
              {importError}
            </Text>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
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
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -0.6,
    paddingHorizontal: 18,
    paddingTop: 2,
    paddingBottom: 4,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  summaryIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  summaryTextWrap: {
    flex: 1,
  },
  summaryTitle: {
    fontSize: 15.5,
    fontWeight: '600',
  },
  summarySub: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  inputGroup: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 11,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  secretRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    fontSize: 16,
    paddingVertical: 4,
  },
  eyeBtn: {
    padding: 6,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  actionRowText: {
    fontSize: 16,
    fontWeight: '600',
  },
  previewBox: {
    paddingHorizontal: 16,
    paddingVertical: 13,
    alignItems: 'center',
  },
  previewTitle: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  previewMeta: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: 3,
  },
  errorText: {
    fontSize: 13,
    paddingHorizontal: 20,
    marginTop: 8,
  },
});
