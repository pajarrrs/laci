import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { CSV_TEMPLATE_CONTENT, CSV_TEMPLATE_FILENAME } from './csvParser';

export async function shareCsvTemplateFile(): Promise<string> {
  const file = new File(Paths.cache, CSV_TEMPLATE_FILENAME);
  file.create({ overwrite: true });
  // Prepend UTF-8 BOM so Microsoft Excel preserves UTF-8 characters cleanly.
  await file.write(`\uFEFF${CSV_TEMPLATE_CONTENT}`);

  try {
    const canShare = await Sharing.isAvailableAsync();
    if (!canShare) {
      throw new Error('Fitur berbagi file tidak tersedia di perangkat ini');
    }
    await Sharing.shareAsync(file.uri, {
      mimeType: 'text/csv',
      dialogTitle: 'Simpan Template CSV Laci',
      UTI: 'public.comma-separated-values-text',
    });
    return CSV_TEMPLATE_FILENAME;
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

export async function pickCsvFile(): Promise<{ name: string; content: string } | null> {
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
    name: asset.name || 'import.csv',
    content,
  };
}
