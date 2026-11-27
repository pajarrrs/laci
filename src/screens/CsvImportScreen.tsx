import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  FileCheck2,
  FileSpreadsheet,
  Upload,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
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
import {
  CSV_TEMPLATE_HEADERS,
  analyzeCsvAgainstVault,
  type CsvParseSummary,
} from '../storage/csvParser';
import { useTheme } from '../theme/ThemeContext';
import { MONO_FONT } from '../utils/format';
import {
  hapticError,
  hapticLight,
  hapticSelection,
  hapticSuccess,
} from '../utils/haptics';

type Props = NativeStackScreenProps<RootStackParamList, 'CsvImport'>;

export function CsvImportScreen({ navigation }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const {
    categories,
    items,
    downloadCsvTemplate,
    pickAndParseCsv,
    commitCsvImport,
    showToast,
  } = useVault();

  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [picked, setPicked] = useState<{
    name: string;
    summary: CsvParseSummary;
  } | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [importing, setImporting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const analysis = useMemo(() => {
    if (!picked) return null;
    return analyzeCsvAgainstVault(picked.summary.rows, categories, items);
  }, [picked, categories, items]);

  const effectiveImportCount = useMemo(() => {
    if (!picked || !analysis) return 0;
    const total = picked.summary.rows.length;
    return skipDuplicates ? Math.max(0, total - analysis.duplicateCount) : total;
  }, [picked, analysis, skipDuplicates]);

  const handleDownloadTemplate = async () => {
    setErrorText(null);
    setDownloadingTemplate(true);
    try {
      await downloadCsvTemplate();
      hapticSuccess();
      showToast('Template CSV siap disimpan');
    } catch (err) {
      hapticError();
      setErrorText(
        err instanceof Error ? err.message : 'Gagal membuat template CSV.'
      );
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handlePickCsv = async () => {
    setErrorText(null);
    try {
      const result = await pickAndParseCsv();
      if (!result) return;
      hapticLight();
      setPicked(result);
    } catch (err) {
      hapticError();
      setPicked(null);
      setErrorText(err instanceof Error ? err.message : 'File CSV tidak valid.');
    }
  };

  const handleCommitImport = async () => {
    if (!picked || picked.summary.rows.length === 0) return;
    setImporting(true);
    setErrorText(null);
    try {
      const stats = await commitCsvImport(picked.summary.rows, { skipDuplicates });
      hapticSuccess();
      setPicked(null);
      const summaryParts = [`${stats.importedItems} data diimpor`];
      if (stats.skippedDuplicates > 0) {
        summaryParts.push(`${stats.skippedDuplicates} duplikat dilewati`);
      }
      showToast(summaryParts.join(' · '));
    } catch {
      hapticError();
      setErrorText('Gagal mengimpor data CSV. Coba lagi.');
    } finally {
      setImporting(false);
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
          <Text style={[styles.backText, { color: theme.accent }]}>Pengaturan</Text>
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 40 }}
      >
        <Text style={[styles.largeTitle, { color: theme.textPrimary }]}>
          Impor CSV
        </Text>

        <SectionHeader title="Template CSV" />
        <GroupedCard>
          <View style={styles.infoRow}>
            <View style={[styles.infoIcon, { backgroundColor: theme.accentSoft }]}>
              <FileSpreadsheet size={19} color={theme.accent} strokeWidth={2} />
            </View>
            <View style={styles.infoTextWrap}>
              <Text style={[styles.infoTitle, { color: theme.textPrimary }]}>
                Format Kolom Standar
              </Text>
              <Text
                style={[
                  styles.columnsCode,
                  { color: theme.textSecondary, fontFamily: MONO_FONT },
                ]}
              >
                {CSV_TEMPLATE_HEADERS.join(', ')}
              </Text>
              <Text style={[styles.infoSub, { color: theme.textSecondary }]}>
                Hanya kolom nama yang wajib. Kategori baru akan dibuat otomatis (dan
                otomatis bertipe Bank jika ada nomor rekening/kartu).
              </Text>
            </View>
          </View>

          <HairlineDivider />

          <Pressable
            onPress={handleDownloadTemplate}
            disabled={downloadingTemplate}
            style={({ pressed }) => [
              styles.actionRow,
              pressed && { backgroundColor: theme.surfacePressed },
            ]}
          >
            {downloadingTemplate ? (
              <ActivityIndicator size="small" color={theme.accent} />
            ) : (
              <>
                <Download size={18} color={theme.accent} strokeWidth={2.1} />
                <Text style={[styles.actionRowText, { color: theme.accent }]}>
                  Unduh / Bagikan Template CSV
                </Text>
              </>
            )}
          </Pressable>
        </GroupedCard>
        <SectionFooter text="Mendukung pemisah koma (,) maupun titik koma (;) dari Excel/Sheets. Untuk nomor kartu/rekening di Excel, beri spasi atau format teks agar angka tidak berubah." />

        <SectionHeader title="Unggah File CSV" />
        <GroupedCard>
          <Pressable
            onPress={handlePickCsv}
            disabled={importing}
            style={({ pressed }) => [
              styles.actionRow,
              pressed && { backgroundColor: theme.surfacePressed },
            ]}
          >
            <Upload size={18} color={theme.accent} strokeWidth={2.1} />
            <Text style={[styles.actionRowText, { color: theme.accent }]}>
              {picked ? 'Pilih File CSV Lain' : 'Pilih File CSV (.csv)'}
            </Text>
          </Pressable>

          {picked && analysis ? (
            <>
              <HairlineDivider />
              <View style={styles.infoRow}>
                <View style={[styles.infoIcon, { backgroundColor: theme.successSoft }]}>
                  <FileCheck2 size={19} color={theme.success} strokeWidth={2} />
                </View>
                <View style={styles.infoTextWrap}>
                  <Text
                    numberOfLines={1}
                    style={[styles.infoTitle, { color: theme.textPrimary }]}
                  >
                    {picked.name}
                  </Text>
                  <Text style={[styles.infoSub, { color: theme.textSecondary }]}>
                    {picked.summary.rows.length} baris valid ditemukan · Pemisah{' '}
                    {picked.summary.delimiter === ';' ? 'titik koma (;)' : 'koma (,)'}
                  </Text>
                </View>
              </View>

              {analysis.newCategoryNames.length > 0 ? (
                <>
                  <HairlineDivider />
                  <View style={styles.detailBlock}>
                    <Text style={[styles.detailLabel, { color: theme.textSecondary }]}>
                      Kategori baru yang akan dibuat ({analysis.newCategoryNames.length})
                    </Text>
                    <Text style={[styles.detailValue, { color: theme.textPrimary }]}>
                      {analysis.newCategoryNames.join(', ')}
                    </Text>
                  </View>
                </>
              ) : null}

              {picked.summary.skippedRows.length > 0 ? (
                <>
                  <HairlineDivider />
                  <View style={styles.detailBlock}>
                    <Text style={[styles.detailLabel, { color: theme.warning }]}>
                      {picked.summary.skippedRows.length} baris dilewati (tidak lengkap)
                    </Text>
                    <Text style={[styles.detailValue, { color: theme.textSecondary }]}>
                      {picked.summary.skippedRows
                        .slice(0, 3)
                        .map((s) => `Baris ${s.rowNumber}: ${s.reason}`)
                        .join(' · ')}
                      {picked.summary.skippedRows.length > 3 ? ' · ...' : ''}
                    </Text>
                  </View>
                </>
              ) : null}

              {picked.summary.scientificNotationCount > 0 ? (
                <>
                  <HairlineDivider />
                  <View style={styles.warnRow}>
                    <AlertTriangle size={16} color={theme.warning} strokeWidth={2} />
                    <Text style={[styles.warnText, { color: theme.warning }]}>
                      {picked.summary.scientificNotationCount} nomor rekening/kartu
                      terdeteksi berformat eksponensial Excel (E+). Periksa kembali di
                      Excel sebelum mengimpor.
                    </Text>
                  </View>
                </>
              ) : null}

              <HairlineDivider />

              <View style={styles.switchRow}>
                <View style={styles.switchTextWrap}>
                  <Text style={[styles.switchTitle, { color: theme.textPrimary }]}>
                    Lewati Data Duplikat
                  </Text>
                  <Text style={[styles.switchSub, { color: theme.textSecondary }]}>
                    {analysis.duplicateCount > 0
                      ? `${analysis.duplicateCount} baris sudah ada dengan nama & kategori sama`
                      : 'Tidak ada duplikat terdeteksi'}
                  </Text>
                </View>
                <Switch
                  value={skipDuplicates}
                  onValueChange={(v) => {
                    hapticSelection();
                    setSkipDuplicates(v);
                  }}
                  trackColor={{ false: theme.separator, true: theme.accent }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <HairlineDivider />

              <Pressable
                onPress={handleCommitImport}
                disabled={importing || effectiveImportCount === 0}
                style={({ pressed }) => [
                  styles.actionRow,
                  {
                    opacity: effectiveImportCount === 0 ? 0.45 : 1,
                  },
                  pressed && { backgroundColor: theme.surfacePressed },
                ]}
              >
                {importing ? (
                  <ActivityIndicator size="small" color={theme.accent} />
                ) : (
                  <Text style={[styles.actionRowText, { color: theme.accent }]}>
                    {effectiveImportCount > 0
                      ? `Impor ${effectiveImportCount} Data ke Laci`
                      : 'Tidak Ada Data Baru untuk Diimpor'}
                  </Text>
                )}
              </Pressable>
            </>
          ) : null}
        </GroupedCard>

        {errorText ? (
          <Text style={[styles.errorText, { color: theme.destructive }]}>{errorText}</Text>
        ) : (
          <SectionFooter text="Demi keamanan, segera hapus file .csv dari perangkat setelah selesai diimpor karena file CSV tidak terenkripsi. Semua data di dalam Laci tetap disimpan terenkripsi AES-256-GCM." />
        )}
      </ScrollView>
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
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  infoIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 1,
  },
  infoTextWrap: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 15.5,
    fontWeight: '600',
  },
  columnsCode: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 4,
  },
  infoSub: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  detailBlock: {
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  detailLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    marginBottom: 3,
  },
  detailValue: {
    fontSize: 14,
    lineHeight: 19.5,
  },
  warnRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  warnText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18.5,
    fontWeight: '500',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  switchTextWrap: {
    flex: 1,
    paddingRight: 12,
  },
  switchTitle: {
    fontSize: 15.5,
    fontWeight: '500',
  },
  switchSub: {
    fontSize: 12.5,
    marginTop: 2,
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
  errorText: {
    fontSize: 13,
    paddingHorizontal: 20,
    marginTop: 8,
  },
});
