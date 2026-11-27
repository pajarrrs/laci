export type CategoryKind = 'general' | 'bank';

export type CategoryIconName =
  | 'landmark'
  | 'mail'
  | 'user'
  | 'file-text'
  | 'credit-card'
  | 'shield'
  | 'wallet'
  | 'briefcase'
  | 'wifi'
  | 'globe'
  | 'home'
  | 'key'
  | 'smartphone'
  | 'heart'
  | 'folder';

export type CategoryColorKey =
  | 'blue'
  | 'red'
  | 'indigo'
  | 'amber'
  | 'emerald'
  | 'teal'
  | 'slate'
  | 'rose';

export interface CategoryPayload {
  name: string;
  icon: CategoryIconName;
  color: CategoryColorKey;
  kind: CategoryKind;
  isDefault?: boolean;
}

export interface Category extends CategoryPayload {
  id: string;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface VaultItemPayload {
  title: string;
  username?: string;
  password?: string;
  accountNumber?: string;
  cardNumber?: string;
  notes?: string;
}

export interface VaultItem extends VaultItemPayload {
  id: string;
  categoryId: string;
  isPinned: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface VaultItemInput {
  categoryId: string;
  title: string;
  username?: string;
  password?: string;
  accountNumber?: string;
  cardNumber?: string;
  notes?: string;
  isPinned?: boolean;
}

export type ThemeMode = 'system' | 'light' | 'dark';

export type AutoLockSeconds = 0 | 30 | 60 | 300;

export interface SecuritySettings {
  biometricEnabled: boolean;
  autoLockSeconds: AutoLockSeconds;
  preventScreenshots: boolean;
  clearClipboardSeconds: 0 | 30 | 60;
  themeMode: ThemeMode;
}

export interface LockoutState {
  failedAttempts: number;
  lockoutUntil: number;
}

export interface BackupEnvelope {
  app: 'laci';
  formatVersion: 1;
  exportedAt: string;
  kdf: 'pbkdf2-sha256';
  iterations: number;
  salt: string;
  ciphertext: string;
}

export interface BackupPlaintextPayload {
  exportedAt: string;
  categories: Category[];
  items: VaultItem[];
}
