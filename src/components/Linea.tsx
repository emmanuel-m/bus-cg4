// Le fermate della corsa come linea del tempo (R012, R020): orari incolonnati a sinistra (il tratto fa da filetto), tratto pieno per il percorso
// fatto e tratteggiato per quello da fare, il bus segnato sul tratto, la mia fermata col pallino più grande e la stella.
// Si sceglie solo toccando la stella a destra, così un tocco per scorrere la lista non cambia la fermata.
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from 'react-native-paper';

import { Vista } from '../logica/stato';
import { Orari } from '../logica/tipi';
import { spazio, useAppTheme } from './theme';
import { Stato } from './ui';

type Props = { orari: Orari; vista: Vista | null; fermata: number | null; onScegli: (i: number) => void };
type Tratto = 'pieno' | 'tratteggiato' | 'nessuno';

// Il tratto che parte dalla fermata «indice» verso la successiva.
export function trattoFermata(indice: number, prossima: number | null, ultima: number): Tratto {
  if (indice >= ultima) return 'nessuno';
  return prossima !== null && indice < prossima ? 'pieno' : 'tratteggiato';
}

// Larghezza della colonna degli orari: uguale in tutte le righe (il filetto resta dritto) e cresce col testo grande.
export const larghezzaOrario = (fontScale: number) => Math.ceil(52 * fontScale);

// Metà verticale del tratto (sopra o sotto il pallino).
function Pezzo({ tratto }: { tratto: Tratto }) {
  const { colors } = useAppTheme();
  if (tratto === 'nessuno') return <View style={stiliLinea.pezzo} />;
  if (tratto === 'pieno') return <View style={stiliLinea.pezzo}><View style={[stiliLinea.pieno, { backgroundColor: colors.muted }]} /></View>;
  return (
    <View style={[stiliLinea.pezzo, stiliLinea.tratti]}>
      {[0, 1, 2].map((k) => <View key={k} style={[stiliLinea.trattino, { backgroundColor: colors.onSurfaceVariant }]} />)}
    </View>
  );
}

export function Linea({ orari, vista, fermata, onScegli }: Props) {
  const { colors } = useAppTheme();
  const prossima = vista?.tipo === 'in-viaggio' || vista?.tipo === 'passato' ? vista.prossima : vista?.tipo === 'conclusa' ? orari.fermate.length : null;
  const soppresse = vista?.tipo === 'in-viaggio' && Array.isArray(vista.soppresse) ? vista.soppresse : [];
  const ultima = orari.fermate.length - 1;
  const tratto = (i: number): Tratto => (i < 0 ? 'nessuno' : trattoFermata(i, prossima, ultima));
  const { fontScale } = useWindowDimensions();
  const margine = { minWidth: larghezzaOrario(fontScale) };
  return (
    <View>
      {orari.fermate.map((f) => {
        const passata = prossima !== null && f.indice < prossima;
        const busQui = prossima !== null && prossima === f.indice && vista?.tipo !== 'conclusa';
        const mia = f.indice === fermata;
        const pallino = mia ? 14 : 8;
        return (
          <View key={f.stopId}>
            {busQui ? (
              <View style={stiliLinea.riga}>
                <View style={[stiliLinea.orario, margine]} />
                <View style={stiliLinea.colonna}><Pezzo tratto={tratto(f.indice - 1)} /><Pezzo tratto={tratto(f.indice - 1)} /></View>
                <View style={stiliLinea.bus}>
                  <MaterialCommunityIcons name="bus-side" size={22} color={colors.success} />
                  <View><Stato tono="success" maiuscolo={false}>il bus sta arrivando qui</Stato></View>
                </View>
              </View>
            ) : null}
            <View style={stiliLinea.riga}>
              <Text variant="bodyMedium" style={[stiliLinea.orario, margine, stiliLinea.cifre, { color: mia ? colors.onSurface : colors.muted }, mia && stiliLinea.mia]}>
                {f.orario}
              </Text>
              <View style={stiliLinea.colonna}>
                <Pezzo tratto={tratto(f.indice - 1)} />
                <View
                  style={{
                    width: pallino, height: pallino, borderRadius: pallino / 2,
                    backgroundColor: mia ? colors.onSurface : passata ? colors.outline : colors.onSurfaceVariant,
                  }}
                />
                <Pezzo tratto={tratto(f.indice)} />
              </View>
              <Text
                variant="bodyLarge"
                style={[stiliLinea.nome, { color: passata ? colors.muted : colors.onSurface },
                  soppresse.includes(f.indice) && stiliLinea.soppressa, mia && stiliLinea.mia]}
              >
                {f.nomeBreve}
              </Text>
              <Pressable
                onPress={() => onScegli(f.indice)}
                hitSlop={4}
                accessibilityRole="button"
                accessibilityLabel={mia ? `${f.nomeBreve}, ${f.orario}: è la tua fermata` : `Scegli ${f.nomeBreve}, ${f.orario}, come tua fermata`}
                style={stiliLinea.stella}
              >
                <MaterialCommunityIcons name={mia ? 'star' : 'star-outline'} size={24} color={mia ? colors.primary : colors.muted} />
              </Pressable>
            </View>
          </View>
        );
      })}
    </View>
  );
}

export const stiliLinea = StyleSheet.create({
  riga: { flexDirection: 'row', alignItems: 'stretch', minHeight: 48 },
  orario: { minWidth: 52, paddingRight: spazio.s, textAlign: 'right', textAlignVertical: 'center' },
  cifre: { fontVariant: ['tabular-nums'] },
  colonna: { width: 24, alignItems: 'center' },
  pezzo: { flex: 1, alignItems: 'center' },
  pieno: { width: 2, flex: 1 },
  tratti: { justifyContent: 'space-evenly' },
  trattino: { width: 2, height: 4 },
  nome: { flex: 1, alignSelf: 'center', paddingVertical: spazio.xs },
  soppressa: { textDecorationLine: 'line-through' },
  mia: { fontWeight: 'bold' },
  stella: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  bus: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spazio.s, paddingVertical: spazio.xs },
});
