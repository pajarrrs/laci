import { Check, Plus } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  CATEGORY_COLOR_KEYS,
  getCategoryPalette,
} from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import type {
  Category,
  CategoryColorKey,
  CategoryIconName,
  CategoryPayload,
} from '../types/vault';
import { hapticLight, hapticSelection, hapticSuccess } from '../utils/haptics';
import { BottomSheet } from './BottomSheet';
import {
  CATEGORY_ICON_OPTIONS,
  CategoryBadge,
  renderCategoryGlyph,
} from './CategoryIcon';
import { GroupedCard, HairlineDivider } from './GroupedCard';

export function CategoryPickerSheet({
  visible,
  categories,
  selectedCategoryId,
  onSelect,
  onCreateCategory,
  onClose,
}: {
  visible: boolean;
  categories: Category[];
  selectedCategoryId: string;
  onSelect: (categoryId: string) => void;
  onCreateCategory: (payload: CategoryPayload) => Promise<Category>;
  onClose: () => void;
}) {
  const theme = useTheme();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<CategoryIconName>('folder');
  const [color, setColor] = useState<CategoryColorKey>('blue');
  const [isBankKind, setIsBankKind] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      setCreating(false);
      setName('');
      setIcon('folder');
      setColor('blue');
      setIsBankKind(false);
      setError(null);
      setSaving(false);
    }
  }, [visible]);

  const handleSaveNew = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Nama kategori tidak boleh kosong');
      return;
    }
    const exists = categories.some(
      (c) => c.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      setError('Kategori dengan nama ini sudah ada');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const created = await onCreateCategory({
        name: trimmed,
        icon,
        color,
        kind: isBankKind ? 'bank' : 'general',
      });
      hapticSuccess();
      onSelect(created.id);
      onClose();
    } catch {
      setError('Gagal menambah kategori');
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      title={creating ? 'Kategori Baru' : 'Pilih Kategori'}
      onClose={onClose}
      leftAction={
        creating ? (
          <Pressable onPress={() => setCreating(false)} hitSlop={8}>
            <Text style={[styles.headerAction, { color: theme.accent }]}>Kembali</Text>
          </Pressable>
        ) : (
          <Pressable onPress={onClose} hitSlop={8}>
            <Text style={[styles.headerAction, { color: theme.accent }]}>Tutup</Text>
          </Pressable>
        )
      }
      rightAction={
        creating ? (
          <Pressable onPress={handleSaveNew} disabled={saving} hitSlop={8}>
            <Text
              style={[
                styles.headerActionBold,
                { color: theme.accent, opacity: saving ? 0.45 : 1 },
              ]}
            >
              Simpan
            </Text>
          </Pressable>
        ) : undefined
      }
    >
      {creating ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.createScroll}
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
                placeholder="Mis. E-Wallet, Kerja, Wi-Fi"
                placeholderTextColor={theme.textTertiary}
                autoFocus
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
                  if (v && icon === 'folder') {
                    setIcon('landmark');
                  }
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
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.listScroll}>
          <GroupedCard>
            {categories.map((cat, idx) => {
              const selected = cat.id === selectedCategoryId;
              return (
                <View key={cat.id}>
                  <Pressable
                    onPress={() => {
                      hapticSelection();
                      onSelect(cat.id);
                      onClose();
                    }}
                    style={({ pressed }) => [
                      styles.catRow,
                      pressed && { backgroundColor: theme.surfacePressed },
                    ]}
                  >
                    <CategoryBadge icon={cat.icon} color={cat.color} size={34} />
                    <View style={styles.catTextWrap}>
                      <Text style={[styles.catName, { color: theme.textPrimary }]}>
                        {cat.name}
                      </Text>
                      {cat.kind === 'bank' ? (
                        <Text style={[styles.catMeta, { color: theme.textSecondary }]}>
                          No. Rekening & Kartu
                        </Text>
                      ) : null}
                    </View>
                    {selected ? (
                      <Check size={20} color={theme.accent} strokeWidth={2.4} />
                    ) : null}
                  </Pressable>
                  {idx < categories.length - 1 ? <HairlineDivider inset={62} /> : null}
                </View>
              );
            })}
          </GroupedCard>

          <GroupedCard style={styles.addBtnCard}>
            <Pressable
              onPress={() => {
                hapticLight();
                setCreating(true);
              }}
              style={({ pressed }) => [
                styles.addRow,
                pressed && { backgroundColor: theme.surfacePressed },
              ]}
            >
              <View style={[styles.addIconCircle, { backgroundColor: theme.accentSoft }]}>
                <Plus size={18} color={theme.accent} strokeWidth={2.3} />
              </View>
              <Text style={[styles.addRowText, { color: theme.accent }]}>
                Tambah Kategori Baru
              </Text>
            </Pressable>
          </GroupedCard>
        </ScrollView>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  headerAction: {
    fontSize: 16,
    fontWeight: '400',
  },
  headerActionBold: {
    fontSize: 16,
    fontWeight: '600',
  },
  listScroll: {
    paddingTop: 14,
    paddingBottom: 12,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  catTextWrap: {
    flex: 1,
    marginLeft: 12,
  },
  catName: {
    fontSize: 16,
    fontWeight: '500',
  },
  catMeta: {
    fontSize: 12.5,
    marginTop: 1,
  },
  addBtnCard: {
    marginTop: 14,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  addIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addRowText: {
    fontSize: 16,
    fontWeight: '600',
  },
  createScroll: {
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
});
