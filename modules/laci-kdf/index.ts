import { requireOptionalNativeModule } from 'expo-modules-core';

interface LaciKdfNativeModule {
  pbkdf2Sha256(
    password: string,
    saltHex: string,
    iterations: number,
    dkLen: number
  ): Promise<string | null>;
}

const nativeModule = requireOptionalNativeModule<LaciKdfNativeModule>('LaciKdf');

export async function nativePbkdf2Sha256Hex(
  password: string,
  saltHex: string,
  iterations: number,
  dkLen: number
): Promise<string | null> {
  if (!nativeModule) {
    return null;
  }
  // Restrict Java PBEKeySpec(char[]) to ASCII to guarantee exact UTF-8 byte parity with RFC 2898.
  if (!/^[\x00-\x7F]*$/.test(password)) {
    return null;
  }
  try {
    return await nativeModule.pbkdf2Sha256(password, saltHex, iterations, dkLen);
  } catch {
    return null;
  }
}
