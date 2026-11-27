import * as SQLite from 'expo-sqlite';
import {
  DEFAULT_KDF_ITERATIONS,
  decryptJson,
  encryptJson,
  generateDek,
  generateId,
  generateSaltHex,
  unwrapDekWithPin,
  wrapDekWithPin,
} from '../crypto/vaultCrypto';
import type {
  AutoLockSeconds,
  Category,
  CategoryPayload,
  LockoutState,
  SecuritySettings,
  ThemeMode,
  VaultItem,
  VaultItemInput,
  VaultItemPayload,
} from '../types/vault';
import { inferCategoryDefaults, type CsvParsedRow } from './csvParser';

const DB_NAME = 'laci_vault.db';

export const DEFAULT_CATEGORIES: CategoryPayload[] = [
  { name: 'Bank', icon: 'landmark', color: 'blue', kind: 'bank', isDefault: true },
  { name: 'Google', icon: 'mail', color: 'red', kind: 'general', isDefault: true },
  { name: 'Akun', icon: 'user', color: 'indigo', kind: 'general', isDefault: true },
  { name: 'Catatan', icon: 'file-text', color: 'amber', kind: 'general', isDefault: true },
];

export const DEFAULT_SETTINGS: SecuritySettings = {
  biometricEnabled: false,
  autoLockSeconds: 30,
  preventScreenshots: true,
  clearClipboardSeconds: 30,
  themeMode: 'system',
};

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS vault_meta (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS categories (
          id TEXT PRIMARY KEY NOT NULL,
          sort_order INTEGER NOT NULL,
          payload_enc TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS vault_items (
          id TEXT PRIMARY KEY NOT NULL,
          category_id TEXT NOT NULL,
          is_pinned INTEGER NOT NULL DEFAULT 0,
          payload_enc TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL,
          FOREIGN KEY (category_id) REFERENCES categories(id)
        );

        CREATE INDEX IF NOT EXISTS idx_vault_items_category ON vault_items(category_id);
        CREATE INDEX IF NOT EXISTS idx_vault_items_pinned_updated ON vault_items(is_pinned DESC, updated_at DESC);
      `);
      return db;
    })();
  }
  return dbPromise;
}

async function getMetaMap(db: SQLite.SQLiteDatabase): Promise<Record<string, string>> {
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM vault_meta');
  const map: Record<string, string> = {};
  for (const row of rows) {
    map[row.key] = row.value;
  }
  return map;
}

async function setMeta(db: SQLite.SQLiteDatabase, key: string, value: string): Promise<void> {
  await db.runAsync(
    'INSERT INTO vault_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, value]
  );
}

export async function isVaultInitialized(): Promise<boolean> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM vault_meta WHERE key = ?',
    ['wrapped_dek']
  );
  return Boolean(row?.value);
}

export async function getSecuritySettings(): Promise<SecuritySettings> {
  const db = await getDb();
  const meta = await getMetaMap(db);
  const autoLockRaw = Number(meta.auto_lock_seconds);
  const autoLockSeconds: AutoLockSeconds =
    autoLockRaw === 0 || autoLockRaw === 30 || autoLockRaw === 60 || autoLockRaw === 300
      ? autoLockRaw
      : DEFAULT_SETTINGS.autoLockSeconds;

  const clipRaw = Number(meta.clear_clipboard_seconds);
  const clearClipboardSeconds: 0 | 30 | 60 =
    clipRaw === 0 || clipRaw === 30 || clipRaw === 60 ? clipRaw : DEFAULT_SETTINGS.clearClipboardSeconds;

  const themeRaw = meta.theme_mode;
  const themeMode: ThemeMode =
    themeRaw === 'light' || themeRaw === 'dark' || themeRaw === 'system'
      ? themeRaw
      : DEFAULT_SETTINGS.themeMode;

  return {
    biometricEnabled: meta.biometric_enabled === '1',
    autoLockSeconds,
    preventScreenshots: meta.prevent_screenshots !== '0',
    clearClipboardSeconds,
    themeMode,
  };
}

export async function updateSecuritySettings(partial: Partial<SecuritySettings>): Promise<SecuritySettings> {
  const db = await getDb();
  await db.withExclusiveTransactionAsync(async (tx) => {
    if (partial.biometricEnabled !== undefined) {
      await setMeta(tx, 'biometric_enabled', partial.biometricEnabled ? '1' : '0');
    }
    if (partial.autoLockSeconds !== undefined) {
      await setMeta(tx, 'auto_lock_seconds', String(partial.autoLockSeconds));
    }
    if (partial.preventScreenshots !== undefined) {
      await setMeta(tx, 'prevent_screenshots', partial.preventScreenshots ? '1' : '0');
    }
    if (partial.clearClipboardSeconds !== undefined) {
      await setMeta(tx, 'clear_clipboard_seconds', String(partial.clearClipboardSeconds));
    }
    if (partial.themeMode !== undefined) {
      await setMeta(tx, 'theme_mode', partial.themeMode);
    }
  });
  return getSecuritySettings();
}

export async function getLockoutState(): Promise<LockoutState> {
  const db = await getDb();
  const meta = await getMetaMap(db);
  return {
    failedAttempts: Number(meta.failed_attempts || 0),
    lockoutUntil: Number(meta.lockout_until || 0),
  };
}

export async function recordFailedAttempt(): Promise<LockoutState> {
  const db = await getDb();
  const current = await getLockoutState();
  const failedAttempts = current.failedAttempts + 1;
  let lockoutUntil = 0;

  if (failedAttempts >= 10) {
    lockoutUntil = Date.now() + 5 * 60 * 1000;
  } else if (failedAttempts >= 8) {
    lockoutUntil = Date.now() + 2 * 60 * 1000;
  } else if (failedAttempts >= 5) {
    lockoutUntil = Date.now() + 30 * 1000;
  }

  await db.withExclusiveTransactionAsync(async (tx) => {
    await setMeta(tx, 'failed_attempts', String(failedAttempts));
    await setMeta(tx, 'lockout_until', String(lockoutUntil));
  });

  return { failedAttempts, lockoutUntil };
}

export async function resetLockoutState(): Promise<void> {
  const db = await getDb();
  await db.withExclusiveTransactionAsync(async (tx) => {
    await setMeta(tx, 'failed_attempts', '0');
    await setMeta(tx, 'lockout_until', '0');
  });
}

export async function initializeVault(pin: string): Promise<Uint8Array> {
  const db = await getDb();
  const dek = generateDek();
  const saltHex = generateSaltHex();
  const wrappedDek = await wrapDekWithPin(dek, pin, saltHex, DEFAULT_KDF_ITERATIONS);
  const now = Date.now();

  await db.withExclusiveTransactionAsync(async (tx) => {
    await setMeta(tx, 'schema_version', '1');
    await setMeta(tx, 'pin_salt', saltHex);
    await setMeta(tx, 'kdf_iterations', String(DEFAULT_KDF_ITERATIONS));
    await setMeta(tx, 'wrapped_dek', wrappedDek);
    await setMeta(tx, 'failed_attempts', '0');
    await setMeta(tx, 'lockout_until', '0');
    await setMeta(tx, 'biometric_enabled', '0');
    await setMeta(tx, 'auto_lock_seconds', String(DEFAULT_SETTINGS.autoLockSeconds));
    await setMeta(tx, 'prevent_screenshots', '1');
    await setMeta(tx, 'clear_clipboard_seconds', String(DEFAULT_SETTINGS.clearClipboardSeconds));
    await setMeta(tx, 'theme_mode', DEFAULT_SETTINGS.themeMode);

    for (let i = 0; i < DEFAULT_CATEGORIES.length; i++) {
      const cat = DEFAULT_CATEGORIES[i];
      const id = generateId('cat');
      const payloadEnc = encryptJson<CategoryPayload>(cat, dek, `cat:${id}`);
      await tx.runAsync(
        'INSERT INTO categories (id, sort_order, payload_enc, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
        [id, i, payloadEnc, now, now]
      );
    }
  });

  return dek;
}

export async function unlockVaultWithPin(pin: string): Promise<Uint8Array | null> {
  const db = await getDb();
  const meta = await getMetaMap(db);
  if (!meta.wrapped_dek || !meta.pin_salt) {
    throw new Error('Brankas belum diinisialisasi');
  }
  const iterations = Number(meta.kdf_iterations || DEFAULT_KDF_ITERATIONS);
  const dek = await unwrapDekWithPin(meta.wrapped_dek, pin, meta.pin_salt, iterations);
  if (dek) {
    await resetLockoutState();
  }
  return dek;
}

export async function changeVaultPin(currentPin: string, newPin: string): Promise<Uint8Array | null> {
  const db = await getDb();
  const meta = await getMetaMap(db);
  if (!meta.wrapped_dek || !meta.pin_salt) {
    throw new Error('Brankas belum diinisialisasi');
  }
  const iterations = Number(meta.kdf_iterations || DEFAULT_KDF_ITERATIONS);
  const dek = await unwrapDekWithPin(meta.wrapped_dek, currentPin, meta.pin_salt, iterations);
  if (!dek) {
    return null;
  }

  const newSalt = generateSaltHex();
  const newWrappedDek = await wrapDekWithPin(dek, newPin, newSalt, DEFAULT_KDF_ITERATIONS);

  await db.withExclusiveTransactionAsync(async (tx) => {
    await setMeta(tx, 'pin_salt', newSalt);
    await setMeta(tx, 'kdf_iterations', String(DEFAULT_KDF_ITERATIONS));
    await setMeta(tx, 'wrapped_dek', newWrappedDek);
  });

  return dek;
}

export async function loadCategories(dek: Uint8Array): Promise<Category[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: string;
    sort_order: number;
    payload_enc: string;
    created_at: number;
    updated_at: number;
  }>('SELECT id, sort_order, payload_enc, created_at, updated_at FROM categories ORDER BY sort_order ASC, created_at ASC');

  return rows.map((row) => {
    const payload = decryptJson<CategoryPayload>(row.payload_enc, dek, `cat:${row.id}`);
    return {
      id: row.id,
      sortOrder: row.sort_order,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      ...payload,
    };
  });
}

export async function createCategory(dek: Uint8Array, input: CategoryPayload): Promise<Category> {
  const db = await getDb();
  const maxRow = await db.getFirstAsync<{ maxOrder: number | null }>(
    'SELECT MAX(sort_order) AS maxOrder FROM categories'
  );
  const sortOrder = (maxRow?.maxOrder ?? -1) + 1;
  const id = generateId('cat');
  const now = Date.now();
  const payload: CategoryPayload = {
    name: input.name.trim(),
    icon: input.icon,
    color: input.color,
    kind: input.kind,
    isDefault: false,
  };
  const payloadEnc = encryptJson(payload, dek, `cat:${id}`);

  await db.runAsync(
    'INSERT INTO categories (id, sort_order, payload_enc, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    [id, sortOrder, payloadEnc, now, now]
  );

  return {
    id,
    sortOrder,
    createdAt: now,
    updatedAt: now,
    ...payload,
  };
}

export async function updateCategory(
  dek: Uint8Array,
  id: string,
  input: CategoryPayload
): Promise<Category> {
  const db = await getDb();
  const existing = await db.getFirstAsync<{ sort_order: number; created_at: number }>(
    'SELECT sort_order, created_at FROM categories WHERE id = ?',
    [id]
  );
  if (!existing) {
    throw new Error('Kategori tidak ditemukan');
  }
  const now = Date.now();
  const payload: CategoryPayload = {
    name: input.name.trim(),
    icon: input.icon,
    color: input.color,
    kind: input.kind,
    isDefault: input.isDefault,
  };
  const payloadEnc = encryptJson(payload, dek, `cat:${id}`);

  await db.runAsync(
    'UPDATE categories SET payload_enc = ?, updated_at = ? WHERE id = ?',
    [payloadEnc, now, id]
  );

  return {
    id,
    sortOrder: existing.sort_order,
    createdAt: existing.created_at,
    updatedAt: now,
    ...payload,
  };
}

export async function deleteCategoryAndReassign(
  categoryId: string,
  fallbackCategoryId: string
): Promise<void> {
  if (categoryId === fallbackCategoryId) {
    throw new Error('Kategori tujuan tidak boleh sama dengan kategori yang dihapus');
  }
  const db = await getDb();
  await db.withExclusiveTransactionAsync(async (tx) => {
    await tx.runAsync(
      'UPDATE vault_items SET category_id = ?, updated_at = ? WHERE category_id = ?',
      [fallbackCategoryId, Date.now(), categoryId]
    );
    await tx.runAsync('DELETE FROM categories WHERE id = ?', [categoryId]);
  });
}

export async function loadVaultItems(dek: Uint8Array): Promise<VaultItem[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: string;
    category_id: string;
    is_pinned: number;
    payload_enc: string;
    created_at: number;
    updated_at: number;
  }>(
    'SELECT id, category_id, is_pinned, payload_enc, created_at, updated_at FROM vault_items ORDER BY is_pinned DESC, updated_at DESC'
  );

  return rows.map((row) => {
    const payload = decryptJson<VaultItemPayload>(row.payload_enc, dek, `item:${row.id}`);
    return {
      id: row.id,
      categoryId: row.category_id,
      isPinned: row.is_pinned === 1,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      ...payload,
    };
  });
}

function cleanOptional(value?: string): string | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export async function createVaultItem(dek: Uint8Array, input: VaultItemInput): Promise<VaultItem> {
  const db = await getDb();
  const id = generateId('itm');
  const now = Date.now();
  const payload: VaultItemPayload = {
    title: input.title.trim(),
    username: cleanOptional(input.username),
    password: input.password && input.password.length > 0 ? input.password : undefined,
    accountNumber: cleanOptional(input.accountNumber),
    cardNumber: cleanOptional(input.cardNumber),
    notes: cleanOptional(input.notes),
  };
  const payloadEnc = encryptJson(payload, dek, `item:${id}`);
  const isPinned = input.isPinned ? 1 : 0;

  await db.runAsync(
    'INSERT INTO vault_items (id, category_id, is_pinned, payload_enc, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    [id, input.categoryId, isPinned, payloadEnc, now, now]
  );

  return {
    id,
    categoryId: input.categoryId,
    isPinned: Boolean(input.isPinned),
    createdAt: now,
    updatedAt: now,
    ...payload,
  };
}

export async function updateVaultItem(
  dek: Uint8Array,
  id: string,
  input: VaultItemInput
): Promise<VaultItem> {
  const db = await getDb();
  const existing = await db.getFirstAsync<{ created_at: number; is_pinned: number }>(
    'SELECT created_at, is_pinned FROM vault_items WHERE id = ?',
    [id]
  );
  if (!existing) {
    throw new Error('Data tidak ditemukan');
  }
  const now = Date.now();
  const payload: VaultItemPayload = {
    title: input.title.trim(),
    username: cleanOptional(input.username),
    password: input.password && input.password.length > 0 ? input.password : undefined,
    accountNumber: cleanOptional(input.accountNumber),
    cardNumber: cleanOptional(input.cardNumber),
    notes: cleanOptional(input.notes),
  };
  const payloadEnc = encryptJson(payload, dek, `item:${id}`);
  const isPinned = input.isPinned !== undefined ? (input.isPinned ? 1 : 0) : existing.is_pinned;

  await db.runAsync(
    'UPDATE vault_items SET category_id = ?, is_pinned = ?, payload_enc = ?, updated_at = ? WHERE id = ?',
    [input.categoryId, isPinned, payloadEnc, now, id]
  );

  return {
    id,
    categoryId: input.categoryId,
    isPinned: isPinned === 1,
    createdAt: existing.created_at,
    updatedAt: now,
    ...payload,
  };
}

export async function toggleVaultItemPin(id: string, nextPinned: boolean): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'UPDATE vault_items SET is_pinned = ?, updated_at = ? WHERE id = ?',
    [nextPinned ? 1 : 0, Date.now(), id]
  );
}

export async function deleteVaultItem(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM vault_items WHERE id = ?', [id]);
}

export async function applyRestoredData(
  dek: Uint8Array,
  categories: Category[],
  items: VaultItem[],
  mode: 'merge' | 'replace'
): Promise<{ importedCategories: number; importedItems: number }> {
  const db = await getDb();
  const existingCategories = await loadCategories(dek);
  const existingItems = await loadVaultItems(dek);

  let importedCategories = 0;
  let importedItems = 0;

  await db.withExclusiveTransactionAsync(async (tx) => {
    const categoryIdMap = new Map<string, string>();
    let nextSortOrder = existingCategories.reduce((max, c) => Math.max(max, c.sortOrder), -1) + 1;

    if (mode === 'replace') {
      await tx.runAsync('DELETE FROM vault_items');
      await tx.runAsync('DELETE FROM categories');
      nextSortOrder = 0;

      for (const cat of categories) {
        const newId = cat.id || generateId('cat');
        categoryIdMap.set(cat.id, newId);
        const payload: CategoryPayload = {
          name: cat.name,
          icon: cat.icon,
          color: cat.color,
          kind: cat.kind,
          isDefault: cat.isDefault,
        };
        const enc = encryptJson(payload, dek, `cat:${newId}`);
        await tx.runAsync(
          'INSERT INTO categories (id, sort_order, payload_enc, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
          [newId, nextSortOrder++, enc, cat.createdAt || Date.now(), cat.updatedAt || Date.now()]
        );
        importedCategories++;
      }
    } else {
      const existingByName = new Map(
        existingCategories.map((c) => [c.name.trim().toLowerCase(), c])
      );
      for (const cat of categories) {
        const match = existingByName.get(cat.name.trim().toLowerCase());
        if (match) {
          categoryIdMap.set(cat.id, match.id);
        } else {
          const newId = existingCategories.some((c) => c.id === cat.id) ? generateId('cat') : cat.id;
          categoryIdMap.set(cat.id, newId);
          const payload: CategoryPayload = {
            name: cat.name,
            icon: cat.icon,
            color: cat.color,
            kind: cat.kind,
            isDefault: false,
          };
          const enc = encryptJson(payload, dek, `cat:${newId}`);
          await tx.runAsync(
            'INSERT INTO categories (id, sort_order, payload_enc, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
            [newId, nextSortOrder++, enc, cat.createdAt || Date.now(), cat.updatedAt || Date.now()]
          );
          importedCategories++;
        }
      }
    }

    const fallbackCategoryId =
      Array.from(categoryIdMap.values())[0] || existingCategories[0]?.id;
    const existingItemIds = new Set(mode === 'replace' ? [] : existingItems.map((i) => i.id));

    for (const item of items) {
      const mappedCategoryId = categoryIdMap.get(item.categoryId) || fallbackCategoryId;
      if (!mappedCategoryId) continue;
      const newId = existingItemIds.has(item.id) ? generateId('itm') : item.id || generateId('itm');
      existingItemIds.add(newId);

      const payload: VaultItemPayload = {
        title: item.title,
        username: item.username,
        password: item.password,
        accountNumber: item.accountNumber,
        cardNumber: item.cardNumber,
        notes: item.notes,
      };
      const enc = encryptJson(payload, dek, `item:${newId}`);
      await tx.runAsync(
        'INSERT INTO vault_items (id, category_id, is_pinned, payload_enc, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        [
          newId,
          mappedCategoryId,
          item.isPinned ? 1 : 0,
          enc,
          item.createdAt || Date.now(),
          item.updatedAt || Date.now(),
        ]
      );
      importedItems++;
    }
  });

  return { importedCategories, importedItems };
}

export async function importCsvRows(
  dek: Uint8Array,
  rows: CsvParsedRow[],
  options: { skipDuplicates: boolean }
): Promise<{
  importedItems: number;
  createdCategories: number;
  skippedDuplicates: number;
}> {
  const db = await getDb();
  const existingCategories = await loadCategories(dek);
  const existingItems = await loadVaultItems(dek);

  const catByLowerName = new Map<string, Category>(
    existingCategories.map((c) => [c.name.trim().toLowerCase(), c])
  );
  const catById = new Map<string, Category>(existingCategories.map((c) => [c.id, c]));

  const existingItemKeys = new Set(
    existingItems.map((it) => {
      const catName = catById.get(it.categoryId)?.name ?? '';
      return `${catName.trim().toLowerCase()}::${it.title.trim().toLowerCase()}`;
    })
  );

  // Determine whether any row in a new category supplies bank fields so its kind is inferred accurately.
  const newCategoryHasBank = new Map<string, boolean>();
  for (const row of rows) {
    const key = row.categoryName.trim().toLowerCase();
    if (!catByLowerName.has(key)) {
      const prev = newCategoryHasBank.get(key) ?? false;
      newCategoryHasBank.set(key, prev || Boolean(row.accountNumber || row.cardNumber));
    }
  }

  let nextSortOrder =
    existingCategories.reduce((max, c) => Math.max(max, c.sortOrder), -1) + 1;
  let createdCategories = 0;
  let importedItems = 0;
  let skippedDuplicates = 0;
  const now = Date.now();

  await db.withExclusiveTransactionAsync(async (tx) => {
    for (const row of rows) {
      const catNameClean = row.categoryName.trim() || 'Catatan';
      const lowerCat = catNameClean.toLowerCase();
      const dedupeKey = `${lowerCat}::${row.title.trim().toLowerCase()}`;

      if (options.skipDuplicates && existingItemKeys.has(dedupeKey)) {
        skippedDuplicates++;
        continue;
      }

      let category = catByLowerName.get(lowerCat);
      if (!category) {
        const newCatId = generateId('cat');
        const defaults = inferCategoryDefaults(
          catNameClean,
          newCategoryHasBank.get(lowerCat) ?? false,
          createdCategories
        );
        const catPayload: CategoryPayload = {
          name: catNameClean,
          icon: defaults.icon,
          color: defaults.color,
          kind: defaults.kind,
          isDefault: false,
        };
        const catEnc = encryptJson(catPayload, dek, `cat:${newCatId}`);
        await tx.runAsync(
          'INSERT INTO categories (id, sort_order, payload_enc, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
          [newCatId, nextSortOrder, catEnc, now, now]
        );
        category = {
          id: newCatId,
          sortOrder: nextSortOrder,
          createdAt: now,
          updatedAt: now,
          ...catPayload,
        };
        nextSortOrder++;
        createdCategories++;
        catByLowerName.set(lowerCat, category);
      }

      const itemId = generateId('itm');
      const itemPayload: VaultItemPayload = {
        title: row.title.trim(),
        username: cleanOptional(row.username),
        password: row.password && row.password.length > 0 ? row.password : undefined,
        accountNumber: cleanOptional(row.accountNumber),
        cardNumber: cleanOptional(row.cardNumber),
        notes: cleanOptional(row.notes),
      };
      const itemEnc = encryptJson(itemPayload, dek, `item:${itemId}`);
      await tx.runAsync(
        'INSERT INTO vault_items (id, category_id, is_pinned, payload_enc, created_at, updated_at) VALUES (?, ?, 0, ?, ?, ?)',
        [itemId, category.id, itemEnc, now, now]
      );
      existingItemKeys.add(dedupeKey);
      importedItems++;
    }
  });

  return { importedItems, createdCategories, skippedDuplicates };
}
