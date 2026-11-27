import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ChevronDown, Eye, EyeOff, RefreshCw } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { CategoryBadge } from '../components/CategoryIcon';
import { CategoryPickerSheet } from '../components/CategoryPickerSheet';
import {
  GroupedCard,
  HairlineDivider,
  SectionFooter,
  SectionHeader,
} from '../components/GroupedCard';
import { useVault } from '../context/VaultContext';
import { generateStrongPassword } from '../crypto/vaultCrypto';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme/ThemeContext';
import { MONO_FONT, formatCardNumberInput } from '../utils/format';
import { hapticLight, hapticSelection, hapticSuccess } from '../utils/haptics';

type Props = NativeStackScreenProps<RootStackParamList, 'ItemForm'>;

export function ItemFormScreen({ navigation, route }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { categories, items, addItem, editItem, addCategory, showToast } = useVault();

  const editingItem = useMemo(
    () =>
      route.params?.itemId
        ? items.find((it) => it.id === route.params.itemId)
        : undefined,
    [items, route.params?.itemId]
  );

  const defaultCategoryId =
    editingItem?.categoryId ??
    route.params?.initialCategoryId ??
    categories[0]?.id ??
    '';

  const [categoryId, setCategoryId] = useState(defaultCategoryId);
  const [title, setTitle] = useState(editingItem?.title ?? '');
  const [accountNumber, setAccountNumber] = useState(editingItem?.accountNumber ?? '');
  const [cardNumber, setCardNumber] = useState(
    editingItem?.cardNumber ? formatCardNumberInput(editingItem.cardNumber) : ''
  );
  const [username, setUsername] = useState(editingItem?.username ?? '');
  const [password, setPassword] = useState(editingItem?.password ?? '');
  const [notes, setNotes] = useState(editingItem?.notes ?? '');
  const [isPinned, setIsPinned] = useState(editingItem?.isPinned ?? false);
  const [showPassword, setShowPassword] = useState(false);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) ?? categories[0],
    [categories, categoryId]
  );

  const isBankCategory = selectedCategory?.kind === 'bank';

  const titlePlaceholder = useMemo(() => {
    if (!selectedCategory) return 'Mis. Catatan Pribadi';
    if (selectedCategory.kind === 'bank') return 'Mis. BCA Tabungan, Mandiri';
    const lower = selectedCategory.name.toLowerCase();
    if (lower.includes('google')) return 'Mis. Gmail Utama, Akun Kerja';
    if (lower.includes('akun')) return 'Mis. Instagram, Tokopedia';
    return 'Mis. Wi-Fi Rumah, NPWP, Catatan';
  }, [selectedCategory]);

  const handleSave = async () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setErrorText('Nama tidak boleh kosong');
      return;
    }
    const targetCategoryId = selectedCategory?.id;
    if (!targetCategoryId) {
      setErrorText('Pilih kategori terlebih dahulu');
      return;
    }

    setSaving(true);
    setErrorText(null);
    try {
      const payload = {
        categoryId: targetCategoryId,
        title: trimmedTitle,
        username,
        password,
        accountNumber: isBankCategory || accountNumber.trim() ? accountNumber : undefined,
        cardNumber: isBankCategory || cardNumber.trim() ? cardNumber : undefined,
        notes,
        isPinned,
      };

      if (editingItem) {
        await editItem(editingItem.id, payload);
        hapticSuccess();
        showToast('Perubahan disimpan');
      } else {
        await addItem(payload);
        hapticSuccess();
        showToast('Tersimpan di Laci');
      }
      navigation.goBack();
    } catch {
      setErrorText('Gagal menyimpan data. Coba lagi.');
      setSaving(false);
    }
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <View style={[styles.header, { borderBottomColor: theme.separator }]}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={8} style={styles.headerSide}>
          <Text style={[styles.headerAction, { color: theme.accent }]}>Batal</Text>
        </Pressable>
        <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>
          {editingItem ? 'Edit Data' : 'Data Baru'}
        </Text>
        <Pressable
          onPress={handleSave}
          disabled={saving}
          hitSlop={8}
          style={[styles.headerSide, styles.headerSideRight]}
        >
          <Text
            style={[
              styles.headerActionBold,
              { color: theme.accent, opacity: saving ? 0.45 : 1 },
            ]}
          >
            Simpan
          </Text>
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
          <SectionHeader title="Dasar" />
          <GroupedCard>
            <Pressable
              onPress={() => {
                hapticLight();
                setPickerVisible(true);
              }}
              style={({ pressed }) => [
                styles.categorySelector,
                pressed && { backgroundColor: theme.surfacePressed },
              ]}
            >
              <Text style={[styles.inlineLabel, { color: theme.textSecondary }]}>
                Kategori
              </Text>
              <View style={styles.categoryValueWrap}>
                {selectedCategory ? (
                  <>
                    <CategoryBadge
                      icon={selectedCategory.icon}
                      color={selectedCategory.color}
                      size={26}
                    />
                    <Text
                      numberOfLines={1}
                      style={[styles.categoryValueText, { color: theme.textPrimary }]}
                    >
                      {selectedCategory.name}
                    </Text>
                  </>
                ) : (
                  <Text style={[styles.categoryValueText, { color: theme.textTertiary }]}>
                    Pilih kategori
                  </Text>
                )}
                <ChevronDown size={17} color={theme.textTertiary} strokeWidth={2} />
              </View>
            </Pressable>

            <HairlineDivider />

            <View style={styles.inputGroup}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Nama</Text>
              <TextInput
                value={title}
                onChangeText={(t) => {
                  setTitle(t);
                  if (errorText) setErrorText(null);
                }}
                placeholder={titlePlaceholder}
                placeholderTextColor={theme.textTertiary}
                autoFocus={!editingItem}
                returnKeyType="next"
                style={[styles.input, { color: theme.textPrimary }]}
              />
            </View>
          </GroupedCard>

          {errorText ? (
            <Text style={[styles.errorText, { color: theme.destructive }]}>{errorText}</Text>
          ) : null}

          {isBankCategory ? (
            <>
              <SectionHeader title="Informasi Bank" />
              <GroupedCard>
                <View style={styles.inputGroup}>
                  <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                    Nomor Rekening
                  </Text>
                  <TextInput
                    value={accountNumber}
                    onChangeText={setAccountNumber}
                    placeholder="Opsional, mis. 1234567890"
                    placeholderTextColor={theme.textTertiary}
                    keyboardType="number-pad"
                    style={[
                      styles.input,
                      styles.monoInput,
                      { color: theme.textPrimary },
                    ]}
                  />
                </View>

                <HairlineDivider />

                <View style={styles.inputGroup}>
                  <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                    Nomor Kartu
                  </Text>
                  <TextInput
                    value={cardNumber}
                    onChangeText={(t) => setCardNumber(formatCardNumberInput(t))}
                    placeholder="Opsional, 16 digit kartu"
                    placeholderTextColor={theme.textTertiary}
                    keyboardType="number-pad"
                    maxLength={23}
                    style={[
                      styles.input,
                      styles.monoInput,
                      { color: theme.textPrimary },
                    ]}
                  />
                </View>
              </GroupedCard>
            </>
          ) : null}

          <SectionHeader title="Kredensial (Opsional)" />
          <GroupedCard>
            <View style={styles.inputGroup}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                {isBankCategory ? 'User ID / Email' : 'Username / Email'}
              </Text>
              <TextInput
                value={username}
                onChangeText={setUsername}
                placeholder="Opsional"
                placeholderTextColor={theme.textTertiary}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                style={[styles.input, { color: theme.textPrimary }]}
              />
            </View>

            <HairlineDivider />

            <View style={styles.inputGroup}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                {isBankCategory ? 'PIN / Password' : 'Password'}
              </Text>
              <View style={styles.passwordRow}>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Opsional"
                  placeholderTextColor={theme.textTertiary}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[
                    styles.input,
                    styles.passwordInput,
                    password.length > 0 && showPassword ? styles.monoInput : undefined,
                    { color: theme.textPrimary },
                  ]}
                />
                <Pressable
                  onPress={() => {
                    hapticLight();
                    setShowPassword((s) => !s);
                  }}
                  hitSlop={8}
                  accessibilityLabel="Tampilkan atau sembunyikan password"
                  style={styles.inlineIconBtn}
                >
                  {showPassword ? (
                    <EyeOff size={18} color={theme.textSecondary} strokeWidth={1.9} />
                  ) : (
                    <Eye size={18} color={theme.textSecondary} strokeWidth={1.9} />
                  )}
                </Pressable>
                <Pressable
                  onPress={() => {
                    hapticLight();
                    setPassword(generateStrongPassword(16));
                    setShowPassword(true);
                  }}
                  hitSlop={8}
                  accessibilityLabel="Buat password acak"
                  style={[styles.genPill, { backgroundColor: theme.accentSoft }]}
                >
                  <RefreshCw size={14} color={theme.accent} strokeWidth={2.2} />
                  <Text style={[styles.genPillText, { color: theme.accent }]}>Acak</Text>
                </Pressable>
              </View>
            </View>
          </GroupedCard>
          <SectionFooter text="Semua kolom kredensial bersifat opsional — kosongkan jika hanya ingin menyimpan catatan." />

          <SectionHeader title="Catatan" />
          <GroupedCard>
            <View style={styles.notesInputWrap}>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder="Tulis catatan pribadi, cabang bank, kode pemulihan, atau detail penting lainnya..."
                placeholderTextColor={theme.textTertiary}
                multiline
                textAlignVertical="top"
                style={[styles.notesInput, { color: theme.textPrimary }]}
              />
            </View>
          </GroupedCard>

          <GroupedCard style={styles.pinCard}>
            <View style={styles.switchRow}>
              <Text style={[styles.switchLabel, { color: theme.textPrimary }]}>
                Sematkan di Atas
              </Text>
              <Switch
                value={isPinned}
                onValueChange={(v) => {
                  hapticSelection();
                  setIsPinned(v);
                }}
                trackColor={{ false: theme.separator, true: theme.accent }}
                thumbColor="#FFFFFF"
              />
            </View>
          </GroupedCard>
        </ScrollView>
      </KeyboardAvoidingView>

      <CategoryPickerSheet
        visible={pickerVisible}
        categories={categories}
        selectedCategoryId={selectedCategory?.id ?? ''}
        onSelect={(id) => setCategoryId(id)}
        onCreateCategory={addCategory}
        onClose={() => setPickerVisible(false)}
      />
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerSide: {
    minWidth: 68,
  },
  headerSideRight: {
    alignItems: 'flex-end',
  },
  headerTitle: {
    fontSize: 16.5,
    fontWeight: '600',
    letterSpacing: -0.25,
  },
  headerAction: {
    fontSize: 16,
  },
  headerActionBold: {
    fontSize: 16,
    fontWeight: '600',
  },
  categorySelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  inlineLabel: {
    fontSize: 15.5,
    fontWeight: '500',
  },
  categoryValueWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: '64%',
  },
  categoryValueText: {
    fontSize: 15.5,
    fontWeight: '600',
    flexShrink: 1,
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
  input: {
    fontSize: 16,
    paddingVertical: 4,
  },
  monoInput: {
    fontFamily: MONO_FONT,
    letterSpacing: 0.4,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  passwordInput: {
    flex: 1,
  },
  inlineIconBtn: {
    padding: 6,
  },
  genPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  genPillText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  errorText: {
    fontSize: 13,
    paddingHorizontal: 20,
    marginTop: 8,
  },
  notesInputWrap: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  notesInput: {
    fontSize: 15.5,
    lineHeight: 22.5,
    minHeight: 130,
  },
  pinCard: {
    marginTop: 22,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  switchLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
});
