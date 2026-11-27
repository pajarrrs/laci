import { Platform } from 'react-native';

export const MONO_FONT = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

export function digitsOnly(input: string): string {
  return input.replace(/\D/g, '');
}

export function formatCardNumberInput(input: string): string {
  const digits = digitsOnly(input).slice(0, 19);
  return digits.replace(/(.{4})/g, '$1 ').trim();
}

export function maskCardNumber(input: string): string {
  const digits = digitsOnly(input);
  if (digits.length <= 4) {
    return digits;
  }
  const last4 = digits.slice(-4);
  return `••••  ••••  ••••  ${last4}`;
}

export function maskAccountPreview(input: string): string {
  const cleaned = input.replace(/\s+/g, '');
  if (cleaned.length <= 4) {
    return cleaned;
  }
  return `•••• ${cleaned.slice(-4)}`;
}

export function maskPassword(lengthHint?: number): string {
  const count = Math.min(Math.max(lengthHint ?? 10, 8), 14);
  return '•'.repeat(count);
}

const MONTHS_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

export function formatDateShort(timestamp: number): string {
  const d = new Date(timestamp);
  const now = new Date();
  const sameDay =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();

  if (sameDay) {
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `Hari ini, ${hh}:${mm}`;
  }

  const yearPart = d.getFullYear() === now.getFullYear() ? '' : ` ${d.getFullYear()}`;
  return `${d.getDate()} ${MONTHS_ID[d.getMonth()]}${yearPart}`;
}

export function formatRemainingSeconds(ms: number): string {
  const totalSec = Math.max(1, Math.ceil(ms / 1000));
  if (totalSec < 60) {
    return `${totalSec} detik`;
  }
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return secs > 0 ? `${mins} menit ${secs} detik` : `${mins} menit`;
}
