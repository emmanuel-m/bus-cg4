// Riga sempre in cima: a quando risalgono i dati e l'ultimo segnale del bus, con gli avvisi se sono vecchi.
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { Freschezza } from '../dati/errori';
import { spazio, useAppTheme } from './theme';

const ora = (d: Date, secondi = false) =>
  d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: secondi ? '2-digit' : undefined, timeZone: 'Europe/Rome' });

type Props = { ultimoOk: Date | null; segnale: string | null; freschezza: Freschezza; orariScaduti: boolean };

export function BarraDati({ ultimoOk, segnale, freschezza, orariScaduti }: Props) {
  const { colors } = useAppTheme();
  const righe = [
    ultimoOk ? `Dati aggiornati alle ${ora(ultimoOk, true)}` : 'Dati non ancora ricevuti',
    segnale ? `ultimo segnale del bus alle ${ora(new Date(segnale))}` : null,
  ].filter(Boolean);
  const avvisi = [
    freschezza.avviso,
    freschezza.orologioSbagliato ? "L'ora del telefono sembra sbagliata: i minuti potrebbero non tornare" : null,
    orariScaduti ? "Gli orari nell'app sono scaduti: serve un aggiornamento dell'app" : null,
  ].filter((x): x is string => Boolean(x));
  return (
    <View style={styles.box}>
      <Text variant="bodySmall" style={{ color: colors.muted }}>{righe.join(' · ')}</Text>
      {avvisi.map((a) => (
        <Text key={a} variant="bodyMedium" style={[styles.avviso, { color: colors.onWarningContainer, backgroundColor: colors.warningContainer }]}>
          {a}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spazio.xs, marginBottom: spazio.m },
  avviso: { padding: spazio.s, borderRadius: 8 },
});
