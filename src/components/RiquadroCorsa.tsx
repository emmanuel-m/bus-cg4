// Il riquadro grande: dov'è il bus rispetto alla mia fermata.
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';

import { Vista } from '../logica/stato';
import { etaTesto, rigaRitardo, titoloRiquadro } from '../logica/testi';
import { Orari } from '../logica/tipi';
import { raggio, spazio, useAppTheme } from './theme';

// prudente: titoli del ritorno, dove il tempo reale a volte non vede partire un bus che viaggia.
type Props = { vista: Vista; orari: Orari; fermata: number | null; vecchio: boolean; prudente?: boolean };

export function RiquadroCorsa({ vista, orari, fermata, vecchio, prudente = false }: Props) {
  const { colors } = useAppTheme();
  const nomeFermata = fermata === null ? null : orari.fermate[fermata].nomeBreve;
  const prossimaIdx = vista.tipo === 'in-viaggio' || vista.tipo === 'passato' ? vista.prossima : null;
  const nomeProssima = prossimaIdx === null ? null : orari.fermate[Math.min(prossimaIdx, orari.fermate.length - 1)].nomeBreve;
  const rit = vista.tipo === 'in-viaggio' || vista.tipo === 'passato' ? rigaRitardo(vista.ritardoMin) : null;
  const allarme = vista.tipo === 'non-risulta-partito' || (rit?.evidenza && vista.tipo === 'in-viaggio');
  const sfondo = vecchio ? colors.surfaceVariant : allarme ? colors.warningContainer : colors.primaryContainer;
  const testo = vecchio ? colors.onSurfaceVariant : allarme ? colors.onWarningContainer : colors.onPrimaryContainer;

  const righe: string[] = [];
  if (vista.tipo === 'in-viaggio') {
    if (vista.eta !== null && vista.traMin !== null) righe.push(etaTesto(vista.eta, vista.traMin));
    righe.push(rit!.testo);
    if (nomeProssima) righe.push(`Prossima fermata: ${nomeProssima}`);
    if (vista.segnalePerso) righe.push('Il bus ha perso il segnale: ultima posizione nota');
    else if (vista.segnaleVecchioMin) righe.push(`Nessun segnale da ${vista.segnaleVecchioMin} min: posizione incerta`);
    if (vista.soppresse === 'illeggibili') righe.push('Fermate soppresse: dati non leggibili');
    else if (fermata !== null && vista.soppresse.includes(fermata)) righe.push(`ATTENZIONE: la fermata ${nomeFermata} è soppressa`);
  }
  if (vista.tipo === 'passato') {
    righe.push(rit!.testo);
    righe.push(`Ora verso: ${nomeProssima}`);
  }
  if (vista.tipo === 'non-risulta-partito') righe.push(`Doveva partire alle ${vista.dalle}`);
  if (vista.tipo === 'conclusa' && vista.ultimoRitardoMin !== null) righe.push(`Ultimo dato: ${rigaRitardo(vista.ultimoRitardoMin).testo}`);
  if ((vista.tipo === 'conclusa' || vista.tipo === 'nessuna-corsa') && vista.prossima) {
    righe.push(`Prossima corsa: ${vista.prossima.etichetta} alle ${orari.fermate[0].orario}`);
  }
  if (vista.tipo === 'assente') righe.push('Il servizio non ha dati su questa corsa adesso');

  return (
    <Card mode="contained" style={[styles.card, { backgroundColor: sfondo }]}>
      <Card.Content style={{ gap: spazio.xs }}>
        {vecchio ? <Text variant="labelLarge" style={{ color: testo }}>ULTIMI DATI (non aggiornati)</Text> : null}
        <Text variant="headlineSmall" style={{ color: testo }}>{titoloRiquadro(vista, nomeFermata, nomeProssima, prudente)}</Text>
        <View style={{ gap: 2 }}>
          {righe.map((r, i) => (
            <Text key={r} variant={i === 0 && vista.tipo === 'in-viaggio' && vista.eta ? 'headlineMedium' : 'titleMedium'} style={{ color: testo }}>
              {r}
            </Text>
          ))}
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({ card: { borderRadius: raggio } });
