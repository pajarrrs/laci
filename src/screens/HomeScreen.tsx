import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  ChevronRight,
  Lock,
  Pin,
  Plus,
  Search,
  Settings,
  X,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { CategoryBadge } from '../components/CategoryIcon';
import { GroupedCard, HairlineDivider, SectionHeader } from '../components/GroupedCard';
import { useVault } from '../context/VaultContext';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme/ThemeContext';
import type { Category, VaultItem } from '../types/vault';
import { digitsOnly, maskAccountPreview } from '../utils/format';
import { hapticLight, hapticSelection } from '../utils/haptics';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

function buildItemSubtitle(item: VaultItem, category?: Category): string {
  if (category?.kind === 'bank') {
    if (item.accountNumber) {
      return `Rek. ${maskAccountPreview(item.accountNumber)}`;
    }
    if (item.cardNumber) {
      return `Kartu ${maskAccountPreview(item.cardNumber)}`;
    }
  }
  if (item.username) {
    return item.username;
  }
  if (item.notes) {
    const firstLine = item.notes.split('\n')[0].trim();
    if (firstLine) return firstLine;
  }
  return category?.name ?? 'Catatan';
}

export function HomeScreen({ navigation }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { categories, items, lockVault } = useVault();

  const [query, setQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const c of categories) {
      map.set(c.id, c);
    }
    return map;
  }, [categories]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qDigits = digitsOnly(q);

    return items.filter((item) => {
      if (selectedCategoryId && item.categoryId !== selectedCategoryId) {
        return false;
      }
      if (!q) return true;
      const cat = categoryMap.get(item.categoryId);
      if (item.title.toLowerCase().includes(q)) return true;
      if (cat && cat.name.toLowerCase().includes(q)) return true;
      if (item.username?.toLowerCase().includes(q)) return true;
      if (item.notes?.toLowerCase().includes(q)) return true;
      if (qDigits.length >= 2) {
        if (item.accountNumber && digitsOnly(item.accountNumber).includes(qDigits)) {
          return true;
        }
        if (item.cardNumber && digitsOnly(item.cardNumber).includes(qDigits)) {
          return true;
        }
      }
      return false;
    });
  }, [items, query, selectedCategoryId, categoryMap]);

  const pinnedItems = useMemo(
    () => filteredItems.filter((it) => it.isPinned),
    [filteredItems]
  );
  const regularItems = useMemo(
    () => filteredItems.filter((it) => !it.isPinned),
    [filteredItems]
  );

  const renderItemRow = (item: VaultItem, isLast: boolean) => {
    const cat = categoryMap.get(item.categoryId);
    const subtitle = buildItemSubtitle(item, cat);

    return (
      <View key={item.id}>
        <Pressable
          onPress={() => {
            hapticLight();
            navigation.navigate('ItemDetail', { itemId: item.id });
          }}
          style={({ pressed }) => [
            styles.itemRow,
            pressed && { backgroundColor: theme.surfacePressed },
          ]}
        >
          <CategoryBadge
            icon={cat?.icon ?? 'folder'}
            color={cat?.color ?? 'slate'}
            size={38}
          />
          <View style={styles.itemBody}>
            <View style={styles.itemTitleRow}>
              <Text
                numberOfLines={1}
                style={[styles.itemTitle, { color: theme.textPrimary }]}
              >
                {item.title}
              </Text>
              {item.isPinned ? (
                <Pin
                  size={12.5}
                  color={theme.textTertiary}
                  strokeWidth={2}
                  style={styles.pinGlyph}
                />
              ) : null}
            </View>
            <Text
              numberOfLines={1}
              style={[styles.itemSubtitle, { color: theme.textSecondary }]}
            >
              {subtitle}
            </Text>
          </View>
          <ChevronRight size={18} color={theme.textTertiary} strokeWidth={2} />
        </Pressable>
        {!isLast ? <HairlineDivider inset={68} /> : null}
      </View>
    );
  };

  const hasActiveFilter = query.trim().length > 0 || selectedCategoryId !== null;

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <View style={styles.topBar}>
        <View style={styles.topBarSpacer} />
        <View style={styles.topActions}>
          <Pressable
            onPress={() => {
              hapticLight();
              lockVault();
            }}
            hitSlop={8}
            accessibilityLabel="Kunci Laci"
            style={({ pressed }) => [
              styles.iconBtn,
              { backgroundColor: theme.surface, opacity: pressed ? 0.65 : 1 },
            ]}
          >
            <Lock size={18} color={theme.textPrimary} strokeWidth={1.9} />
          </Pressable>
          <Pressable
            onPress={() => {
              hapticLight();
              navigation.navigate('Settings');
            }}
            hitSlop={8}
            accessibilityLabel="Pengaturan"
            style={({ pressed }) => [
              styles.iconBtn,
              { backgroundColor: theme.surface, opacity: pressed ? 0.65 : 1 },
            ]}
          >
            <Settings size={18} color={theme.textPrimary} strokeWidth={1.9} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 92 }}
      >
        <View style={styles.titleBlock}>
          <Text style={[styles.largeTitle, { color: theme.textPrimary }]}>Laci</Text>
          {items.length > 0 ? (
            <Text style={[styles.countText, { color: theme.textSecondary }]}>
              {items.length} data tersimpan
            </Text>
          ) : null}
        </View>

        <View style={styles.searchWrap}>
          <View style={[styles.searchBox, { backgroundColor: theme.searchBg }]}>
            <Search size={17} color={theme.textTertiary} strokeWidth={2} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Cari nama, rekening, catatan..."
              placeholderTextColor={theme.textTertiary}
              returnKeyType="search"
              autoCorrect={false}
              style={[styles.searchInput, { color: theme.textPrimary }]}
            />
            {query.length > 0 ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <View style={[styles.clearCircle, { backgroundColor: theme.textTertiary }]}>
                  <X size={11} color={theme.surface} strokeWidth={2.8} />
                </View>
              </Pressable>
            ) : null}
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsContent}
          style={styles.chipsScroll}
        >
          <Pressable
            onPress={() => {
              hapticSelection();
              setSelectedCategoryId(null);
            }}
            style={[
              styles.chip,
              {
                backgroundColor:
                  selectedCategoryId === null ? theme.textPrimary : theme.surface,
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                {
                  color:
                    selectedCategoryId === null
                      ? theme.isDark
                        ? '#000000'
                        : '#FFFFFF'
                      : theme.textPrimary,
                },
              ]}
            >
              Semua
            </Text>
          </Pressable>

          {categories.map((cat) => {
            const active = selectedCategoryId === cat.id;
            return (
              <Pressable
                key={cat.id}
                onPress={() => {
                  hapticSelection();
                  setSelectedCategoryId(active ? null : cat.id);
                }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? theme.textPrimary : theme.surface,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: active
                        ? theme.isDark
                          ? '#000000'
                          : '#FFFFFF'
                        : theme.textPrimary,
                    },
                  ]}
                >
                  {cat.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {items.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>
              Laci masih kosong
            </Text>
            <Text style={[styles.emptyBody, { color: theme.textSecondary }]}>
              Simpan akun, nomor rekening bank, kartu, atau catatan pribadi Anda
              dengan rapi dan aman di sini.
            </Text>
            <Pressable
              onPress={() => {
                hapticLight();
                navigation.navigate('ItemForm', {});
              }}
              style={({ pressed }) => [
                styles.emptyBtn,
                { backgroundColor: theme.accent, opacity: pressed ? 0.8 : 1 },
              ]}
            >
              <Plus size={18} color="#FFFFFF" strokeWidth={2.4} />
              <Text style={styles.emptyBtnText}>Tambah Data Pertama</Text>
            </Pressable>
          </View>
        ) : filteredItems.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>
              Tidak ditemukan
            </Text>
            <Text style={[styles.emptyBody, { color: theme.textSecondary }]}>
              Belum ada data yang cocok dengan pencarian atau kategori ini.
            </Text>
            {hasActiveFilter ? (
              <Pressable
                onPress={() => {
                  setQuery('');
                  setSelectedCategoryId(null);
                }}
                style={styles.resetBtn}
              >
                <Text style={[styles.resetBtnText, { color: theme.accent }]}>
                  Tampilkan Semua
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <>
            {pinnedItems.length > 0 ? (
              <>
                <SectionHeader title="Disematkan" />
                <GroupedCard>
                  {pinnedItems.map((it, idx) =>
                    renderItemRow(it, idx === pinnedItems.length - 1)
                  )}
                </GroupedCard>
              </>
            ) : null}

            {regularItems.length > 0 ? (
              <>
                <SectionHeader
                  title={
                    selectedCategoryId
                      ? categoryMap.get(selectedCategoryId)?.name ?? 'Tersimpan'
                      : pinnedItems.length > 0
                        ? 'Lainnya'
                        : 'Tersimpan'
                  }
                />
                <GroupedCard>
                  {regularItems.map((it, idx) =>
                    renderItemRow(it, idx === regularItems.length - 1)
                  )}
                </GroupedCard>
              </>
            ) : null}
          </>
        )}
      </ScrollView>

      <Pressable
        onPress={() => {
          hapticLight();
          navigation.navigate('ItemForm', {
            initialCategoryId: selectedCategoryId ?? undefined,
          });
        }}
        accessibilityLabel="Tambah data baru"
        style={({ pressed }) => [
          styles.fab,
          {
            backgroundColor: theme.accent,
            bottom: Math.max(insets.bottom, 16) + 18,
            transform: [{ scale: pressed ? 0.94 : 1 }],
          },
        ]}
      >
        <Plus size={26} color="#FFFFFF" strokeWidth={2.4} />
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 2,
  },
  topBarSpacer: {
    width: 1,
  },
  topActions: {
    flexDirection: 'row',
    gap: 10,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    paddingHorizontal: 18,
    paddingTop: 2,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  largeTitle: {
    fontSize: 33,
    fontWeight: '700',
    letterSpacing: -0.7,
  },
  countText: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  searchWrap: {
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    borderRadius: 12,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15.5,
    paddingVertical: 0,
  },
  clearCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipsScroll: {
    flexGrow: 0,
    marginBottom: 4,
  },
  chipsContent: {
    paddingHorizontal: 16,
    gap: 8,
    paddingVertical: 4,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  itemBody: {
    flex: 1,
    marginLeft: 13,
    marginRight: 8,
  },
  itemTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  pinGlyph: {
    marginLeft: 6,
  },
  itemSubtitle: {
    fontSize: 13.5,
    marginTop: 2,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingHorizontal: 36,
    paddingTop: 72,
  },
  emptyTitle: {
    fontSize: 19,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  emptyBody: {
    fontSize: 14.5,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 8,
  },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 22,
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: 999,
  },
  emptyBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  resetBtn: {
    marginTop: 16,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  resetBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  fab: {
    position: 'absolute',
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
});
