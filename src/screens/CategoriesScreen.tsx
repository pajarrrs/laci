import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet } from '../components/BottomSheet';
import {
  CATEGORY_ICON_OPTIONS,
  CategoryBadge,
  renderCategoryGlyph,
} from '../components/CategoryIcon';
import {
  GroupedCard,
  GroupedRow,
  HairlineDivider,
  SectionFooter,
  SectionHeader,
} from '../components/GroupedCard';
import { useVault } from '../context/VaultContext';
import type { RootStackParamList } from '../navigation/types';
import { CATEGORY_COLOR_KEYS, getCategoryPalette } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import type { Category, CategoryColorKey, CategoryIconName } from '../types/vault';
import { hapticLight, hapticSelection, hapticSuccess } from '../utils/haptics';

type Props = NativeStackScreenProps<RootStackParamList, 'Categories'>;

export function CategoriesScreen({ navigation }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const {
    categories,
    items,
    addCategory,
    editCategory,
    removeCategory,
    showToast,
  } = useVault();

  const [sheetVisible, setSheetVisible] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<CategoryIconName>('folder');
  const [color, setColor] = useState<CategoryColorKey>('blue');
  const [isBankKind, setIsBankKind] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const countByCat = useMemo(() => {
    const map = new Map<string, number>();
    for (const it of items) {
      map.set(it.categoryId, (map.get(it.categoryId) ?? 0) + 1);
    }
    return map;
  }, [items]);

  const openCreate = () => {
    hapticLight();
    setEditing(null);
    setName('');
    setIcon('folder');
    setColor('blue');
    setIsBankKind(false);
    setError(null);
    setSheetVisible(true);
  };

  const openEdit = (cat: Category) => {
    hapticLight();
    setEditing(cat);
    setName(cat.name);
    setIcon(cat.icon);
    setColor(cat.color);
    setIsBankKind(cat.kind === 'bank');
    setError(null);
    setSheetVisible(true);
  };

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Nama kategori tidak boleh kosong');
      return;
    }
    const duplicate = categories.some(
      (c) =>
        c.id !== editing?.id && c.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setError('Nama kategori sudah dipakai');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await editCategory(editing.id, {
          name: trimmed,
          icon,
          color,
          kind: isBankKind ? 'bank' : 'general',
          isDefault: editing.isDefault,
        });
        hapticSuccess();
        showToast('Kategori diperbarui');
      } else {
        await addCategory({
          name: trimmed,
          icon,
          color,
          kind: isBankKind ? 'bank' : 'general',
        });
        hapticSuccess();
        showToast('Kategori ditambahkan');
      }
      setSheetVisible(false);
    } catch {
      setError('Gagal menyimpan kategori');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!editing || categories.length <= 1) return;
    const fallback = categories.find((c) => c.id !== editing.id);
    if (!fallback) return;

    const affectedCount = countByCat.get(editing.id) ?? 0;
    const msg =
      affectedCount > 0
        ? `${affectedCount} data dalam "${editing.name}" akan dipindahkan ke kategori "${fallback.name}".`
        : `Kategori "${editing.name}" akan dihapus.`;

    Alert.alert('Hapus Kategori?', msg, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          await removeCategory(editing.id, fallback.id);
          hapticSuccess();
          setSheetVisible(false);
          showToast('Kategori dihapus');
        },
      },
    ]);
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
        <Pressable onPress={openCreate} hitSlop={8} style={styles.addBtn}>
          <Plus size={22} color={theme.accent} strokeWidth={2.2} />
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 32 }}
      >
        <Text style={[styles.largeTitle, { color: theme.textPrimary }]}>Kategori</Text>

        <SectionHeader title="Daftar Kategori" />
        <GroupedCard>
          {categories.map((cat, idx) => {
            const count = countByCat.get(cat.id) ?? 0;
            const subtitleParts = [`${count} data`];
            if (cat.kind === 'bank') {
              subtitleParts.push('Rekening & Kartu');
            }
            return (
              <GroupedRow
                key={cat.id}
                title={cat.name}
                subtitle={subtitleParts.join('  ·  ')}
                left={<CategoryBadge icon={cat.icon} color={cat.color} size={36} />}
                showChevron
                onPress={() => openEdit(cat)}
                showDivider={idx < categories.length - 1}
                dividerInset={64}
              />
            );
          })}
        </GroupedCard>
        <SectionFooter text="Ketuk kategori untuk mengubah nama, ikon, warna, atau mengaktifkan kolom Nomor Rekening & Nomor Kartu." />
      </ScrollView>

      <BottomSheet
        visible={sheetVisible}
        title={editing ? 'Edit Kategori' : 'Kategori Baru'}
        onClose={() => setSheetVisible(false)}
        leftAction={
          <Pressable onPress={() => setSheetVisible(false)} hitSlop={8}>
            <Text style={[styles.sheetAction, { color: theme.accent }]}>Batal</Text>
          </Pressable>
        }
        rightAction={
          <Pressable onPress={handleSave} disabled={saving} hitSlop={8}>
            <Text
              style={[
                styles.sheetActionBold,
                { color: theme.accent, opacity: saving ? 0.45 : 1 },
              ]}
            >
              Simpan
            </Text>
          </Pressable>
        }
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.sheetScroll}
        >
          <GroupedCard>
            <View style={styles.inputRow}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Nama</Text>
              <TextInput
                value={name}
                onChangeText={(t) => {
                  setName(t);
                  if (error) setError(null);
                }}
                placeholder="Mis. E-Wallet, Investasi, Wi-Fi"
                placeholderTextColor={theme.textTertiary}
                maxLength={32}
                style={[styles.textInput, { color: theme.textPrimary }]}
              />
            </View>
            <HairlineDivider />
            <View style={styles.switchRow}>
              <View style={styles.switchTextWrap}>
                <Text style={[styles.switchTitle, { color: theme.textPrimary }]}>
                  Sertakan Bidang Bank
                </Text>
                <Text style={[styles.switchSub, { color: theme.textSecondary }]}>
                  Tampilkan Nomor Rekening & Nomor Kartu
                </Text>
              </View>
              <Switch
                value={isBankKind}
                onValueChange={(v) => {
                  hapticSelection();
                  setIsBankKind(v);
                }}
                trackColor={{ false: theme.separator, true: theme.accent }}
                thumbColor="#FFFFFF"
              />
            </View>
          </GroupedCard>

          {error ? (
            <Text style={[styles.errorText, { color: theme.destructive }]}>{error}</Text>
          ) : null}

          <Text style={[styles.pickerLabel, { color: theme.textSecondary }]}>WARNA</Text>
          <GroupedCard>
            <View style={styles.colorRow}>
              {CATEGORY_COLOR_KEYS.map((key) => {
                const pal = getCategoryPalette(key, theme.isDark);
                const active = color === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => {
                      hapticSelection();
                      setColor(key);
                    }}
                    style={[
                      styles.colorRing,
                      active && { borderColor: pal.fg, borderWidth: 2 },
                    ]}
                  >
                    <View style={[styles.colorDot, { backgroundColor: pal.fg }]} />
                  </Pressable>
                );
              })}
            </View>
          </GroupedCard>

          <Text style={[styles.pickerLabel, { color: theme.textSecondary }]}>IKON</Text>
          <GroupedCard>
            <View style={styles.iconGrid}>
              {CATEGORY_ICON_OPTIONS.map((opt) => {
                const pal = getCategoryPalette(color, theme.isDark);
                const active = icon === opt.name;
                return (
                  <Pressable
                    key={opt.name}
                    onPress={() => {
                      hapticSelection();
                      setIcon(opt.name);
                    }}
                    style={[
                      styles.iconCell,
                      {
                        backgroundColor: active ? pal.bg : 'transparent',
                        borderColor: active ? pal.fg : 'transparent',
                      },
                    ]}
                  >
                    {renderCategoryGlyph(
                      opt.name,
                      active ? pal.fg : theme.textSecondary,
                      20
                    )}
                  </Pressable>
                );
              })}
            </View>
          </GroupedCard>

          {editing && categories.length > 1 ? (
            <GroupedCard style={styles.deleteCard}>
              <Pressable
                onPress={handleDelete}
                style={({ pressed }) => [
                  styles.deleteRow,
                  pressed && { backgroundColor: theme.surfacePressed },
                ]}
              >
                <Trash2 size={17} color={theme.destructive} strokeWidth={2} />
                <Text style={[styles.deleteText, { color: theme.destructive }]}>
                  Hapus Kategori
                </Text>
              </Pressable>
            </GroupedCard>
          ) : null}
        </ScrollView>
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
  addBtn: {
    padding: 4,
  },
  largeTitle: {
    fontSize: 31,
    fontWeight: '700',
    letterSpacing: -0.6,
    paddingHorizontal: 18,
    paddingTop: 2,
    paddingBottom: 4,
  },
  sheetAction: {
    fontSize: 16,
  },
  sheetActionBold: {
    fontSize: 16,
    fontWeight: '600',
  },
  sheetScroll: {
    paddingTop: 16,
    paddingBottom: 20,
  },
  inputRow: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  textInput: {
    fontSize: 16.5,
    paddingVertical: 4,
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
  errorText: {
    fontSize: 13,
    paddingHorizontal: 20,
    marginTop: 8,
  },
  pickerLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.45,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 8,
  },
  colorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  colorRing: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 10,
    gap: 8,
  },
  iconCell: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  deleteCard: {
    marginTop: 22,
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
});
