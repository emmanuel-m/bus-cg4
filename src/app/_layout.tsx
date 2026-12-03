import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { PaperProvider } from 'react-native-paper';

import { Sentry } from '@/sentry';

export default Sentry.wrap(RootLayout);

function RootLayout() {
  return (
    <PaperProvider>
      <StatusBar style="auto" />
      <Stack />
    </PaperProvider>
  );
}
