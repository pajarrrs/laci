import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { base64ToBytes, bytesToBase64 } from '../crypto/vaultCrypto';

const BIOMETRIC_DEK_KEY = 'laci_bio_dek_v1';
const SECURE_STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainService: 'com.laci.vault.biometric',
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export interface BiometricCapability {
  available: boolean;
  label: string;
}

export async function getBiometricCapability(): Promise<BiometricCapability> {
  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    if (!hasHardware) {
      return { available: false, label: 'Biometrik' };
    }
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();
    if (!isEnrolled) {
      return { available: false, label: 'Biometrik' };
    }
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    const hasFace = types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
    const hasFingerprint = types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT);
    const label = hasFingerprint ? 'Sidik Jari' : hasFace ? 'Pengenalan Wajah' : 'Biometrik';
    return { available: true, label };
  } catch {
    return { available: false, label: 'Biometrik' };
  }
}

export async function promptBiometricAuth(promptMessage: string): Promise<boolean> {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel: 'Gunakan PIN',
      fallbackLabel: 'Gunakan PIN',
      disableDeviceFallback: true,
    });
    return result.success;
  } catch {
    return false;
  }
}

export async function storeDekForBiometrics(dek: Uint8Array): Promise<void> {
  await SecureStore.setItemAsync(BIOMETRIC_DEK_KEY, bytesToBase64(dek), SECURE_STORE_OPTIONS);
}

export async function clearBiometricDek(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(BIOMETRIC_DEK_KEY, SECURE_STORE_OPTIONS);
  } catch {
    // Key may not exist yet; safe to ignore on cleanup.
  }
}

export async function unlockDekWithBiometrics(): Promise<Uint8Array | null> {
  const stored = await SecureStore.getItemAsync(BIOMETRIC_DEK_KEY, SECURE_STORE_OPTIONS);
  if (!stored) {
    return null;
  }
  const authenticated = await promptBiometricAuth('Buka Laci');
  if (!authenticated) {
    return null;
  }
  try {
    return base64ToBytes(stored);
  } catch {
    return null;
  }
}
