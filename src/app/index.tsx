// Schermata principale: riquadro della mia fermata, stato dei dati, linea con tutte le fermate.
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, IconButton, Menu, Text } from 'react-native-paper';

import { BarraDati } from '@/components/BarraDati';
import { ErroreBox } from '@/components/ErroreBox';
import { Linea } from '@/components/Linea';
import { Riquadro } from '@/components/Riquadro';
import { spazio, useAppTheme } from '@/components/theme';
import { Prova, PROVE } from '@/dati/prova';
import { orari, useCorsa } from '@/dati/useCorsa';
import { orariScaduti } from '@/logica/calendario';
import { usePreferenze } from '@/PreferenzeContext';

export default function Home() {
  const { colors } = useAppTheme();
  const { fermata, scegliFermata, caricate } = usePreferenze();
  const [prova, setProva] = useState<Prova | null>(null);
  const [menuProve, setMenuProve] = useState(false);
  const s = useCorsa(fermata, prova);
  const vecchio = s.errore !== null && s.vista !== null;

  return (
    <>
      <Stack.Screen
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
              <IconButton icon="cog-outline" accessibilityLabel="Impostazioni" onPress={() => router.push('/impostazioni')} />
            </View>
          ),
        }}
      />
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.pagina}
        refreshControl={<RefreshControl refreshing={false} onRefresh={s.aggiorna} />}
      >
        {prova ? (
          <Chip icon="flask" style={[styles.prova, { backgroundColor: colors.warningContainer }]}>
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
          <Text variant="titleMedium" style={[styles.scegli, { backgroundColor: colors.primaryContainer, color: colors.onPrimaryContainer }]}>
            Qual è la tua fermata? Toccala nell&apos;elenco qui sotto.
          </Text>
        ) : null}

        {s.vista ? <Riquadro vista={s.vista} orari={orari} fermata={fermata} vecchio={vecchio} /> : null}
        {!s.vista && !s.errore ? <Text variant="bodyLarge" style={styles.attesa}>Sto scaricando i dati…</Text> : null}

        <Button mode="contained-tonal" icon="refresh" onPress={s.aggiorna} loading={s.caricando} disabled={s.caricando} style={styles.aggiorna}>
          Aggiorna
        </Button>

        <Linea orari={orari} vista={vecchio ? null : s.vista} fermata={fermata} onScegli={scegliFermata} />

        <Text variant="bodySmall" style={[styles.fonte, { color: colors.muted }]}>
          Dati non ufficiali: orari dal GTFS pubblico della rete UdR 4, tempo reale dal servizio usato da udr4.astralspa.it.
        </Text>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  pagina: { padding: spazio.l, paddingBottom: spazio.xl * 2 },
  prova: { alignSelf: 'flex-start', marginBottom: spazio.m },
  scegli: { padding: spazio.m, borderRadius: 12, marginBottom: spazio.m },
  attesa: { marginBottom: spazio.m },
  aggiorna: { alignSelf: 'flex-start', marginBottom: spazio.l },
  fonte: { marginTop: spazio.l },
});
