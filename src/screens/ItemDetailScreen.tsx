import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  ArrowLeft,
  Copy,
  Eye,
  EyeOff,
  Pin,
  Trash2,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { CategoryBadge } from '../components/CategoryIcon';
import { GroupedCard, HairlineDivider, SectionHeader } from '../components/GroupedCard';
import { useVault } from '../context/VaultContext';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme/ThemeContext';
import {
  MONO_FONT,
  digitsOnly,
  formatCardNumberInput,
  formatDateShort,
  maskCardNumber,
  maskPassword,
} from '../utils/format';
import { hapticLight, hapticSuccess } from '../utils/haptics';

type Props = NativeStackScreenProps<RootStackParamList, 'ItemDetail'>;

function CopyableFieldRow({
  label,
  displayValue,
  rawCopyValue,
  copyLabel,
  mono = false,
  masked = false,
  revealed = false,
  onToggleReveal,
  onCopy,
  showDivider = false,
}: {
  label: string;
  displayValue: string;
  rawCopyValue: string;
  copyLabel: string;
  mono?: boolean;
  masked?: boolean;
  revealed?: boolean;
  onToggleReveal?: () => void;
  onCopy: (val: string, label: string) => void;
  showDivider?: boolean;
}) {
  const theme = useTheme();

  return (
    <View>
      <Pressable
        onPress={() => onCopy(rawCopyValue, copyLabel)}
        style={({ pressed }) => [
          styles.fieldRow,
          pressed && { backgroundColor: theme.surfacePressed },
        ]}
      >
        <View style={styles.fieldTextWrap}>
          <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>{label}</Text>
          <Text
            selectable={!masked || revealed}
            style={[
              styles.fieldValue,
              {
                color: theme.textPrimary,
                fontFamily: mono ? MONO_FONT : undefined,
                letterSpacing: mono ? 0.5 : -0.1,
              },
            ]}
          >
            {displayValue}
          </Text>
        </View>
        <View style={styles.fieldActions}>
          {masked && onToggleReveal ? (
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                hapticLight();
                onToggleReveal();
              }}
              hitSlop={10}
              accessibilityLabel={revealed ? `Sembunyikan ${label}` : `Tampilkan ${label}`}
              style={({ pressed }) => [
                styles.smallActionBtn,
                { backgroundColor: theme.searchBg, opacity: pressed ? 0.65 : 1 },
              ]}
            >
              {revealed ? (
                <EyeOff size={16} color={theme.textSecondary} strokeWidth={2} />
              ) : (
                <Eye size={16} color={theme.textSecondary} strokeWidth={2} />
              )}
            </Pressable>
          ) : null}
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onCopy(rawCopyValue, copyLabel);
            }}
            hitSlop={10}
            accessibilityLabel={`Salin ${label}`}
            style={({ pressed }) => [
              styles.smallActionBtn,
              { backgroundColor: theme.accentSoft, opacity: pressed ? 0.65 : 1 },
            ]}
          >
            <Copy size={15.5} color={theme.accent} strokeWidth={2} />
          </Pressable>
        </View>
      </Pressable>
      {showDivider ? <HairlineDivider inset={16} /> : null}
    </View>
  );
}

export function ItemDetailScreen({ navigation, route }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { items, categories, copyToClipboard, togglePinItem, removeItem, showToast } =
    useVault();

  const [showPassword, setShowPassword] = useState(false);
  const [showCardNumber, setShowCardNumber] = useState(false);

  const item = useMemo(
    () => items.find((it) => it.id === route.params.itemId),
    [items, route.params.itemId]
  );

  const category = useMemo(
    () => categories.find((c) => c.id === item?.categoryId),
    [categories, item?.categoryId]
  );

  if (!item) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={styles.navBar}>
          <Pressable onPress={() => navigation.goBack()} style={styles.backBtn} hitSlop={8}>
            <ArrowLeft size={22} color={theme.accent} strokeWidth={2} />
            <Text style={[styles.backText, { color: theme.accent }]}>Laci</Text>
          </Pressable>
        </View>
        <View style={styles.missingWrap}>
          <Text style={[styles.missingText, { color: theme.textSecondary }]}>
            Data tidak ditemukan.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const hasBankBlock = Boolean(item.accountNumber || item.cardNumber);
  const hasCredentialBlock = Boolean(item.username || item.password);
  const hasNotes = Boolean(item.notes);
  const hasAnyDetail = hasBankBlock || hasCredentialBlock || hasNotes;

  const handleCopy = (val: string, label: string, isSensitive = true) => {
    copyToClipboard(val, label, isSensitive);
  };

  const confirmDelete = () => {
    Alert.alert(
      'Hapus Data?',
      `"${item.title}" akan dihapus permanen dari perangkat ini.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            await removeItem(item.id);
            hapticSuccess();
            showToast('Data dihapus');
            navigation.goBack();
          },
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
        <Pressable
          onPress={() => navigation.goBack()}
          style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.55 }]}
          hitSlop={8}
        >
          <ArrowLeft size={21} color={theme.accent} strokeWidth={2.1} />
          <Text style={[styles.backText, { color: theme.accent }]}>Laci</Text>
        </Pressable>

        <View style={styles.navRight}>
          <Pressable
            onPress={() => togglePinItem(item.id)}
            hitSlop={8}
            accessibilityLabel={item.isPinned ? 'Lepas sematan' : 'Sematkan'}
            style={({ pressed }) => [
              styles.pinBtn,
              {
                backgroundColor: item.isPinned ? theme.accentSoft : 'transparent',
                opacity: pressed ? 0.6 : 1,
              },
            ]}
          >
            <Pin
              size={18}
              color={item.isPinned ? theme.accent : theme.textSecondary}
              strokeWidth={2}
            />
          </Pressable>
          <Pressable
            onPress={() => {
              hapticLight();
              navigation.navigate('ItemForm', { itemId: item.id });
            }}
            hitSlop={8}
            style={({ pressed }) => [pressed && { opacity: 0.55 }]}
          >
            <Text style={[styles.editText, { color: theme.accent }]}>Edit</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 32 }}
      >
        <View style={styles.heroBlock}>
          <CategoryBadge
            icon={category?.icon ?? 'folder'}
            color={category?.color ?? 'slate'}
            size={54}
          />
          <View style={styles.heroTextWrap}>
            <Text style={[styles.heroTitle, { color: theme.textPrimary }]}>
              {item.title}
            </Text>
            <Text style={[styles.heroMeta, { color: theme.textSecondary }]}>
              {category?.name ?? 'Umum'}  ·  Diperbarui {formatDateShort(item.updatedAt)}
            </Text>
          </View>
        </View>

        {hasBankBlock ? (
          <>
            <SectionHeader title="Informasi Bank" />
            <GroupedCard>
              {item.accountNumber ? (
                <CopyableFieldRow
                  label="Nomor Rekening"
                  displayValue={item.accountNumber}
                  rawCopyValue={digitsOnly(item.accountNumber) || item.accountNumber}
                  copyLabel="Nomor rekening"
                  mono
                  onCopy={(val, label) => handleCopy(val, label, false)}
                  showDivider={Boolean(item.cardNumber)}
                />
              ) : null}
              {item.cardNumber ? (
                <CopyableFieldRow
                  label="Nomor Kartu"
                  displayValue={
                    showCardNumber
                      ? formatCardNumberInput(item.cardNumber)
                      : maskCardNumber(item.cardNumber)
                  }
                  rawCopyValue={digitsOnly(item.cardNumber) || item.cardNumber}
                  copyLabel="Nomor kartu"
                  mono
                  masked
                  revealed={showCardNumber}
                  onToggleReveal={() => setShowCardNumber((s) => !s)}
                  onCopy={(val, label) => handleCopy(val, label, true)}
                />
              ) : null}
            </GroupedCard>
          </>
        ) : null}

        {hasCredentialBlock ? (
          <>
            <SectionHeader title="Kredensial" />
            <GroupedCard>
              {item.username ? (
                <CopyableFieldRow
                  label={category?.kind === 'bank' ? 'User ID / Email' : 'Username / Email'}
                  displayValue={item.username}
                  rawCopyValue={item.username}
                  copyLabel="Username"
                  onCopy={(val, label) => handleCopy(val, label, false)}
                  showDivider={Boolean(item.password)}
                />
              ) : null}
              {item.password ? (
                <CopyableFieldRow
                  label={category?.kind === 'bank' ? 'PIN / Password' : 'Password'}
                  displayValue={
                    showPassword ? item.password : maskPassword(item.password.length)
                  }
                  rawCopyValue={item.password}
                  copyLabel="Password"
                  mono
                  masked
                  revealed={showPassword}
                  onToggleReveal={() => setShowPassword((s) => !s)}
                  onCopy={(val, label) => handleCopy(val, label, true)}
                />
              ) : null}
            </GroupedCard>
          </>
        ) : null}

        {hasNotes ? (
          <>
            <SectionHeader
              title="Catatan"
              right={
                <Pressable
                  onPress={() => handleCopy(item.notes!, 'Catatan', false)}
                  hitSlop={8}
                >
                  <Text style={[styles.copyNoteLink, { color: theme.accent }]}>Salin</Text>
                </Pressable>
              }
            />
            <GroupedCard>
              <View style={styles.notesWrap}>
                <Text selectable style={[styles.notesText, { color: theme.textPrimary }]}>
                  {item.notes}
                </Text>
              </View>
            </GroupedCard>
          </>
        ) : null}

        {!hasAnyDetail ? (
          <GroupedCard style={styles.emptyDetailCard}>
            <View style={styles.emptyDetailInner}>
              <Text style={[styles.emptyDetailText, { color: theme.textSecondary }]}>
                Belum ada detail tambahan. Ketuk Edit untuk menambahkan catatan atau
                informasi lainnya.
              </Text>
            </View>
          </GroupedCard>
        ) : null}

        <GroupedCard style={styles.deleteCard}>
          <Pressable
            onPress={confirmDelete}
            style={({ pressed }) => [
              styles.deleteRow,
              pressed && { backgroundColor: theme.surfacePressed },
            ]}
          >
            <Trash2 size={17} color={theme.destructive} strokeWidth={2} />
            <Text style={[styles.deleteText, { color: theme.destructive }]}>
              Hapus Data
            </Text>
          </Pressable>
        </GroupedCard>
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
    justifyContent: 'space-between',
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
  navRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  pinBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editText: {
    fontSize: 16.5,
    fontWeight: '600',
  },
  heroBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 6,
  },
  heroTextWrap: {
    flex: 1,
    marginLeft: 14,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  heroMeta: {
    fontSize: 13.5,
    marginTop: 3,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  fieldTextWrap: {
    flex: 1,
    paddingRight: 10,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '500',
    marginBottom: 4,
  },
  fieldValue: {
    fontSize: 16,
    fontWeight: '500',
  },
  fieldActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  smallActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyNoteLink: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  notesWrap: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  notesText: {
    fontSize: 15.5,
    lineHeight: 23,
  },
  emptyDetailCard: {
    marginTop: 20,
  },
  emptyDetailInner: {
    padding: 18,
  },
  emptyDetailText: {
    fontSize: 14.5,
    lineHeight: 20.5,
  },
  deleteCard: {
    marginTop: 28,
  },
  deleteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  deleteText: {
    fontSize: 16,
    fontWeight: '600',
  },
  missingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  missingText: {
    fontSize: 15,
  },
});
