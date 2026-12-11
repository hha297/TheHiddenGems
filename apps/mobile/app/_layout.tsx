import 'react-native-gesture-handler';

import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  JetBrainsMono_400Regular,
  JetBrainsMono_500Medium,
  JetBrainsMono_600SemiBold,
  JetBrainsMono_700Bold,
} from '@expo-google-fonts/jetbrains-mono';
import { Tiny5_400Regular } from '@expo-google-fonts/tiny5';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { AppProviders, useAppChrome } from '@/components/providers/AppProviders';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** Cold start lands on Explore map, not auth. */
export const unstable_settings = {
  initialRouteName: '(tabs)',
};

function StatusBarBridge() {
  const { themeMode } = useAppChrome();
  return <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />;
}

function RootStack() {
  const { colors } = useAppChrome();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="(auth)" options={{ presentation: 'card' }} />
      <Stack.Screen name="places/[slug]" />
      <Stack.Screen name="create/place" />
      <Stack.Screen name="create/post" />
      <Stack.Screen name="create/collection" />
      <Stack.Screen name="collections/index" />
      <Stack.Screen name="collections/[id]" />
      <Stack.Screen name="explore" />
      <Stack.Screen name="feed" />
      <Stack.Screen name="notifications" />
      <Stack.Screen name="settings" />
      <Stack.Screen name="users/[username]" />
    </Stack>
  );
}

export default function RootLayout() {
  const [loaded] = useFonts({
    JetBrainsMono: JetBrainsMono_400Regular,
    'JetBrainsMono-Medium': JetBrainsMono_500Medium,
    'JetBrainsMono-SemiBold': JetBrainsMono_600SemiBold,
    'JetBrainsMono-Bold': JetBrainsMono_700Bold,
    'Tiny5-Regular': Tiny5_400Regular,
  });

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return (
    <AppProviders>
      <StatusBarBridge />
      <RootStack />
    </AppProviders>
  );
}
