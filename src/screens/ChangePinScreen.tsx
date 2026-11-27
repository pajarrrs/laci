import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ArrowLeft } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PinPad } from '../components/PinPad';
import { useVault } from '../context/VaultContext';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme/ThemeContext';
import { hapticError, hapticSuccess } from '../utils/haptics';

type Props = NativeStackScreenProps<RootStackParamList, 'ChangePin'>;

type ChangeStep = 'current' | 'new' | 'confirm';

export function ChangePinScreen({ navigation }: Props) {
  const theme = useTheme();
  const { updatePin, showToast } = useVault();

  const [step, setStep] = useState<ChangeStep>('current');
  const [currentPin, setCurrentPin] = useState('');
  const [nextPin, setNextPin] = useState('');
  const [input, setInput] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [busy, setBusy] = useState(false);

  const handleComplete = async (entered: string) => {
    if (step === 'current') {
      setCurrentPin(entered);
      setInput('');
      setErrorText(null);
      setStep('new');
      return;
    }

    if (step === 'new') {
      if (entered === currentPin) {
        hapticError();
        setShakeKey((k) => k + 1);
        setInput('');
        setErrorText('PIN baru harus berbeda dari PIN saat ini');
        return;
      }
      setNextPin(entered);
      setInput('');
      setErrorText(null);
      setStep('confirm');
      return;
    }

    if (entered !== nextPin) {
      hapticError();
      setShakeKey((k) => k + 1);
      setInput('');
      setErrorText('Konfirmasi PIN tidak cocok');
      return;
    }

    setBusy(true);
    setErrorText(null);
    try {
      const ok = await updatePin(currentPin, entered);
      if (!ok) {
        hapticError();
        setShakeKey((k) => k + 1);
        setStep('current');
        setCurrentPin('');
        setNextPin('');
        setInput('');
        setErrorText('PIN saat ini salah. Silakan ulangi.');
        return;
      }
      hapticSuccess();
      showToast('PIN utama diperbarui');
      navigation.goBack();
    } catch {
      setErrorText('Gagal mengubah PIN. Coba lagi.');
      setInput('');
    } finally {
      setBusy(false);
    }
  };

  const title =
    step === 'current'
      ? 'Masukkan PIN Saat Ini'
      : step === 'new'
        ? 'Masukkan PIN Baru'
        : 'Konfirmasi PIN Baru';

  const subtitle =
    step === 'current'
      ? 'Verifikasi 6 digit PIN yang sedang digunakan.'
      : step === 'new'
        ? 'Pilih 6 digit PIN baru untuk Laci.'
        : 'Masukkan ulang 6 digit PIN baru Anda.';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.navBar}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn} hitSlop={8}>
          <ArrowLeft size={21} color={theme.accent} strokeWidth={2.1} />
          <Text style={[styles.backText, { color: theme.accent }]}>Pengaturan</Text>
        </Pressable>
      </View>

      <View style={styles.body}>
        <View style={styles.headerBlock}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>{subtitle}</Text>
        </View>

        <PinPad
          value={input}
          onChange={(v) => {
            setInput(v);
            if (errorText) setErrorText(null);
          }}
          onComplete={handleComplete}
          errorText={errorText}
          shakeKey={shakeKey}
          busy={busy}
        />

        <View style={styles.footerSlot} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  backText: {
    fontSize: 16.5,
    fontWeight: '500',
  },
  body: {
    flex: 1,
    justifyContent: 'space-between',
    paddingVertical: 24,
  },
  headerBlock: {
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  title: {
    fontSize: 23,
    fontWeight: '700',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14.5,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
  },
  footerSlot: {
    height: 24,
  },
});
