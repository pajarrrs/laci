import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CopyToast } from './src/components/CopyToast';
import { LaciMark } from './src/components/LaciMark';
import { VaultProvider, useVault } from './src/context/VaultContext';
import type { RootStackParamList } from './src/navigation/types';
import { BackupScreen } from './src/screens/BackupScreen';
import { CategoriesScreen } from './src/screens/CategoriesScreen';
import { ChangePinScreen } from './src/screens/ChangePinScreen';
import { CsvImportScreen } from './src/screens/CsvImportScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { ItemDetailScreen } from './src/screens/ItemDetailScreen';
import { ItemFormScreen } from './src/screens/ItemFormScreen';
import { LockScreen } from './src/screens/LockScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { SetupPinScreen } from './src/screens/SetupPinScreen';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';

SplashScreen.preventAutoHideAsync().catch(() => undefined);
SplashScreen.setOptions({ duration: 280, fade: true });

const Stack = createNativeStackNavigator<RootStackParamList>();

function AppShell() {
  const theme = useTheme();
  const { status, toastMessage } = useVault();
  const splashHiddenRef = useRef(false);
  const layoutReadyRef = useRef(false);

  const tryHideSplash = useCallback(() => {
    if (splashHiddenRef.current || status === 'loading' || !layoutReadyRef.current) {
      return;
    }
    splashHiddenRef.current = true;
    SplashScreen.hideAsync().catch(() => undefined);
  }, [status]);

  useEffect(() => {
    tryHideSplash();
  }, [tryHideSplash]);

  const handleRootLayout = useCallback(() => {
    layoutReadyRef.current = true;
    tryHideSplash();
  }, [tryHideSplash]);

  const navTheme = useMemo(
    () => ({
      ...DefaultTheme,
      dark: theme.isDark,
      colors: {
        ...DefaultTheme.colors,
        primary: theme.accent,
        background: theme.background,
        card: theme.surface,
        text: theme.textPrimary,
        border: theme.separator,
        notification: theme.destructive,
      },
    }),
    [theme]
  );

  return (
    <View
      onLayout={handleRootLayout}
      style={[styles.root, { backgroundColor: theme.background }]}
    >
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />

      {status === 'loading' ? (
        <View style={styles.splashFallback}>
          <LaciMark size={74} />
          <Text style={[styles.splashWordmark, { color: theme.textPrimary }]}>Laci</Text>
        </View>
      ) : status === 'setup' ? (
        <SetupPinScreen />
      ) : status === 'locked' ? (
        <LockScreen />
      ) : (
        <NavigationContainer theme={navTheme}>
          <Stack.Navigator
            screenOptions={{
              headerShown: false,
              animation: 'slide_from_right',
              contentStyle: { backgroundColor: theme.background },
            }}
          >
            <Stack.Screen name="Home" component={HomeScreen} />
            <Stack.Screen name="ItemDetail" component={ItemDetailScreen} />
            <Stack.Screen
              name="ItemForm"
              component={ItemFormScreen}
              options={{
                presentation: 'modal',
                animation: 'slide_from_bottom',
              }}
            />
            <Stack.Screen name="Settings" component={SettingsScreen} />
            <Stack.Screen name="Categories" component={CategoriesScreen} />
            <Stack.Screen name="ChangePin" component={ChangePinScreen} />
            <Stack.Screen name="Backup" component={BackupScreen} />
            <Stack.Screen name="CsvImport" component={CsvImportScreen} />
          </Stack.Navigator>
        </NavigationContainer>
      )}

      <CopyToast message={toastMessage} />
    </View>
  );
}

function ThemedRoot() {
  const { settings } = useVault();
  return (
    <ThemeProvider themeMode={settings.themeMode}>
      <AppShell />
    </ThemeProvider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <VaultProvider>
        <ThemedRoot />
      </VaultProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  splashFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  splashWordmark: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
});
