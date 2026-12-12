// Impostazioni di questo telefono: la mia fermata, l'orario e la fermata del ritorno, notifiche, informazioni.
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, View } from 'react-native';
import { Button, Chip, List, RadioButton, Switch, Text } from 'react-native-paper';

import { spazio } from '@/components/theme';
import { Avviso, Sezione, Schermo } from '@/components/ui';
import { orariAndata as orari } from '@/dati/useCorsa';
import { corseNelGiornoDellaSettimana, corseRitorno, stessaCorsa } from '@/logica/ritorno';
import { EsitoIscrizione, iscrivi, leggiIscrizione } from '@/notifiche/iscrizione';
import { usePreferenze } from '@/PreferenzeContext';
import { GIORNI_SCUOLA } from '@/preferenze';
import { Sentry, SENTRY_DSN } from '@/sentry';

const NOMI_GIORNI = { '1': 'Lunedì', '2': 'Martedì', '3': 'Mercoledì', '4': 'Giovedì', '5': 'Venerdì' } as const;

export default function Impostazioni() {
  const { fermata, scegliFermata, notifiche, impostaNotifiche, fermataRitorno, orarioRitorno, impostaOrarioRitorno } = usePreferenze();
  const [permesso, setPermesso] = useState<string | null>(null);
  const [iscrizione, setIscrizione] = useState<EsitoIscrizione | null>(null);
  const [riprovo, setRiprovo] = useState(false);

  useFocusEffect(
    useCallback(() => {
      Notifications.getPermissionsAsync().then((p) => setPermesso(p.status)).catch(() => setPermesso(null));
      leggiIscrizione().then(setIscrizione);
    }, []),
  );

  return (
    <Schermo>
      <Sezione titolo="La mia fermata all'andata">
      <RadioButton.Group value={fermata === null ? '' : String(fermata)} onValueChange={(v) => scegliFermata(Number(v))}>
        {orari.fermate.map((f) => (
          // Solo il pallino a destra sceglie la fermata: un tocco per scorrere la lista non la cambia.
          <List.Item
            key={f.stopId}
            title={`${f.orario}  ${f.nomeBreve}`}
            titleNumberOfLines={2}
            right={() => <RadioButton value={String(f.indice)} />}
          />
        ))}
      </RadioButton.Group>
      </Sezione>

      <Sezione titolo="Ritorno">
        {GIORNI_SCUOLA.map((g) => {
          const partenze = corseNelGiornoDellaSettimana(corseRitorno, Number(g));
          const scelta = orarioRitorno[g];
          // Una scelta salvata vale per la partenza attuale più vicina entro 15 minuti (GTFS che sposta di poco l'ora).
          const attuale = scelta ? partenze.find((p) => stessaCorsa(p, scelta)) : undefined;
          return (
            <View key={g} style={{ gap: spazio.xs }}>
              <Text variant="bodyLarge">{NOMI_GIORNI[g]}</Text>
              {/* Chip che vanno a capo: con il testo grande del telefono quattro pulsanti affiancati si tagliano. */}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spazio.s }}>
                {[...partenze, null].map((p) => {
                  const scelto = p === null ? scelta === null : p === attuale;
                  return (
                    <Chip
                      key={p ?? 'nessuna'}
                      mode="outlined"
                      selected={scelto}
                      showSelectedOverlay
                      onPress={() => impostaOrarioRitorno(g, p)}
                      accessibilityLabel={`${NOMI_GIORNI[g]}: ${p ?? 'nessuna corsa'}`}
                    >
                      {p ?? 'Nessuna'}
                    </Chip>
                  );
                })}
              </View>
              {scelta && !attuale ? (
                <Avviso icona="calendar-alert-outline" tono="warning">
                  {`L'orario del ritorno di ${NOMI_GIORNI[g].toLowerCase()} (${scelta}) non c'è più: sceglilo di nuovo`}
                </Avviso>
              ) : null}
            </View>
          );
        })}
        <List.Item
          title="Fermata del ritorno"
          description={fermataRitorno === null
            ? 'Non scelta: toccala con la stella nella scheda Ritorno'
            : `${corseRitorno[0].fermate[fermataRitorno].nomeBreve} (si cambia con la stella nella scheda Ritorno)`}
          descriptionNumberOfLines={3}
        />
      </Sezione>

      <Sezione titolo="Notifiche">
      <List.Item
        title="Avvisi del bus su questo telefono"
        titleNumberOfLines={2}
        descriptionNumberOfLines={3}
        description="Andata e ritorno: partito, non risulta partito, in ritardo, sta arrivando"
        right={() => <Switch value={notifiche} onValueChange={impostaNotifiche} />}
      />
      {permesso !== null && permesso !== 'granted' ? (
        <List.Item
          title="Le notifiche sono disattivate nel telefono"
          titleNumberOfLines={2}
          descriptionNumberOfLines={3}
          description="Senza il permesso gli avvisi non arrivano"
          right={() => <Button onPress={() => Linking.openSettings()}>Apri impostazioni</Button>}
        />
      ) : null}
      {iscrizione === 'errore' ? (
        <List.Item
          title="Iscrizione non riuscita"
          descriptionNumberOfLines={3}
          description="Il telefono non è collegato agli avvisi: serve internet e i servizi Google"
          right={() => (
            <Button
              loading={riprovo}
              onPress={() => {
                setRiprovo(true);
                iscrivi().then(setIscrizione).finally(() => setRiprovo(false));
              }}
            >
              Riprova
            </Button>
          )}
        />
      ) : (
        <List.Item title="Stato" description={iscrizione === 'ok' ? 'Notifiche attive' : 'Collegamento agli avvisi in corso…'} />
      )}
      </Sezione>

      <Sezione titolo="Informazioni">
      <List.Item title="Versione" description={Constants.expoConfig?.version ?? '?'} />
      <List.Item
        title="Fonte dei dati"
        description={`Dati non ufficiali. Orari: ${orari.fonte} (dal ${orari.periodo.dal} al ${orari.periodo.al}). Tempo reale: servizio usato da udr4.astralspa.it.`}
        descriptionNumberOfLines={5}
      />
      {SENTRY_DSN ? (
        <Button mode="outlined" onPress={() => Sentry.captureException(new Error('Errore di prova da Impostazioni'))}>
          Invia un errore di prova
        </Button>
      ) : null}
      </Sezione>
    </Schermo>
  );
}
