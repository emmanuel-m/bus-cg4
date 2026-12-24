// Barra in basso: Andata, Ritorno, Impostazioni (R019).
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Tabs } from 'expo-router/js-tabs';
import { ComponentProps } from 'react';
import { ColorValue, View } from 'react-native';

import { useAppTheme } from '@/components/theme';
import { DatiProvider } from '@/dati/DatiContext';
import { orariAndata } from '@/dati/useCorsa';

type NomeIcona = ComponentProps<typeof MaterialCommunityIcons>['name'];
// La scheda attiva ha anche una sottolineatura blu penna, non solo il colore (Material 3, design system).
const icona = (name: NomeIcona) =>
  function IconaScheda({ color, size, focused }: { color: ColorValue; size: number; focused: boolean }) {
    // Le icone vogliono una stringa; i colori della barra vengono dal tema, che sono stringhe.
    return (
      <View style={{ alignItems: 'center' }}>
        <MaterialCommunityIcons name={name} color={String(color)} size={size} />
        <View style={{ width: 24, height: 3, borderRadius: 2, marginTop: 2, backgroundColor: focused ? String(color) : 'transparent' }} />
      </View>
    );
  };

export default function LayoutSchede() {
  const { colors } = useAppTheme();
  return (
    <DatiProvider>
      <Tabs
        screenOptions={{
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.onSurface,
          tabBarStyle: { backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.outlineVariant },
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.muted,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{ title: `CG4 · andata delle ${orariAndata.fermate[0].orario}`, tabBarLabel: 'Andata', tabBarIcon: icona('bus-school') }}
        />
        <Tabs.Screen name="ritorno" options={{ title: 'CG4 · ritorno', tabBarLabel: 'Ritorno', tabBarIcon: icona('home-import-outline') }} />
        <Tabs.Screen name="impostazioni" options={{ title: 'Impostazioni', tabBarIcon: icona('cog-outline') }} />
      </Tabs>
    </DatiProvider>
  );
}
