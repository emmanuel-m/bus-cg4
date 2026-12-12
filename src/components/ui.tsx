// Mattoncini dell'interfaccia riusati da tutte le schermate, fatti con i componenti Material 3 di Paper.
// Regole d'uso in DESIGN.md.
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ComponentProps, ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Card, Icon, Surface, Text } from 'react-native-paper';

import { raggio, spazio, useAppTheme } from './theme';

export type NomeIcona = ComponentProps<typeof MaterialCommunityIcons>['name'];
export type Tono = 'info' | 'warning' | 'error' | 'success';

// Schermata scorrevole con i margini standard; con onRefresh si aggiorna tirando giù.
export function Schermo({ children, aggiornando = false, onRefresh }: {
  children: ReactNode;
  aggiornando?: boolean;
  onRefresh?: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={stili.schermo}
      refreshControl={onRefresh ? (
        <RefreshControl
          refreshing={aggiornando}
          onRefresh={onRefresh}
          colors={[colors.primary]}
          progressBackgroundColor={colors.surfaceContainerHigh}
          tintColor={colors.primary}
        />
      ) : undefined}
    >
      {children}
    </ScrollView>
  );
}

// Gruppo con titolo piccolo colorato.
export function Sezione({ titolo, children }: { titolo: string; children: ReactNode }) {
  const { colors } = useAppTheme();
  return (
    <View style={stili.sezione}>
      <Text variant="titleSmall" style={{ color: colors.primary }}>{titolo}</Text>
      {children}
    </View>
  );
}

// Riquadro base. Se ha onPress è toccabile (e allora porta al dettaglio).
export function Riquadro({ children, onPress }: { children: ReactNode; onPress?: () => void }) {
  return (
    <Card mode="elevated" elevation={1} onPress={onPress}>
      <View style={stili.corpo}>{children}</View>
    </Card>
  );
}

// Avviso in un riquadro colorato con icona, come i banner di Material.
// error solo per errori veri; ciò che chiede attenzione è warning.
export function Avviso({ icona, tono, titolo, children, onPress }: {
  icona: NomeIcona;
  tono: Tono;
  titolo?: string;
  children: ReactNode;
  onPress?: () => void;
}) {
  const { colors } = useAppTheme();
  const [sfondo, testo] = {
    info: [colors.secondaryContainer, colors.onSecondaryContainer],
    warning: [colors.warningContainer, colors.onWarningContainer],
    error: [colors.errorContainer, colors.onErrorContainer],
    success: [colors.successContainer, colors.onSuccessContainer],
  }[tono];
  const corpo = (
    <Surface elevation={0} style={[stili.avviso, { backgroundColor: sfondo }]}>
      <Icon source={icona} size={20} color={testo} />
      <View style={{ flex: 1, gap: spazio.xs }}>
        {titolo ? <Text variant="titleSmall" style={{ color: testo }}>{titolo}</Text> : null}
        <Text variant="bodyMedium" style={{ color: testo }}>{children}</Text>
      </View>
      {onPress ? <Icon source="chevron-right" size={20} color={testo} /> : null}
    </Surface>
  );
  return onPress ? <Pressable accessibilityRole="button" onPress={onPress}>{corpo}</Pressable> : corpo;
}

// Stato vuoto: dice cosa manca, non inventa dati.
export function Vuoto({ testo }: { testo: string }) {
  const { colors } = useAppTheme();
  return <Text variant="bodyMedium" style={{ color: colors.muted, paddingVertical: spazio.s }}>{testo}</Text>;
}

export const stili = StyleSheet.create({
  schermo: { padding: spazio.l, paddingBottom: spazio.xl * 2, gap: spazio.l },
  sezione: { gap: spazio.s },
  corpo: { padding: spazio.l, gap: spazio.s },
  avviso: { flexDirection: 'row', gap: spazio.m, padding: spazio.m, borderRadius: raggio, alignItems: 'flex-start' },
});
