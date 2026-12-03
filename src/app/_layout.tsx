import { DarkTheme, DefaultTheme, ErrorBoundaryProps, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, useColorScheme, View } from 'react-native';
import { Button, PaperProvider, Text } from 'react-native-paper';

import { temaChiaro, temaScuro } from '@/components/theme';
import { chiediPermesso, iscrivi } from '@/notifiche/iscrizione';
import { PreferenzeProvider } from '@/PreferenzeContext';
import { Sentry } from '@/sentry';

export default Sentry.wrap(RootLayout);

function RootLayout() {
  const scuro = useColorScheme() === 'dark';
  const tema = scuro ? temaScuro : temaChiaro;
  const nav = scuro ? DarkTheme : DefaultTheme;
  useEffect(() => {
    // A ogni avvio: permesso notifiche (solo la prima volta chiede) e iscrizione all'argomento
    chiediPermesso().catch(() => {}).finally(() => iscrivi());
  }, []);
  return (
    <PaperProvider theme={tema}>
      <ThemeProvider
        value={{ ...nav, colors: { ...nav.colors, primary: tema.colors.primary, background: tema.colors.background, card: tema.colors.surface, text: tema.colors.onSurface } }}
      >
        <PreferenzeProvider>
          <StatusBar style="auto" />
          <Stack screenOptions={{ headerShadowVisible: false }}>
            <Stack.Screen name="index" options={{ title: 'CG4 · corsa delle 07:10' }} />
            <Stack.Screen name="impostazioni" options={{ title: 'Impostazioni' }} />
          </Stack>
        </PreferenzeProvider>
      </ThemeProvider>
    </PaperProvider>
  );
}

// Errore imprevisto nel disegnare una schermata: messaggio chiaro e «Riparti».
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <PaperProvider theme={temaChiaro}>
      <View style={styles.errore}>
        <Text variant="headlineSmall">Si è verificato un errore imprevisto</Text>
        <Text variant="bodyMedium">{error.message}</Text>
        <Button mode="contained" onPress={retry}>Riparti</Button>
      </View>
    </PaperProvider>
  );
}

const styles = StyleSheet.create({ errore: { flex: 1, justifyContent: 'center', padding: 24, gap: 16 } });
