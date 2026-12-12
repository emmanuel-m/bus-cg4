// Mattoncini dell'interfaccia riusati da tutte le schermate, fatti con i componenti Material 3 di Paper.
// Regole d'uso in DESIGN.md.
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ComponentProps, ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Card, Icon, Surface, Text } from 'react-native-paper';

import { AppTheme, raggio, spazio, TonoStato, useAppTheme } from './theme';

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

// Gruppo con titolo piccolo in maiuscolo, grigio: il blu resta per ciò che si tocca.
export function Sezione({ titolo, children }: { titolo: string; children: ReactNode }) {
  const { colors } = useAppTheme();
  return (
    <View style={stili.sezione}>
      <Text variant="labelLarge" style={[stili.titoloSezione, { color: colors.muted }]}>{titolo.toUpperCase()}</Text>
      {children}
    </View>
  );
}

// Riquadro base: superficie piatta con bordo sottile, senza ombra. Se ha onPress è toccabile (e porta al dettaglio).
export function Riquadro({ children, onPress }: { children: ReactNode; onPress?: () => void }) {
  const { colors } = useAppTheme();
  return (
    <Card
      mode="outlined"
      onPress={onPress}
      style={{ backgroundColor: colors.surface, borderColor: colors.outlineVariant, borderRadius: raggio }}
    >
      <View style={stili.corpo}>{children}</View>
    </Card>
  );
}

// Colori di un avviso: fondo neutro con bordo sottile, il tono sull'icona e sulla banda d'evidenziatore del titolo.
// L'errore vero resta un riquadro rosso pieno.
export function coloriAvviso(tono: Tono, colors: AppTheme['colors']) {
  if (tono === 'error') {
    return { fondo: colors.errorContainer, icona: colors.onErrorContainer, banda: null, testo: colors.onErrorContainer, pieno: true };
  }
  const icona = { info: colors.primary, warning: colors.warning, success: colors.success }[tono];
  return { fondo: colors.surface, icona, banda: tono as TonoStato, testo: colors.onSurface, pieno: false };
}

// Avviso con icona: neutro con bordo sottile; il titolo, se c'è, è una banda d'evidenziatore del tono (DESIGN.md).
// error solo per errori veri; ciò che chiede attenzione è warning.
export function Avviso({ icona, tono, titolo, children, onPress }: {
  icona: NomeIcona;
  tono: Tono;
  titolo?: string;
  children: ReactNode;
  onPress?: () => void;
}) {
  const { colors } = useAppTheme();
  const k = coloriAvviso(tono, colors);
  const corpo = (
    <Surface
      elevation={0}
      style={[stili.avviso, { backgroundColor: k.fondo }, k.pieno ? null : { borderWidth: 1, borderColor: colors.outlineVariant }]}
    >
      <Icon source={icona} size={20} color={k.icona} />
      <View style={{ flex: 1, gap: spazio.xs }}>
        {titolo ? (
          k.banda ? <Stato tono={k.banda} maiuscolo={false}>{titolo}</Stato>
            : <Text variant="titleSmall" style={{ color: k.testo }}>{titolo}</Text>
        ) : null}
        <Text variant="bodyMedium" style={{ color: k.testo }}>{children}</Text>
      </View>
      {onPress ? <Icon source="chevron-right" size={20} color={k.pieno ? k.testo : colors.muted} /> : null}
    </Surface>
  );
  return onPress ? <Pressable accessibilityRole="button" onPress={onPress}>{corpo}</Pressable> : corpo;
}

// Etichetta di stato: una parola su una banda d'evidenziatore, letta per prima. Lo stato ha sempre la parola,
// mai solo il colore. Il lettore di schermo legge il testo così com'è, non lettera per lettera.
export function Stato({ tono, children, maiuscolo = true }: { tono: TonoStato; children: string; maiuscolo?: boolean }) {
  const { colors } = useAppTheme();
  const e = colors.evidenziatore[tono];
  return (
    <Text
      variant="labelLarge"
      accessibilityLabel={children}
      style={[stili.stato, maiuscolo && stili.statoMaiuscolo, { backgroundColor: e.fondo, color: e.testo }]}
    >
      {maiuscolo ? children.toUpperCase() : children}
    </Text>
  );
}

// Stato vuoto: dice cosa manca, non inventa dati.
export function Vuoto({ testo }: { testo: string }) {
  const { colors } = useAppTheme();
  return <Text variant="bodyMedium" style={{ color: colors.muted, paddingVertical: spazio.s }}>{testo}</Text>;
}

export const stili = StyleSheet.create({
  schermo: { padding: spazio.l, paddingBottom: spazio.xl * 2, gap: spazio.l },
  sezione: { gap: spazio.s },
  titoloSezione: { letterSpacing: 0.8 },
  corpo: { padding: spazio.l, gap: spazio.s },
  avviso: { flexDirection: 'row', gap: spazio.m, padding: spazio.m, borderRadius: raggio, alignItems: 'flex-start' },
  stato: { alignSelf: 'flex-start', fontWeight: 'bold', paddingHorizontal: spazio.xs + 2, borderRadius: 2, overflow: 'hidden' },
  statoMaiuscolo: { letterSpacing: 0.8 },
});
