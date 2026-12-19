// Scheda Ritorno: le corse del ritorno di oggi (o del prossimo giorno con corse), con un selettore per guardarle;
// all'apertura è selezionata la corsa dell'orario settimanale. Sotto, come l'Andata, con la fermata del ritorno.
import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, Chip, IconButton, Menu, SegmentedButtons, Text } from 'react-native-paper';

import { BarraDati } from '@/components/BarraDati';
import { ErroreBox } from '@/components/ErroreBox';
import { Linea } from '@/components/Linea';
import { RiquadroCorsa } from '@/components/RiquadroCorsa';
import { useAppTheme } from '@/components/theme';
import { Avviso, Schermo, Vuoto } from '@/components/ui';
import { datiVecchi } from '@/dati/errori';
import { Prova, PROVE_RITORNO } from '@/dati/prova';
import { useCorsa } from '@/dati/useCorsa';
import { giornoSettimana, orariScaduti } from '@/logica/calendario';
import { corseRitorno, giornoRitorno, partenzaDi, stessaCorsa } from '@/logica/ritorno';
import { MINUTI_NON_PARTITO_RITORNO } from '@/logica/stato';
import { avvisoOrarioRitorno } from '@/logica/testi';
import { usePreferenze } from '@/PreferenzeContext';
import { GiornoScuola } from '@/preferenze';

export default function Ritorno() {
  const { colors } = useAppTheme();
  const { fermataRitorno, scegliFermataRitorno, orarioRitorno, caricate } = usePreferenze();
  const [prova, setProva] = useState<Prova | null>(null);
  const [menuProve, setMenuProve] = useState(false);

  const now = prova ? new Date(prova.now) : new Date();
  const giorno = giornoRitorno(corseRitorno, now);
  const corse = giorno?.corse ?? [];
  const partenze = corse.map(partenzaDi);
  const sceltaOggi = giorno ? orarioRitorno[String(giornoSettimana(giorno.data)) as GiornoScuola] : undefined;
  const iniziale = prova?.corsa ?? partenze.find((p) => sceltaOggi && stessaCorsa(p, sceltaOggi)) ?? partenze[0] ?? null;
  // La corsa toccata nel selettore vale finché non cambia la corsa di partenza (giorno, orario, prova).
  const [toccata, setToccata] = useState<{ per: string | null; partenza: string } | null>(null);
  const selezionata = toccata && toccata.per === iniziale ? toccata.partenza : iniziale;
  const setSelezionata = (partenza: string) => setToccata({ per: iniziale, partenza });
  const orari = corse.find((o) => partenzaDi(o) === selezionata) ?? corse[0] ?? corseRitorno[0];

  const s = useCorsa(orari, fermataRitorno, prova, MINUTI_NON_PARTITO_RITORNO);
  const avviso = avvisoOrarioRitorno(sceltaOggi);
  const vecchio = s.errore !== null && s.vista !== null;
  const etichettaVecchia = datiVecchi(s.errore, s.freschezza, s.vista !== null);

  return (
    <>
      <Tabs.Screen
        options={{
          headerRight: () =>
            __DEV__ ? (
              <Menu visible={menuProve} onDismiss={() => setMenuProve(false)}
                anchor={<IconButton icon="flask-outline" accessibilityLabel="Dati di prova" onPress={() => setMenuProve(true)} />}>
                <Menu.Item title="Dati veri" onPress={() => { setProva(null); setMenuProve(false); }} />
                {PROVE_RITORNO.map((p) => (
                  <Menu.Item key={p.nome} title={p.nome} onPress={() => { setProva(p); setMenuProve(false); }} />
                ))}
              </Menu>
            ) : null,
        }}
      />
      <Schermo onRefresh={s.aggiorna}>
        {prova ? (
          <Chip icon="flask-outline" style={[styles.prova, { backgroundColor: colors.warningContainer }]}>
            DATI DI PROVA: {prova.nome}
          </Chip>
        ) : null}

        {giorno ? (
          <>
            <Text variant="titleSmall" style={{ color: colors.muted }}>
              Corse dal liceo {giorno.etichetta}
            </Text>
            <SegmentedButtons
              value={selezionata ?? ''}
              onValueChange={setSelezionata}
              buttons={partenze.map((p) => ({
                value: p,
                label: p,
                icon: sceltaOggi && stessaCorsa(p, sceltaOggi) ? 'account-outline' : undefined,
                accessibilityLabel: sceltaOggi && stessaCorsa(p, sceltaOggi) ? `${p}, la corsa scelta per oggi` : p,
              }))}
            />
          </>
        ) : (
          <Vuoto testo="Nessuna corsa del ritorno nel calendario dell'app: serve un aggiornamento dell'app." />
        )}

        {caricate && giorno && avviso ? (
          <Avviso icona="calendar-clock-outline" tono="info" titolo={avviso.titolo} onPress={() => router.navigate('/impostazioni')}>
            {avviso.testo}
          </Avviso>
        ) : null}

        <BarraDati
          ultimoOk={s.ultimoOk}
          segnale={s.corsa?.segnale ?? null}
          freschezza={s.freschezza}
          orariScaduti={orariScaduti(orari, now)}
        />

        {s.errore ? <ErroreBox errore={s.errore} onRiprova={s.aggiorna} caricando={s.caricando} /> : null}

        {caricate && fermataRitorno === null ? (
          <Avviso icona="map-marker-question-outline" tono="info" titolo="Qual è la tua fermata al ritorno?">
            Toccala nell&apos;elenco qui sotto.
          </Avviso>
        ) : null}

        {s.vista ? <RiquadroCorsa vista={s.vista} orari={orari} fermata={fermataRitorno} vecchio={etichettaVecchia} prudente /> : null}
        {!s.vista && !s.errore ? <Text variant="bodyLarge">Sto scaricando i dati…</Text> : null}

        <Button mode="outlined" icon="refresh" onPress={s.aggiorna} loading={s.caricando} disabled={s.caricando} style={[styles.aggiorna, { borderColor: colors.primary }]}>
          Aggiorna
        </Button>

        <Linea orari={orari} vista={vecchio ? null : s.vista} fermata={fermataRitorno} onScegli={scegliFermataRitorno} />

        <Text variant="bodySmall" style={{ color: colors.muted }}>
          Dati non ufficiali: orari dal GTFS pubblico della rete UdR 4, tempo reale dal servizio usato da udr4.astralspa.it.
        </Text>
      </Schermo>
    </>
  );
}

const styles = StyleSheet.create({
  prova: { alignSelf: 'flex-start' },
  aggiorna: { alignSelf: 'flex-start' },
});
