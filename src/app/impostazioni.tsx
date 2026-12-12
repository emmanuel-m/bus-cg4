// Impostazioni di questo telefono: la mia fermata, notifiche, informazioni.
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking } from 'react-native';
import { Button, List, RadioButton, Switch } from 'react-native-paper';

import { Sezione, Schermo } from '@/components/ui';
import { orari } from '@/dati/useCorsa';
import { EsitoIscrizione, iscrivi, leggiIscrizione } from '@/notifiche/iscrizione';
import { usePreferenze } from '@/PreferenzeContext';
import { Sentry, SENTRY_DSN } from '@/sentry';

export default function Impostazioni() {
  const { fermata, scegliFermata, notifiche, impostaNotifiche } = usePreferenze();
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
      <Sezione titolo="La mia fermata">
      <RadioButton.Group value={fermata === null ? '' : String(fermata)} onValueChange={(v) => scegliFermata(Number(v))}>
        {orari.fermate.map((f) => (
          // Solo il pallino a destra sceglie la fermata: un tocco per scorrere la lista non la cambia.
          <List.Item
            key={f.stopId}
            title={`${f.orario}  ${f.nomeBreve}`}
            right={() => <RadioButton value={String(f.indice)} />}
          />
        ))}
      </RadioButton.Group>
      </Sezione>

      <Sezione titolo="Notifiche">
      <List.Item
        title="Avvisi del bus su questo telefono"
        description="Partito, non risulta partito, in ritardo, sta arrivando"
        right={() => <Switch value={notifiche} onValueChange={impostaNotifiche} />}
      />
      {permesso !== null && permesso !== 'granted' ? (
        <List.Item
          title="Le notifiche sono disattivate nel telefono"
          description="Senza il permesso gli avvisi non arrivano"
          right={() => <Button onPress={() => Linking.openSettings()}>Apri impostazioni</Button>}
        />
      ) : null}
      {iscrizione === 'errore' ? (
        <List.Item
          title="Iscrizione non riuscita"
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
