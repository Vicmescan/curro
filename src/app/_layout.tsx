import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { storesReady } from '@/state/stores';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10 * 60_000,
      gcTime: 60 * 60_000,
      retry: 1,
    },
  },
});

// Revalida al volver a la app (en RN no hay eventos de foco de ventana).
AppState.addEventListener('change', (status) => focusManager.setFocused(status === 'active'));

export default function RootLayout() {
  const scheme = useColorScheme();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    storesReady.finally(() => {
      setReady(true);
      SplashScreen.hideAsync();
    });
  }, []);

  if (!ready) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
        <Stack screenOptions={{ headerBackTitle: 'Atrás' }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="job/[id]" options={{ title: 'Oferta' }} />
          <Stack.Screen name="preset/[id]" options={{ presentation: 'modal', title: 'Preset' }} />
        </Stack>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
