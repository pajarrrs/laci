import type {
  Category,
  CategoryColorKey,
  CategoryIconName,
  CategoryKind,
  VaultItem,
} from '../types/vault';

export const CSV_TEMPLATE_FILENAME = 'laci-template.csv';

export const CSV_TEMPLATE_HEADERS = [
  'kategori',
  'nama',
  'nomor_rekening',
  'nomor_kartu',
  'username',
  'password',
  'catatan',
] as const;

export const CSV_TEMPLATE_CONTENT = [
  CSV_TEMPLATE_HEADERS.join(','),
  'Bank,BCA Tabungan,0123456789,4111 2222 3333 4444,userbca,123456,Cabang Sudirman',
  'Google,Gmail Utama,,,nama@gmail.com,SandiRahasia123!,Email utama untuk pekerjaan',
  'Akun,Instagram,,,@username,,Login pakai Google (password kosong)',
  'Catatan,Wi-Fi Rumah,,,,,"SSID: RumahLt2, Pass: kopi2026"',
].join('\n') + '\n';

export interface CsvParsedRow {
  rowNumber: number;
  categoryName: string;
  title: string;
  accountNumber?: string;
  cardNumber?: string;
  username?: string;
  password?: string;
  notes?: string;
}

export interface CsvSkippedRow {
  rowNumber: number;
  reason: string;
}

export interface CsvParseSummary {
  delimiter: ',' | ';';
  rows: CsvParsedRow[];
  skippedRows: CsvSkippedRow[];
  scientificNotationCount: number;
}

type ColumnKey =
  | 'category'
  | 'title'
  | 'accountNumber'
  | 'cardNumber'
  | 'username'
  | 'password'
  | 'notes';

const HEADER_ALIASES: Record<string, ColumnKey> = {
  kategori: 'category',
  category: 'category',
  grup: 'category',
  group: 'category',
  folder: 'category',

  nama: 'title',
  judul: 'title',
  title: 'title',
  name: 'title',
  item: 'title',

  nomor_rekening: 'accountNumber',
  no_rekening: 'accountNumber',
  rekening: 'accountNumber',
  norek: 'accountNumber',
  rek: 'accountNumber',
  account_number: 'accountNumber',
  accountnumber: 'accountNumber',

  nomor_kartu: 'cardNumber',
  no_kartu: 'cardNumber',
  kartu: 'cardNumber',
  card_number: 'cardNumber',
  cardnumber: 'cardNumber',

  username: 'username',
  email: 'username',
  user: 'username',
  user_id: 'username',
  userid: 'username',
  akun: 'username',

  password: 'password',
  sandi: 'password',
  kata_sandi: 'password',
  pin: 'password',
  pass: 'password',

  catatan: 'notes',
  notes: 'notes',
  note: 'notes',
  keterangan: 'notes',
  info: 'notes',
};

function normalizeHeader(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
}

export function detectCsvDelimiter(text: string): ',' | ';' {
  const firstLine = text.split(/\r\n|\n|\r/, 1)[0] ?? '';
  let inQuotes = false;
  let commas = 0;
  let semicolons = 0;

  for (let i = 0; i < firstLine.length; i++) {
    const ch = firstLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === ',') commas++;
      else if (ch === ';') semicolons++;
    }
  }
  return semicolons > commas ? ';' : ',';
}

// RFC-4180 compliant parser supporting quoted newlines, escaped quotes (""), and , or ; delimiters.
export function parseCsvMatrix(rawInput: string): {
  delimiter: ',' | ';';
  records: { rowNumber: number; fields: string[] }[];
} {
  const text = rawInput.replace(/^\uFEFF/, '');
  const delimiter = detectCsvDelimiter(text);
  const records: { rowNumber: number; fields: string[] }[] = [];

  let fields: string[] = [];
  let current = '';
  let inQuotes = false;
  let lineNumber = 1;
  let recordStartLine = 1;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        if (ch === '\n') lineNumber++;
        current += ch;
      }
      continue;
    }

    if (ch === '"' && current.length === 0) {
      inQuotes = true;
    } else if (ch === delimiter) {
      fields.push(current);
      current = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') {
        i++;
      }
      fields.push(current);
      const hasAnyValue = fields.some((f) => f.trim().length > 0);
      if (hasAnyValue) {
        records.push({ rowNumber: recordStartLine, fields });
      }
      fields = [];
      current = '';
      lineNumber++;
      recordStartLine = lineNumber;
    } else {
      current += ch;
    }
  }

  fields.push(current);
  if (fields.some((f) => f.trim().length > 0)) {
    records.push({ rowNumber: recordStartLine, fields });
  }

  return { delimiter, records };
}

function cleanOptionalText(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function cleanNumberText(raw?: string): string | undefined {
  if (!raw) return undefined;
  // Strip Excel leading apostrophe escape (e.g. '0123456789) used to keep leading zeros.
  const trimmed = raw.trim().replace(/^'+/, '');
  return trimmed.length > 0 ? trimmed : undefined;
}

function looksLikeScientificNotation(value?: string): boolean {
  if (!value) return false;
  return /^\d+([.,]\d+)?[eE][+-]?\d+$/.test(value.trim());
}

export function parseVaultCsv(rawText: string): CsvParseSummary {
  if (!rawText || rawText.trim().length === 0) {
    throw new Error('File CSV kosong');
  }

  const { delimiter, records } = parseCsvMatrix(rawText);
  if (records.length === 0) {
    throw new Error('File CSV tidak memiliki baris data');
  }

  const headerFields = records[0].fields;
  const columnIndex: Partial<Record<ColumnKey, number>> = {};

  for (let i = 0; i < headerFields.length; i++) {
    const normalized = normalizeHeader(headerFields[i]);
    const mapped = HEADER_ALIASES[normalized];
    if (mapped && columnIndex[mapped] === undefined) {
      columnIndex[mapped] = i;
    }
  }

  if (columnIndex.title === undefined) {
    throw new Error(
      'Header CSV tidak valid. Pastikan terdapat kolom "nama" (gunakan Template CSV Laci).'
    );
  }

  const rows: CsvParsedRow[] = [];
  const skippedRows: CsvSkippedRow[] = [];
  let scientificNotationCount = 0;

  for (let i = 1; i < records.length; i++) {
    const { rowNumber, fields } = records[i];
    const getCol = (key: ColumnKey): string | undefined => {
      const idx = columnIndex[key];
      return idx !== undefined ? fields[idx] : undefined;
    };

    const title = cleanOptionalText(getCol('title'));
    if (!title) {
      skippedRows.push({ rowNumber, reason: 'Kolom nama kosong' });
      continue;
    }

    const categoryName = cleanOptionalText(getCol('category')) ?? 'Catatan';
    const accountNumber = cleanNumberText(getCol('accountNumber'));
    const cardNumber = cleanNumberText(getCol('cardNumber'));
    const username = cleanOptionalText(getCol('username'));
    const rawPassword = getCol('password');
    const password = rawPassword && rawPassword.length > 0 ? rawPassword : undefined;
    const notes = cleanOptionalText(getCol('notes'));

    if (
      looksLikeScientificNotation(accountNumber) ||
      looksLikeScientificNotation(cardNumber)
    ) {
      scientificNotationCount++;
    }

    rows.push({
      rowNumber,
      categoryName,
      title,
      accountNumber,
      cardNumber,
      username,
      password,
      notes,
    });
  }

  return {
    delimiter,
    rows,
    skippedRows,
    scientificNotationCount,
  };
}

export function inferCategoryDefaults(
  name: string,
  hasBankData: boolean,
  fallbackColorIndex: number
): { icon: CategoryIconName; color: CategoryColorKey; kind: CategoryKind } {
  const lower = name.trim().toLowerCase();
  const paletteCycle: CategoryColorKey[] = [
    'indigo',
    'teal',
    'emerald',
    'amber',
    'rose',
    'slate',
    'blue',
  ];

  if (
    hasBankData ||
    lower.includes('bank') ||
    lower.includes('rekening') ||
    lower.includes('atm')
  ) {
    return { icon: 'landmark', color: 'blue', kind: 'bank' };
  }
  if (lower.includes('kartu') || lower.includes('card')) {
    return { icon: 'credit-card', color: 'blue', kind: 'bank' };
  }
  if (
    lower.includes('wallet') ||
    lower.includes('dompet') ||
    lower.includes('gopay') ||
    lower.includes('ovo') ||
    lower.includes('dana')
  ) {
    return { icon: 'wallet', color: 'emerald', kind: 'general' };
  }
  if (lower.includes('google') || lower.includes('mail') || lower.includes('email')) {
    return { icon: 'mail', color: 'red', kind: 'general' };
  }
  if (lower.includes('wifi') || lower.includes('wi-fi') || lower.includes('internet')) {
    return { icon: 'wifi', color: 'teal', kind: 'general' };
  }
  if (lower.includes('kerja') || lower.includes('kantor') || lower.includes('work')) {
    return { icon: 'briefcase', color: 'indigo', kind: 'general' };
  }
  if (lower.includes('rumah') || lower.includes('home')) {
    return { icon: 'home', color: 'amber', kind: 'general' };
  }
  if (lower.includes('catatan') || lower.includes('note')) {
    return { icon: 'file-text', color: 'amber', kind: 'general' };
  }
  if (lower.includes('akun') || lower.includes('sosmed') || lower.includes('social')) {
    return { icon: 'user', color: 'indigo', kind: 'general' };
  }

  return {
    icon: 'folder',
    color: paletteCycle[fallbackColorIndex % paletteCycle.length],
    kind: 'general',
  };
}

export function analyzeCsvAgainstVault(
  rows: CsvParsedRow[],
  existingCategories: Category[],
  existingItems: VaultItem[]
): {
  newCategoryNames: string[];
  duplicateCount: number;
} {
  const existingCatById = new Map(existingCategories.map((c) => [c.id, c]));
  const existingCatNames = new Set(
    existingCategories.map((c) => c.name.trim().toLowerCase())
  );
  const seenNewCats = new Map<string, string>();

  const existingKeys = new Set(
    existingItems.map((it) => {
      const catName = existingCatById.get(it.categoryId)?.name ?? '';
      return `${catName.trim().toLowerCase()}::${it.title.trim().toLowerCase()}`;
    })
  );

  let duplicateCount = 0;

  for (const row of rows) {
    const lowerCat = row.categoryName.trim().toLowerCase();
    if (!existingCatNames.has(lowerCat) && !seenNewCats.has(lowerCat)) {
      seenNewCats.set(lowerCat, row.categoryName.trim());
    }
    const key = `${lowerCat}::${row.title.trim().toLowerCase()}`;
    if (existingKeys.has(key)) {
      duplicateCount++;
    }
  }

  return {
    newCategoryNames: Array.from(seenNewCats.values()),
    duplicateCount,
  };
}
