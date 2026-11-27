import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LaciMark } from '../components/LaciMark';
import { PinPad } from '../components/PinPad';
import { useVault } from '../context/VaultContext';
import { useTheme } from '../theme/ThemeContext';
import { formatRemainingSeconds } from '../utils/format';
import { hapticError } from '../utils/haptics';

export function LockScreen() {
  const theme = useTheme();
  const {
    settings,
    biometricCapability,
    lockout,
    unlockWithPin,
    unlockWithBiometrics,
  } = useVault();

  const [pin, setPin] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const autoPromptedRef = useRef(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 240,
      useNativeDriver: true,
    }).start();
  }, [fadeAnim]);

  const canUseBiometrics = settings.biometricEnabled && biometricCapability.available;
  const remainingLockMs = Math.max(0, lockout.lockoutUntil - now);
  const isLockedOut = remainingLockMs > 0;

  useEffect(() => {
    if (!isLockedOut) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isLockedOut]);

  const handleBiometric = useCallback(async () => {
    if (!canUseBiometrics || busy) return;
    setBusy(true);
    try {
      await unlockWithBiometrics();
    } finally {
      setBusy(false);
    }
  }, [canUseBiometrics, busy, unlockWithBiometrics]);

  useEffect(() => {
    if (canUseBiometrics && !autoPromptedRef.current) {
      autoPromptedRef.current = true;
      const timer = setTimeout(() => {
        handleBiometric();
      }, 180);
      return () => clearTimeout(timer);
    }
  }, [canUseBiometrics, handleBiometric]);

  const handlePinComplete = async (enteredPin: string) => {
    if (isLockedOut || busy) return;
    setBusy(true);
    setErrorText(null);
    try {
      const result = await unlockWithPin(enteredPin);
      if (!result.ok) {
        hapticError();
        setShakeKey((k) => k + 1);
        setPin('');
        setNow(Date.now());
        setErrorText(result.error || 'PIN salah');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <Animated.View style={[styles.inner, { opacity: fadeAnim }]}>
        <View style={styles.headerBlock}>
          <View style={styles.markWrap}>
            <LaciMark size={56} />
          </View>
          <Text style={[styles.title, { color: theme.textPrimary }]}>Laci</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            {isLockedOut
              ? `Coba lagi dalam ${formatRemainingSeconds(remainingLockMs)}`
              : 'Masukkan PIN untuk membuka'}
          </Text>
        </View>

        <PinPad
          value={pin}
          onChange={(v) => {
            setPin(v);
            if (errorText) setErrorText(null);
          }}
          onComplete={handlePinComplete}
          errorText={
            isLockedOut
              ? `Terlalu banyak percobaan salah (${formatRemainingSeconds(remainingLockMs)})`
              : errorText
          }
          shakeKey={shakeKey}
          disabled={isLockedOut}
          busy={busy}
          showBiometric={canUseBiometrics}
          onBiometricPress={handleBiometric}
        />

        <View style={styles.footerBlock}>
          <Text style={[styles.footerHint, { color: theme.textTertiary }]}>
            {canUseBiometrics
              ? `Ketuk ikon sidik jari untuk membuka dengan ${biometricCapability.label}`
              : 'Terenkripsi lokal di perangkat Anda'}
          </Text>
        </View>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  inner: {
    flex: 1,
    justifyContent: 'space-between',
    paddingVertical: 24,
  },
  headerBlock: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingTop: 28,
  },
  markWrap: {
    marginBottom: 16,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 15,
    marginTop: 6,
    textAlign: 'center',
  },
  footerBlock: {
    alignItems: 'center',
    paddingHorizontal: 32,
    minHeight: 32,
    justifyContent: 'center',
  },
  footerHint: {
    fontSize: 12.5,
    textAlign: 'center',
  },
});
