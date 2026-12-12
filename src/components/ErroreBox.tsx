// Errore nello scaricare i dati: cosa è successo, cosa fare, «Riprova».
import { StyleSheet } from 'react-native';
import { Button, Card, Text } from 'react-native-paper';

import { ErroreDati, messaggioErrore } from '../dati/errori';
import { raggio, spazio, useAppTheme } from './theme';

export function ErroreBox({ errore, onRiprova, caricando }: { errore: ErroreDati; onRiprova: () => void; caricando: boolean }) {
  const { colors } = useAppTheme();
  const m = messaggioErrore(errore);
  const alle = errore.quando.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Europe/Rome' });
  return (
    <Card mode="contained" style={[styles.card, { backgroundColor: colors.errorContainer }]}>
      <Card.Content style={{ gap: spazio.xs }}>
        <Text variant="titleMedium" style={{ color: colors.onErrorContainer }}>{m.titolo}</Text>
        <Text variant="bodyMedium" style={{ color: colors.onErrorContainer }}>{m.consiglio}</Text>
        <Text variant="bodySmall" style={{ color: colors.onErrorContainer }}>Tentativo delle {alle}</Text>
      </Card.Content>
      <Card.Actions>
        <Button mode="contained" onPress={onRiprova} loading={caricando} disabled={caricando}>Riprova</Button>
      </Card.Actions>
    </Card>
  );
}

const styles = StyleSheet.create({ card: { borderRadius: raggio } });
