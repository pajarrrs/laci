import { Fingerprint } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LaciMark } from '../components/LaciMark';
import { PinPad } from '../components/PinPad';
import { useVault } from '../context/VaultContext';
import { useTheme } from '../theme/ThemeContext';
import { hapticError } from '../utils/haptics';

type SetupStep = 'create' | 'confirm' | 'biometric';

export function SetupPinScreen() {
  const theme = useTheme();
  const { biometricCapability, setupPin } = useVault();

  const [step, setStep] = useState<SetupStep>('create');
  const [firstPin, setFirstPin] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [busy, setBusy] = useState(false);

  const finalizeSetup = async (pin: string, enableBiometrics: boolean) => {
    setBusy(true);
    setErrorText(null);
    try {
      await setupPin(pin, enableBiometrics);
    } catch {
      setBusy(false);
      setErrorText('Gagal menyiapkan brankas. Coba lagi.');
    }
  };

  const handleComplete = (entered: string) => {
    if (step === 'create') {
      setFirstPin(entered);
      setPinInput('');
      setErrorText(null);
      setStep('confirm');
      return;
    }

    if (step === 'confirm') {
      if (entered !== firstPin) {
        hapticError();
        setShakeKey((k) => k + 1);
        setErrorText('PIN tidak cocok. Ulangi konfirmasi.');
        setPinInput('');
        return;
      }

      if (biometricCapability.available) {
        setStep('biometric');
      } else {
        finalizeSetup(entered, false);
      }
    }
  };

  if (step === 'biometric') {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={styles.bioWrap}>
          <View style={[styles.bioIconWrap, { backgroundColor: theme.accentSoft }]}>
            <Fingerprint size={40} color={theme.accent} strokeWidth={1.7} />
          </View>
          <Text style={[styles.title, { color: theme.textPrimary }]}>
            Aktifkan {biometricCapability.label}?
          </Text>
          <Text style={[styles.bioSubtitle, { color: theme.textSecondary }]}>
            Buka Laci lebih cepat tanpa mengetik PIN setiap saat. PIN 6 digit tetap
            digunakan sebagai kunci utama Anda.
          </Text>

          <View style={styles.bioActions}>
            <Pressable
              onPress={() => finalizeSetup(firstPin, true)}
              disabled={busy}
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: theme.accent, opacity: pressed || busy ? 0.78 : 1 },
              ]}
            >
              {busy ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryBtnText}>
                  Aktifkan {biometricCapability.label}
                </Text>
              )}
            </Pressable>

            <Pressable
              onPress={() => finalizeSetup(firstPin, false)}
              disabled={busy}
              style={({ pressed }) => [
                styles.secondaryBtn,
                { opacity: pressed || busy ? 0.55 : 1 },
              ]}
            >
              <Text style={[styles.secondaryBtnText, { color: theme.accent }]}>
                Nanti Saja
              </Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.headerBlock}>
        <View style={styles.markWrap}>
          <LaciMark size={56} />
        </View>
        <Text style={[styles.title, { color: theme.textPrimary }]}>
          {step === 'create' ? 'Buat PIN Utama' : 'Konfirmasi PIN'}
        </Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          {step === 'create'
            ? '6 digit untuk melindungi dan mengenkripsi semua data di perangkat ini.'
            : 'Masukkan kembali 6 digit PIN yang baru Anda buat.'}
        </Text>
      </View>

      <PinPad
        value={pinInput}
        onChange={(v) => {
          setPinInput(v);
          if (errorText) setErrorText(null);
        }}
        onComplete={handleComplete}
        errorText={errorText}
        shakeKey={shakeKey}
        busy={busy}
      />

      <View style={styles.footerBlock}>
        {step === 'confirm' ? (
          <Pressable
            onPress={() => {
              setStep('create');
              setFirstPin('');
              setPinInput('');
              setErrorText(null);
            }}
            hitSlop={10}
          >
            <Text style={[styles.backLink, { color: theme.accent }]}>
              Ubah PIN sebelumnya
            </Text>
          </Pressable>
        ) : (
          <Text style={[styles.noteText, { color: theme.textTertiary }]}>
            100% offline. Ingat PIN Anda karena tidak dapat dipulihkan jika lupa.
          </Text>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
    paddingVertical: 24,
  },
  headerBlock: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingTop: 22,
  },
  markWrap: {
    marginBottom: 18,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14.5,
    lineHeight: 20.5,
    textAlign: 'center',
    marginTop: 8,
  },
  footerBlock: {
    alignItems: 'center',
    paddingHorizontal: 36,
    minHeight: 34,
    justifyContent: 'center',
  },
  noteText: {
    fontSize: 12.5,
    lineHeight: 17.5,
    textAlign: 'center',
  },
  backLink: {
    fontSize: 15,
    fontWeight: '500',
  },
  bioWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  bioIconWrap: {
    width: 82,
    height: 82,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  bioSubtitle: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 10,
  },
  bioActions: {
    width: '100%',
    marginTop: 36,
    gap: 12,
  },
  primaryBtn: {
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryBtn: {
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 16,
    fontWeight: '500',
  },
});
