import {
  DEFAULT_KDF_ITERATIONS,
  decryptJson,
  deriveKeyFromSecret,
  encryptJson,
  generateSaltHex,
  wipeBytes,
} from '../crypto/vaultCrypto';
import type {
  BackupEnvelope,
  BackupPlaintextPayload,
  Category,
  VaultItem,
} from '../types/vault';

const BACKUP_AAD = 'laci-backup-v1';

export async function createEncryptedBackupString(
  categories: Category[],
  items: VaultItem[],
  secret: string
): Promise<string> {
  if (!secret || secret.length < 6) {
    throw new Error('Kata sandi cadangan minimal 6 karakter');
  }
  const salt = generateSaltHex();
  const exportedAt = new Date().toISOString();
  const payload: BackupPlaintextPayload = {
    exportedAt,
    categories,
    items,
  };
  const key = await deriveKeyFromSecret(secret, salt, DEFAULT_KDF_ITERATIONS);
  try {
    const ciphertext = encryptJson(payload, key, BACKUP_AAD);
    const envelope: BackupEnvelope = {
      app: 'laci',
      formatVersion: 1,
      exportedAt,
      kdf: 'pbkdf2-sha256',
      iterations: DEFAULT_KDF_ITERATIONS,
      salt,
      ciphertext,
    };
    return JSON.stringify(envelope, null, 2);
  } finally {
    wipeBytes(key);
  }
}

export function validateBackupEnvelope(rawText: string): BackupEnvelope {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('File tidak valid atau bukan cadangan Laci');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Format file cadangan tidak dikenali');
  }
  const obj = parsed as Partial<BackupEnvelope>;
  if (
    obj.app !== 'laci' ||
    obj.formatVersion !== 1 ||
    obj.kdf !== 'pbkdf2-sha256' ||
    typeof obj.iterations !== 'number' ||
    obj.iterations < 10_000 ||
    obj.iterations > 1_000_000 ||
    typeof obj.salt !== 'string' ||
    typeof obj.ciphertext !== 'string'
  ) {
    throw new Error('Format cadangan Laci tidak didukung atau rusak');
  }

  return obj as BackupEnvelope;
}

export async function decryptBackupEnvelope(
  envelope: BackupEnvelope,
  secret: string
): Promise<BackupPlaintextPayload> {
  const key = await deriveKeyFromSecret(secret, envelope.salt, envelope.iterations);
  try {
    const data = decryptJson<BackupPlaintextPayload>(envelope.ciphertext, key, BACKUP_AAD);
    if (!data || !Array.isArray(data.categories) || !Array.isArray(data.items)) {
      throw new Error('Isi cadangan rusak');
    }
    return data;
  } catch {
    throw new Error('PIN atau kata sandi cadangan salah');
  } finally {
    wipeBytes(key);
  }
}
