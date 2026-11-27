import { Delete, Fingerprint } from 'lucide-react-native';
import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { PIN_LENGTH } from '../crypto/vaultCrypto';
import { useTheme } from '../theme/ThemeContext';
import { hapticLight } from '../utils/haptics';

const ROWS: (string | 'bio' | 'del')[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['bio', '0', 'del'],
];

const SUB_LABELS: Record<string, string> = {
  '2': 'ABC',
  '3': 'DEF',
  '4': 'GHI',
  '5': 'JKL',
  '6': 'MNO',
  '7': 'PQRS',
  '8': 'TUV',
  '9': 'WXYZ',
};

export function PinPad({
  value,
  onChange,
  onComplete,
  errorText,
  shakeKey = 0,
  disabled = false,
  busy = false,
  showBiometric = false,
  onBiometricPress,
}: {
  value: string;
  onChange: (next: string) => void;
  onComplete?: (pin: string) => void;
  errorText?: string | null;
  shakeKey?: number;
  disabled?: boolean;
  busy?: boolean;
  showBiometric?: boolean;
  onBiometricPress?: () => void;
}) {
  const theme = useTheme();
  const shakeX = useRef(new Animated.Value(0)).current;
  const dotScales = useRef(
    Array.from({ length: PIN_LENGTH }, () => new Animated.Value(1))
  ).current;

  useEffect(() => {
    if (shakeKey > 0) {
      Animated.sequence([
        Animated.timing(shakeX, { toValue: -12, duration: 55, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: 12, duration: 55, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: -9, duration: 50, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: 9, duration: 50, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: 0, duration: 45, useNativeDriver: true }),
      ]).start();
    }
  }, [shakeKey, shakeX]);

  useEffect(() => {
    const idx = value.length - 1;
    if (idx >= 0 && idx < PIN_LENGTH) {
      dotScales[idx].setValue(0.65);
      Animated.spring(dotScales[idx], {
        toValue: 1,
        tension: 220,
        friction: 11,
        useNativeDriver: true,
      }).start();
    }
  }, [value.length, dotScales]);

  const handleDigit = (digit: string) => {
    if (disabled || busy || value.length >= PIN_LENGTH) return;
    hapticLight();
    const next = value + digit;
    onChange(next);
    if (next.length === PIN_LENGTH && onComplete) {
      setTimeout(() => onComplete(next), 55);
    }
  };

  const handleBackspace = () => {
    if (disabled || busy || value.length === 0) return;
    hapticLight();
    onChange(value.slice(0, -1));
  };

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.dotsRow, { transform: [{ translateX: shakeX }] }]}>
        {Array.from({ length: PIN_LENGTH }).map((_, i) => {
          const filled = i < value.length;
          return (
            <Animated.View
              key={i}
              style={[
                styles.dot,
                {
                  borderColor: errorText
                    ? theme.destructive
                    : filled
                      ? theme.textPrimary
                      : theme.textTertiary,
                  backgroundColor: filled
                    ? errorText
                      ? theme.destructive
                      : theme.textPrimary
                    : 'transparent',
                  transform: [{ scale: dotScales[i] }],
                },
              ]}
            />
          );
        })}
      </Animated.View>

      <View style={styles.statusSlot}>
        {busy ? (
          <ActivityIndicator size="small" color={theme.accent} />
        ) : errorText ? (
          <Text style={[styles.errorText, { color: theme.destructive }]}>{errorText}</Text>
        ) : null}
      </View>

      <View style={styles.grid}>
        {ROWS.map((row, rowIdx) => (
          <View key={rowIdx} style={styles.row}>
            {row.map((key) => {
              if (key === 'bio') {
                if (!showBiometric || !onBiometricPress) {
                  return <View key="empty" style={styles.keyPlaceholder} />;
                }
                return (
                  <Pressable
                    key="bio"
                    onPress={onBiometricPress}
                    disabled={disabled || busy}
                    accessibilityLabel="Buka dengan biometrik"
                    style={({ pressed }) => [
                      styles.actionKey,
                      pressed && { opacity: 0.55 },
                    ]}
                  >
                    <Fingerprint size={30} color={theme.accent} strokeWidth={1.7} />
                  </Pressable>
                );
              }

              if (key === 'del') {
                return (
                  <Pressable
                    key="del"
                    onPress={handleBackspace}
                    onLongPress={() => {
                      if (!disabled && !busy && value.length > 0) {
                        hapticLight();
                        onChange('');
                      }
                    }}
                    disabled={disabled || busy || value.length === 0}
                    accessibilityLabel="Hapus digit"
                    style={({ pressed }) => [
                      styles.actionKey,
                      (disabled || value.length === 0) && { opacity: 0.28 },
                      pressed && { opacity: 0.5 },
                    ]}
                  >
                    <Delete size={26} color={theme.textPrimary} strokeWidth={1.75} />
                  </Pressable>
                );
              }

              return (
                <Pressable
                  key={key}
                  onPress={() => handleDigit(key)}
                  disabled={disabled || busy}
                  style={({ pressed }) => [
                    styles.digitKey,
                    {
                      backgroundColor: pressed ? theme.keypadPressed : theme.keypadBg,
                      opacity: disabled ? 0.45 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.digitText, { color: theme.textPrimary }]}>{key}</Text>
                  {SUB_LABELS[key] ? (
                    <Text style={[styles.subLabel, { color: theme.textTertiary }]}>
                      {SUB_LABELS[key]}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const KEY_SIZE = 74;

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    width: '100%',
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 18,
    marginBottom: 14,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
  },
  statusSlot: {
    height: 26,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    paddingHorizontal: 24,
  },
  errorText: {
    fontSize: 13.5,
    fontWeight: '500',
    textAlign: 'center',
  },
  grid: {
    gap: 14,
  },
  row: {
    flexDirection: 'row',
    gap: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digitKey: {
    width: KEY_SIZE,
    height: KEY_SIZE,
    borderRadius: KEY_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digitText: {
    fontSize: 29,
    fontWeight: '400',
    lineHeight: 33,
  },
  subLabel: {
    fontSize: 9.5,
    fontWeight: '600',
    letterSpacing: 1.4,
    marginTop: 1,
  },
  actionKey: {
    width: KEY_SIZE,
    height: KEY_SIZE,
    borderRadius: KEY_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyPlaceholder: {
    width: KEY_SIZE,
    height: KEY_SIZE,
  },
});
