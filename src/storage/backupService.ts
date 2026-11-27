import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { Category, VaultItem } from '../types/vault';
import { createEncryptedBackupString } from './backupCrypto';

function makeBackupFilename(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
  return `laci-backup-${stamp}.laci`;
}

export async function exportEncryptedBackupFile(
  categories: Category[],
  items: VaultItem[],
  secret: string
): Promise<string> {
  const content = await createEncryptedBackupString(categories, items, secret);
  const filename = makeBackupFilename();
  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true });
  await file.write(content);

  try {
    const canShare = await Sharing.isAvailableAsync();
    if (!canShare) {
      throw new Error('Fitur berbagi file tidak tersedia di perangkat ini');
    }
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/octet-stream',
      dialogTitle: 'Simpan Cadangan Terenkripsi Laci',
      UTI: 'public.data',
    });
    return filename;
  } finally {
    try {
      if (file.exists) {
        file.delete();
      }
    } catch {
      // Best-effort cleanup of temp cache file.
    }
  }
}

export async function pickBackupFile(): Promise<{ name: string; content: string } | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  const file = new File(asset.uri);
  const content = await file.text();

  return {
    name: asset.name || 'backup.laci',
    content,
  };
}
