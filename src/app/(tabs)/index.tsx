// Scheda Andata: riquadro della mia fermata, stato dei dati, linea con tutte le fermate.
import { Tabs } from 'expo-router/js-tabs';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Chip, IconButton, Menu, Text } from 'react-native-paper';

import { BarraDati } from '@/components/BarraDati';
import { ErroreBox } from '@/components/ErroreBox';
import { Linea } from '@/components/Linea';
import { RiquadroCorsa } from '@/components/RiquadroCorsa';
import { useAppTheme } from '@/components/theme';
import { Avviso, Schermo } from '@/components/ui';
import { datiVecchi } from '@/dati/errori';
import { Prova, PROVE } from '@/dati/prova';
import { orariAndata as orari, useCorsa } from '@/dati/useCorsa';
import { orariScaduti } from '@/logica/calendario';
import { usePreferenze } from '@/PreferenzeContext';

export default function Home() {
  const { colors } = useAppTheme();
  const { fermata, scegliFermata, caricate } = usePreferenze();
  const [prova, setProva] = useState<Prova | null>(null);
  const [menuProve, setMenuProve] = useState(false);
  const s = useCorsa(orari, fermata, prova);
  const vecchio = s.errore !== null && s.vista !== null;
  const etichettaVecchia = datiVecchi(s.errore, s.freschezza, s.vista !== null);

  return (
    <>
      <Tabs.Screen
        options={{
          headerRight: () => (
            <View style={{ flexDirection: 'row' }}>
              {__DEV__ ? (
                <Menu visible={menuProve} onDismiss={() => setMenuProve(false)}
                  anchor={<IconButton icon="flask-outline" accessibilityLabel="Dati di prova" onPress={() => setMenuProve(true)} />}>
                  <Menu.Item title="Dati veri" onPress={() => { setProva(null); setMenuProve(false); }} />
                  {PROVE.map((p) => (
                    <Menu.Item key={p.nome} title={p.nome} onPress={() => { setProva(p); setMenuProve(false); }} />
                  ))}
                </Menu>
              ) : null}
            </View>
          ),
        }}
      />
      <Schermo onRefresh={s.aggiorna}>
        {prova ? (
          <Chip icon="flask-outline" style={[styles.prova, { backgroundColor: colors.warningContainer }]}>
            DATI DI PROVA: {prova.nome}
          </Chip>
        ) : null}

        <BarraDati
          ultimoOk={s.ultimoOk}
          segnale={s.corsa?.segnale ?? null}
          freschezza={s.freschezza}
          orariScaduti={orariScaduti(orari, new Date())}
        />

        {s.errore ? <ErroreBox errore={s.errore} onRiprova={s.aggiorna} caricando={s.caricando} /> : null}

        {caricate && fermata === null ? (
          <Avviso icona="map-marker-question-outline" tono="info" titolo="Qual è la tua fermata?">
            Toccala nell&apos;elenco qui sotto.
          </Avviso>
        ) : null}

        {s.vista ? <RiquadroCorsa vista={s.vista} orari={orari} fermata={fermata} vecchio={etichettaVecchia} /> : null}
        {!s.vista && !s.errore ? <Text variant="bodyLarge">Sto scaricando i dati…</Text> : null}

        <Button mode="outlined" icon="refresh" onPress={s.aggiorna} loading={s.caricando} disabled={s.caricando} style={[styles.aggiorna, { borderColor: colors.primary }]}>
          Aggiorna
        </Button>

        <Linea orari={orari} vista={vecchio ? null : s.vista} fermata={fermata} onScegli={scegliFermata} />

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
