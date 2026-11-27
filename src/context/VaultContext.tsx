import * as Clipboard from 'expo-clipboard';
import * as ExpoCrypto from 'expo-crypto';
import * as ScreenCapture from 'expo-screen-capture';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { nativePbkdf2Sha256Hex } from '../../modules/laci-kdf';
import {
  registerPbkdf2Provider,
  registerRandomBytesProvider,
  wipeBytes,
} from '../crypto/vaultCrypto';
import { decryptBackupEnvelope, validateBackupEnvelope } from '../storage/backupCrypto';
import { exportEncryptedBackupFile, pickBackupFile } from '../storage/backupService';
import { parseVaultCsv, type CsvParseSummary, type CsvParsedRow } from '../storage/csvParser';
import { pickCsvFile, shareCsvTemplateFile } from '../storage/csvService';
import {
  clearBiometricDek,
  getBiometricCapability,
  promptBiometricAuth,
  storeDekForBiometrics,
  unlockDekWithBiometrics,
  type BiometricCapability,
} from '../storage/biometricStore';
import {
  DEFAULT_SETTINGS,
  applyRestoredData,
  changeVaultPin,
  createCategory,
  createVaultItem,
  deleteCategoryAndReassign,
  deleteVaultItem,
  getLockoutState,
  getSecuritySettings,
  importCsvRows,
  initializeVault,
  isVaultInitialized,
  loadCategories,
  loadVaultItems,
  recordFailedAttempt,
  resetLockoutState,
  toggleVaultItemPin,
  unlockVaultWithPin,
  updateCategory,
  updateSecuritySettings,
  updateVaultItem,
} from '../storage/vaultDatabase';
import type {
  BackupEnvelope,
  BackupPlaintextPayload,
  Category,
  CategoryPayload,
  LockoutState,
  SecuritySettings,
  VaultItem,
  VaultItemInput,
} from '../types/vault';
import { hapticLight, hapticSuccess } from '../utils/haptics';

registerRandomBytesProvider((length) => ExpoCrypto.getRandomBytes(length));
registerPbkdf2Provider(nativePbkdf2Sha256Hex);

export type VaultStatus = 'loading' | 'setup' | 'locked' | 'unlocked';

interface VaultContextValue {
  status: VaultStatus;
  categories: Category[];
  items: VaultItem[];
  settings: SecuritySettings;
  biometricCapability: BiometricCapability;
  lockout: LockoutState;
  toastMessage: string | null;
  showToast: (message: string) => void;
  copyToClipboard: (value: string, label: string, isSensitive?: boolean) => Promise<void>;
  setupPin: (pin: string, enableBiometrics: boolean) => Promise<void>;
  unlockWithPin: (pin: string) => Promise<{ ok: boolean; error?: string }>;
  unlockWithBiometrics: () => Promise<boolean>;
  lockVault: () => void;
  addItem: (input: VaultItemInput) => Promise<VaultItem>;
  editItem: (id: string, input: VaultItemInput) => Promise<VaultItem>;
  removeItem: (id: string) => Promise<void>;
  togglePinItem: (id: string) => Promise<void>;
  addCategory: (input: CategoryPayload) => Promise<Category>;
  editCategory: (id: string, input: CategoryPayload) => Promise<Category>;
  removeCategory: (id: string, fallbackCategoryId: string) => Promise<void>;
  updateSettings: (partial: Partial<SecuritySettings>) => Promise<void>;
  setBiometricEnabled: (enabled: boolean) => Promise<{ ok: boolean; message?: string }>;
  updatePin: (currentPin: string, newPin: string) => Promise<boolean>;
  exportBackup: (secret: string) => Promise<string>;
  pickAndValidateBackup: () => Promise<{ name: string; envelope: BackupEnvelope } | null>;
  decryptBackupPreview: (
    envelope: BackupEnvelope,
    secret: string
  ) => Promise<BackupPlaintextPayload>;
  restoreBackupData: (
    payload: BackupPlaintextPayload,
    mode: 'merge' | 'replace'
  ) => Promise<{ importedCategories: number; importedItems: number }>;
  downloadCsvTemplate: () => Promise<string>;
  pickAndParseCsv: () => Promise<{ name: string; summary: CsvParseSummary } | null>;
  commitCsvImport: (
    rows: CsvParsedRow[],
    options: { skipDuplicates: boolean }
  ) => Promise<{
    importedItems: number;
    createdCategories: number;
    skippedDuplicates: number;
  }>;
}

const VaultContext = createContext<VaultContextValue | null>(null);

export function VaultProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<VaultStatus>('loading');
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<VaultItem[]>([]);
  const [settings, setSettings] = useState<SecuritySettings>(DEFAULT_SETTINGS);
  const [biometricCapability, setBiometricCapability] = useState<BiometricCapability>({
    available: false,
    label: 'Biometrik',
  });
  const [lockout, setLockout] = useState<LockoutState>({ failedAttempts: 0, lockoutUntil: 0 });
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const dekRef = useRef<Uint8Array | null>(null);
  const backgroundedAtRef = useRef<number | null>(null);
  const suspendAutoLockCountRef = useRef(0);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clipboardTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const appStateRef = useRef<AppStateStatus>(
    (AppState.currentState as AppStateStatus) ?? 'active'
  );

  const showToast = useCallback((message: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastMessage(message);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2200);
  }, []);

  const requireDek = useCallback((): Uint8Array => {
    const dek = dekRef.current;
    if (!dek) {
      throw new Error('Brankas terkunci');
    }
    return dek;
  }, []);

  const hydrateUnlockedVault = useCallback(async (dek: Uint8Array) => {
    const [loadedCats, loadedItems, loadedSettings] = await Promise.all([
      loadCategories(dek),
      loadVaultItems(dek),
      getSecuritySettings(),
    ]);
    dekRef.current = dek;
    setCategories(loadedCats);
    setItems(loadedItems);
    setSettings(loadedSettings);
    setStatus('unlocked');
  }, []);

  const lockVault = useCallback(() => {
    wipeBytes(dekRef.current);
    dekRef.current = null;
    setCategories([]);
    setItems([]);
    setStatus((prev) => (prev === 'unlocked' ? 'locked' : prev));
  }, []);

  const runWithAutoLockSuspended = useCallback(async <T,>(fn: () => Promise<T>): Promise<T> => {
    suspendAutoLockCountRef.current += 1;
    try {
      return await fn();
    } finally {
      setTimeout(() => {
        suspendAutoLockCountRef.current = Math.max(0, suspendAutoLockCountRef.current - 1);
      }, 400);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [initialized, loadedSettings, bioCap, loadedLockout] = await Promise.all([
          isVaultInitialized(),
          getSecuritySettings(),
          getBiometricCapability(),
          getLockoutState(),
        ]);
        if (!mounted) return;
        setSettings(loadedSettings);
        setBiometricCapability(bioCap);
        setLockout(loadedLockout);
        setStatus(initialized ? 'locked' : 'setup');
      } catch {
        if (mounted) {
          setStatus('setup');
        }
      }
    })();

    return () => {
      mounted = false;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (clipboardTimerRef.current) clearTimeout(clipboardTimerRef.current);
    };
  }, []);

  // Sync Android FLAG_SECURE / iOS screenshot protection with user settings.
  useEffect(() => {
    if (settings.preventScreenshots) {
      ScreenCapture.preventScreenCaptureAsync('laci-vault').catch(() => undefined);
    } else {
      ScreenCapture.allowScreenCaptureAsync('laci-vault').catch(() => undefined);
    }
  }, [settings.preventScreenshots]);

  // Auto-lock when returning from background after configured timeout.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      const prevState = appStateRef.current;
      appStateRef.current = nextState;

      if (status !== 'unlocked') {
        backgroundedAtRef.current = null;
        return;
      }

      if (suspendAutoLockCountRef.current > 0) {
        return;
      }

      if (prevState === 'active' && (nextState === 'background' || nextState === 'inactive')) {
        if (nextState === 'background') {
          if (settings.autoLockSeconds === 0) {
            lockVault();
          } else {
            backgroundedAtRef.current = Date.now();
          }
        }
      } else if (nextState === 'active' && backgroundedAtRef.current !== null) {
        const elapsedSec = (Date.now() - backgroundedAtRef.current) / 1000;
        backgroundedAtRef.current = null;
        if (elapsedSec >= settings.autoLockSeconds) {
          lockVault();
        }
      }
    });

    return () => sub.remove();
  }, [status, settings.autoLockSeconds, lockVault]);

  const copyToClipboard = useCallback(
    async (value: string, label: string, isSensitive: boolean = true) => {
      await Clipboard.setStringAsync(value);
      hapticLight();
      showToast(`${label} disalin`);

      if (clipboardTimerRef.current) {
        clearTimeout(clipboardTimerRef.current);
        clipboardTimerRef.current = null;
      }

      if (isSensitive && settings.clearClipboardSeconds > 0) {
        const copiedValue = value;
        clipboardTimerRef.current = setTimeout(async () => {
          try {
            const current = await Clipboard.getStringAsync();
            if (current === copiedValue) {
              await Clipboard.setStringAsync('');
            }
          } catch {
            // Clipboard inspection can be restricted in background on newer OS versions.
          }
          clipboardTimerRef.current = null;
        }, settings.clearClipboardSeconds * 1000);
      }
    },
    [settings.clearClipboardSeconds, showToast]
  );

  const setupPin = useCallback(
    async (pin: string, enableBiometrics: boolean) => {
      const dek = await initializeVault(pin);
      if (enableBiometrics && biometricCapability.available) {
        const ok = await runWithAutoLockSuspended(() =>
          promptBiometricAuth(`Aktifkan ${biometricCapability.label} untuk Laci`)
        );
        if (ok) {
          await storeDekForBiometrics(dek);
          await updateSecuritySettings({ biometricEnabled: true });
        }
      }
      await hydrateUnlockedVault(dek);
      hapticSuccess();
    },
    [biometricCapability, hydrateUnlockedVault, runWithAutoLockSuspended]
  );

  const unlockWithPin = useCallback(
    async (pin: string): Promise<{ ok: boolean; error?: string }> => {
      const currentLockout = await getLockoutState();
      if (currentLockout.lockoutUntil > Date.now()) {
        setLockout(currentLockout);
        return { ok: false, error: 'Terlalu banyak percobaan. Tunggu sebentar.' };
      }

      const dek = await unlockVaultWithPin(pin);
      if (!dek) {
        const nextLockout = await recordFailedAttempt();
        setLockout(nextLockout);
        return { ok: false, error: 'PIN salah' };
      }

      setLockout({ failedAttempts: 0, lockoutUntil: 0 });
      await hydrateUnlockedVault(dek);
      return { ok: true };
    },
    [hydrateUnlockedVault]
  );

  const unlockWithBiometrics = useCallback(async (): Promise<boolean> => {
    if (!settings.biometricEnabled || !biometricCapability.available) {
      return false;
    }
    const dek = await runWithAutoLockSuspended(() => unlockDekWithBiometrics());
    if (!dek) {
      return false;
    }
    await resetLockoutState();
    setLockout({ failedAttempts: 0, lockoutUntil: 0 });
    await hydrateUnlockedVault(dek);
    hapticSuccess();
    return true;
  }, [settings.biometricEnabled, biometricCapability.available, hydrateUnlockedVault, runWithAutoLockSuspended]);

  const refreshVault = useCallback(async () => {
    const dek = requireDek();
    const [loadedCats, loadedItems] = await Promise.all([
      loadCategories(dek),
      loadVaultItems(dek),
    ]);
    setCategories(loadedCats);
    setItems(loadedItems);
  }, [requireDek]);

  const addItem = useCallback(
    async (input: VaultItemInput): Promise<VaultItem> => {
      const dek = requireDek();
      const created = await createVaultItem(dek, input);
      await refreshVault();
      return created;
    },
    [requireDek, refreshVault]
  );

  const editItem = useCallback(
    async (id: string, input: VaultItemInput): Promise<VaultItem> => {
      const dek = requireDek();
      const updated = await updateVaultItem(dek, id, input);
      await refreshVault();
      return updated;
    },
    [requireDek, refreshVault]
  );

  const removeItem = useCallback(
    async (id: string): Promise<void> => {
      requireDek();
      await deleteVaultItem(id);
      setItems((prev) => prev.filter((it) => it.id !== id));
    },
    [requireDek]
  );

  const togglePinItem = useCallback(
    async (id: string): Promise<void> => {
      requireDek();
      const target = items.find((it) => it.id === id);
      if (!target) return;
      const next = !target.isPinned;
      await toggleVaultItemPin(id, next);
      await refreshVault();
      hapticLight();
      showToast(next ? 'Disematkan di atas' : 'Sematkan dilepas');
    },
    [requireDek, items, refreshVault, showToast]
  );

  const addCategory = useCallback(
    async (input: CategoryPayload): Promise<Category> => {
      const dek = requireDek();
      const created = await createCategory(dek, input);
      setCategories((prev) => [...prev, created]);
      return created;
    },
    [requireDek]
  );

  const editCategory = useCallback(
    async (id: string, input: CategoryPayload): Promise<Category> => {
      const dek = requireDek();
      const updated = await updateCategory(dek, id, input);
      setCategories((prev) => prev.map((c) => (c.id === id ? updated : c)));
      return updated;
    },
    [requireDek]
  );

  const removeCategory = useCallback(
    async (id: string, fallbackCategoryId: string): Promise<void> => {
      requireDek();
      await deleteCategoryAndReassign(id, fallbackCategoryId);
      await refreshVault();
    },
    [requireDek, refreshVault]
  );

  const updateSettings = useCallback(async (partial: Partial<SecuritySettings>) => {
    const updated = await updateSecuritySettings(partial);
    setSettings(updated);
  }, []);

  const setBiometricEnabled = useCallback(
    async (enabled: boolean): Promise<{ ok: boolean; message?: string }> => {
      const dek = requireDek();
      if (!enabled) {
        await clearBiometricDek();
        const updated = await updateSecuritySettings({ biometricEnabled: false });
        setSettings(updated);
        return { ok: true };
      }

      if (!biometricCapability.available) {
        return {
          ok: false,
          message: 'Biometrik belum terdaftar di pengaturan perangkat Anda.',
        };
      }

      const authOk = await runWithAutoLockSuspended(() =>
        promptBiometricAuth(`Konfirmasi ${biometricCapability.label}`)
      );
      if (!authOk) {
        return { ok: false, message: 'Verifikasi biometrik dibatalkan.' };
      }

      await storeDekForBiometrics(dek);
      const updated = await updateSecuritySettings({ biometricEnabled: true });
      setSettings(updated);
      return { ok: true };
    },
    [requireDek, biometricCapability, runWithAutoLockSuspended]
  );

  const updatePin = useCallback(
    async (currentPin: string, newPin: string): Promise<boolean> => {
      const updatedDek = await changeVaultPin(currentPin, newPin);
      if (!updatedDek) {
        return false;
      }
      // Refresh in-memory DEK reference (same key bytes, freshly verified).
      wipeBytes(dekRef.current);
      dekRef.current = updatedDek;
      if (settings.biometricEnabled) {
        await storeDekForBiometrics(updatedDek);
      }
      return true;
    },
    [settings.biometricEnabled]
  );

  const exportBackup = useCallback(
    async (secret: string): Promise<string> => {
      requireDek();
      return runWithAutoLockSuspended(() =>
        exportEncryptedBackupFile(categories, items, secret)
      );
    },
    [requireDek, categories, items, runWithAutoLockSuspended]
  );

  const pickAndValidateBackup = useCallback(async () => {
    requireDek();
    const picked = await runWithAutoLockSuspended(() => pickBackupFile());
    if (!picked) {
      return null;
    }
    const envelope = validateBackupEnvelope(picked.content);
    return { name: picked.name, envelope };
  }, [requireDek, runWithAutoLockSuspended]);

  const decryptBackupPreview = useCallback(
    async (envelope: BackupEnvelope, secret: string): Promise<BackupPlaintextPayload> => {
      requireDek();
      return decryptBackupEnvelope(envelope, secret);
    },
    [requireDek]
  );

  const restoreBackupData = useCallback(
    async (payload: BackupPlaintextPayload, mode: 'merge' | 'replace') => {
      const dek = requireDek();
      const stats = await applyRestoredData(dek, payload.categories, payload.items, mode);
      await refreshVault();
      return stats;
    },
    [requireDek, refreshVault]
  );

  const downloadCsvTemplate = useCallback(async (): Promise<string> => {
    requireDek();
    return runWithAutoLockSuspended(() => shareCsvTemplateFile());
  }, [requireDek, runWithAutoLockSuspended]);

  const pickAndParseCsv = useCallback(async () => {
    requireDek();
    const picked = await runWithAutoLockSuspended(() => pickCsvFile());
    if (!picked) {
      return null;
    }
    const summary = parseVaultCsv(picked.content);
    return { name: picked.name, summary };
  }, [requireDek, runWithAutoLockSuspended]);

  const commitCsvImport = useCallback(
    async (rows: CsvParsedRow[], options: { skipDuplicates: boolean }) => {
      const dek = requireDek();
      const stats = await importCsvRows(dek, rows, options);
      await refreshVault();
      return stats;
    },
    [requireDek, refreshVault]
  );

  const value = useMemo<VaultContextValue>(
    () => ({
      status,
      categories,
      items,
      settings,
      biometricCapability,
      lockout,
      toastMessage,
      showToast,
      copyToClipboard,
      setupPin,
      unlockWithPin,
      unlockWithBiometrics,
      lockVault,
      addItem,
      editItem,
      removeItem,
      togglePinItem,
      addCategory,
      editCategory,
      removeCategory,
      updateSettings,
      setBiometricEnabled,
      updatePin,
      exportBackup,
      pickAndValidateBackup,
      decryptBackupPreview,
      restoreBackupData,
      downloadCsvTemplate,
      pickAndParseCsv,
      commitCsvImport,
    }),
    [
      status,
      categories,
      items,
      settings,
      biometricCapability,
      lockout,
      toastMessage,
      showToast,
      copyToClipboard,
      setupPin,
      unlockWithPin,
      unlockWithBiometrics,
      lockVault,
      addItem,
      editItem,
      removeItem,
      togglePinItem,
      addCategory,
      editCategory,
      removeCategory,
      updateSettings,
      setBiometricEnabled,
      updatePin,
      exportBackup,
      pickAndValidateBackup,
      decryptBackupPreview,
      restoreBackupData,
      downloadCsvTemplate,
      pickAndParseCsv,
      commitCsvImport,
    ]
  );

  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>;
}

export function useVault(): VaultContextValue {
  const ctx = useContext(VaultContext);
  if (!ctx) {
    throw new Error('useVault harus dipakai di dalam VaultProvider');
  }
  return ctx;
}
