// Il riquadro grande: dov'è il bus rispetto alla mia fermata. In cima l'etichetta di stato (R041), poi titolo e minuti
// in colore testo normale, i dettagli in grigio.
import { View } from 'react-native';
import { Text } from 'react-native-paper';

import { Vista } from '../logica/stato';
import { etaTesto, rigaRitardo, statoDellaVista, titoloRiquadro } from '../logica/testi';
import { Orari } from '../logica/tipi';
import { spazio, useAppTheme } from './theme';
import { Riquadro, Stato } from './ui';

// prudente: titoli del ritorno, dove il tempo reale a volte non vede partire un bus che viaggia.
type Props = { vista: Vista; orari: Orari; fermata: number | null; vecchio: boolean; prudente?: boolean };

export function RiquadroCorsa({ vista, orari, fermata, vecchio, prudente = false }: Props) {
  const { colors } = useAppTheme();
  const nomeFermata = fermata === null ? null : orari.fermate[fermata].nomeBreve;
  const prossimaIdx = vista.tipo === 'in-viaggio' || vista.tipo === 'passato' ? vista.prossima : null;
  const nomeProssima = prossimaIdx === null ? null : orari.fermate[Math.min(prossimaIdx, orari.fermate.length - 1)].nomeBreve;
  const rit = vista.tipo === 'in-viaggio' || vista.tipo === 'passato' ? rigaRitardo(vista.ritardoMin) : null;
  const stato = statoDellaVista(vista, vecchio, prudente);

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

  const soppressaMia = fermata !== null && vista.tipo === 'in-viaggio' && Array.isArray(vista.soppresse) && vista.soppresse.includes(fermata);
  const grande = vista.tipo === 'in-viaggio' && vista.eta !== null;
  return (
    <Riquadro>
      <Stato tono={stato.tono}>{stato.parola}</Stato>
      <Text variant="headlineSmall" style={{ color: colors.onSurface }}>{titoloRiquadro(vista, nomeFermata, nomeProssima, prudente)}</Text>
      <View style={{ gap: spazio.xs }}>
        {righe.map((r, i) => (
          <Text
            key={r}
            variant={i === 0 && grande ? 'headlineMedium' : 'bodyLarge'}
            style={{
              color: soppressaMia && r.startsWith('ATTENZIONE') ? colors.warning : i === 0 && grande ? colors.onSurface : colors.muted,
              fontWeight: i === 0 && grande ? 'bold' : undefined,
              fontVariant: ['tabular-nums'],
            }}
          >
            {r}
          </Text>
        ))}
      </View>
    </Riquadro>
  );
}
