import { gcm } from '@noble/ciphers/aes.js';
import { pbkdf2 } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';

export const PIN_LENGTH = 6;
export const DEFAULT_KDF_ITERATIONS = 80_000;
const DEK_BYTES = 32;
const SALT_BYTES = 16;
const NONCE_BYTES = 12;
const CIPHER_VERSION = 'v1';

export type RandomBytesProvider = (byteLength: number) => Uint8Array;
export type Pbkdf2HexProvider = (
  secret: string,
  saltHex: string,
  iterations: number,
  dkLen: number
) => Promise<string | null>;

let customRandomBytesProvider: RandomBytesProvider | null = null;
let customPbkdf2Provider: Pbkdf2HexProvider | null = null;

// Allows registering expo-crypto hardware CSPRNG at app startup while keeping crypto pure for tests.
export function registerRandomBytesProvider(provider: RandomBytesProvider): void {
  customRandomBytesProvider = provider;
}

// Allows registering native BoringSSL/OpenSSL PBKDF2-HMAC-SHA256 off the JS thread on Android.
export function registerPbkdf2Provider(provider: Pbkdf2HexProvider): void {
  customPbkdf2Provider = provider;
}

export function getSecureRandomBytes(byteLength: number): Uint8Array {
  if (customRandomBytesProvider) {
    const out = customRandomBytesProvider(byteLength);
    if (out.length !== byteLength) {
      throw new Error('Random byte provider returned unexpected length');
    }
    return out;
  }
  const webCrypto = globalThis.crypto;
  if (webCrypto && typeof webCrypto.getRandomValues === 'function') {
    const buf = new Uint8Array(byteLength);
    webCrypto.getRandomValues(buf);
    return buf;
  }
  throw new Error('No cryptographically secure random generator registered');
}

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function bytesToBase64(bytes: Uint8Array): string {
  let out = '';
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const a = bytes[i];
    const b = i + 1 < len ? bytes[i + 1] : 0;
    const c = i + 2 < len ? bytes[i + 2] : 0;
    const triple = (a << 16) | (b << 8) | c;
    out += B64_CHARS[(triple >> 18) & 63];
    out += B64_CHARS[(triple >> 12) & 63];
    out += i + 1 < len ? B64_CHARS[(triple >> 6) & 63] : '=';
    out += i + 2 < len ? B64_CHARS[triple & 63] : '=';
  }
  return out;
}

export function base64ToBytes(input: string): Uint8Array {
  const clean = input.replace(/\s+/g, '');
  if (clean.length % 4 !== 0) {
    throw new Error('Invalid base64 length');
  }
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  const outLen = (clean.length / 4) * 3 - padding;
  const out = new Uint8Array(outLen);
  let outIdx = 0;

  for (let i = 0; i < clean.length; i += 4) {
    const v0 = B64_CHARS.indexOf(clean[i]);
    const v1 = B64_CHARS.indexOf(clean[i + 1]);
    const v2 = clean[i + 2] === '=' ? 0 : B64_CHARS.indexOf(clean[i + 2]);
    const v3 = clean[i + 3] === '=' ? 0 : B64_CHARS.indexOf(clean[i + 3]);
    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) {
      throw new Error('Invalid base64 character');
    }
    const triple = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    if (outIdx < outLen) out[outIdx++] = (triple >> 16) & 255;
    if (outIdx < outLen) out[outIdx++] = (triple >> 8) & 255;
    if (outIdx < outLen) out[outIdx++] = triple & 255;
  }
  return out;
}

export function bytesToUtf8(bytes: Uint8Array): string {
  if (typeof TextDecoder !== 'undefined') {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  }
  let out = '';
  let i = 0;
  while (i < bytes.length) {
    const b0 = bytes[i++];
    if (b0 < 0x80) {
      out += String.fromCharCode(b0);
    } else if (b0 < 0xe0) {
      const b1 = bytes[i++];
      out += String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f));
    } else if (b0 < 0xf0) {
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      out += String.fromCharCode(((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f));
    } else {
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      const b3 = bytes[i++];
      const cp = (((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f)) - 0x10000;
      out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
    }
  }
  return out;
}

export function generateSaltHex(): string {
  return bytesToHex(getSecureRandomBytes(SALT_BYTES));
}

export function generateDek(): Uint8Array {
  return getSecureRandomBytes(DEK_BYTES);
}

export function generateId(prefix: string): string {
  return `${prefix}_${bytesToHex(getSecureRandomBytes(10))}`;
}

export function isValidPin(pin: string): boolean {
  return /^\d{6}$/.test(pin);
}

export async function deriveKeyFromSecret(
  secret: string,
  saltHex: string,
  iterations: number = DEFAULT_KDF_ITERATIONS
): Promise<Uint8Array> {
  if (customPbkdf2Provider) {
    const derivedHex = await customPbkdf2Provider(secret, saltHex, iterations, DEK_BYTES);
    if (derivedHex && derivedHex.length === DEK_BYTES * 2) {
      return hexToBytes(derivedHex);
    }
  }
  const saltBytes = hexToBytes(saltHex);
  return pbkdf2(sha256, utf8ToBytes(secret), saltBytes, {
    c: iterations,
    dkLen: DEK_BYTES,
  });
}

export function encryptBytes(plaintext: Uint8Array, key: Uint8Array, aad?: string): string {
  const nonce = getSecureRandomBytes(NONCE_BYTES);
  const aadBytes = aad ? utf8ToBytes(aad) : undefined;
  const sealed = gcm(key, nonce, aadBytes).encrypt(plaintext);
  return `${CIPHER_VERSION}:${bytesToBase64(nonce)}:${bytesToBase64(sealed)}`;
}

export function decryptBytes(encoded: string, key: Uint8Array, aad?: string): Uint8Array {
  const parts = encoded.split(':');
  if (parts.length !== 3 || parts[0] !== CIPHER_VERSION) {
    throw new Error('Format enkripsi tidak dikenali');
  }
  const nonce = base64ToBytes(parts[1]);
  const ciphertext = base64ToBytes(parts[2]);
  if (nonce.length !== NONCE_BYTES) {
    throw new Error('Nonce enkripsi tidak valid');
  }
  const aadBytes = aad ? utf8ToBytes(aad) : undefined;
  return gcm(key, nonce, aadBytes).decrypt(ciphertext);
}

export function encryptJson<T>(data: T, key: Uint8Array, aad?: string): string {
  const jsonBytes = utf8ToBytes(JSON.stringify(data));
  return encryptBytes(jsonBytes, key, aad);
}

export function decryptJson<T>(encoded: string, key: Uint8Array, aad?: string): T {
  const plainBytes = decryptBytes(encoded, key, aad);
  return JSON.parse(bytesToUtf8(plainBytes)) as T;
}

export async function wrapDekWithPin(
  dek: Uint8Array,
  pin: string,
  saltHex: string,
  iterations: number = DEFAULT_KDF_ITERATIONS
): Promise<string> {
  const kek = await deriveKeyFromSecret(pin, saltHex, iterations);
  try {
    return encryptBytes(dek, kek, 'laci-dek-v1');
  } finally {
    kek.fill(0);
  }
}

export async function unwrapDekWithPin(
  wrappedDek: string,
  pin: string,
  saltHex: string,
  iterations: number
): Promise<Uint8Array | null> {
  const kek = await deriveKeyFromSecret(pin, saltHex, iterations);
  try {
    return decryptBytes(wrappedDek, kek, 'laci-dek-v1');
  } catch {
    return null;
  } finally {
    kek.fill(0);
  }
}

const PASSWORD_LOWER = 'abcdefghjkmnpqrstuvwxyz';
const PASSWORD_UPPER = 'ABCDEFGHJKMNPQRSTUVWXYZ';
const PASSWORD_DIGITS = '23456789';
const PASSWORD_SYMBOLS = '!@#$%&*-_';

export function generateStrongPassword(length: number = 16): string {
  const pools = [PASSWORD_LOWER, PASSWORD_UPPER, PASSWORD_DIGITS, PASSWORD_SYMBOLS];
  const all = pools.join('');
  const chars: string[] = [];

  // Guarantee at least one character from each class without visually ambiguous glyphs (0/O, 1/l/I).
  for (const pool of pools) {
    const idx = getSecureRandomBytes(1)[0] % pool.length;
    chars.push(pool[idx]);
  }
  while (chars.length < length) {
    const idx = getSecureRandomBytes(1)[0] % all.length;
    chars.push(all[idx]);
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = getSecureRandomBytes(1)[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export function wipeBytes(buf: Uint8Array | null | undefined): void {
  if (buf) {
    buf.fill(0);
  }
}
